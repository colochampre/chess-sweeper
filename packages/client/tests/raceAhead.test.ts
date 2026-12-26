/** 006 AC-520 a AC-522: la carrera se dibuja sin esperar al servidor, y manda el servidor. */
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import {
  RACE_COUNTDOWN_MS,
  createRace,
  createRng,
  raceViewFor,
  resumeRaceSeat,
  setRaceReady,
  sweepRace,
  takeRaceSeat,
  type ClientMessage,
  type RaceRoom,
  type RaceSweep,
  type RaceView,
  type ServerMessage,
  type SweeperOp,
} from '@cm/engine';

const sfx = vi.hoisted(() => ({ playReveal: vi.fn(), playExplosion: vi.fn(), playOutcome: vi.fn() }));
vi.mock('../src/sfx.js', async (original) => ({ ...(await original<object>()), ...sfx }));

import { hearRace, sweepAhead, type LiveRace } from '../src/race.js';
import { useGame } from '../src/store.js';

const T0 = 1_000_000;
const GO = T0 + RACE_COUNTDOWN_MS;
const isNumber = (c: string): boolean => c >= '0' && c <= '8';

const started = (now = T0): RaceRoom => {
  const room = createRace('ABC234', 'expert', now);
  takeRaceSeat(room, now);
  takeRaceSeat(room, now);
  setRaceReady(room, 'w', true, now);
  setRaceReady(room, 'b', true, now);
  return room;
};
/** La casilla que ya se sabe segura, y la que hay que adivinar. */
const known = ({ ahead, you }: RaceView): number =>
  [...ahead].findIndex((c, i) => isNumber(c) && you.board.cells[i] === '#');
const unknown = ({ ahead }: RaceView): number => ahead.indexOf('#');

describe('006 FR-5 la jugada se dibuja en el acto', () => {
  /** Con la primera casilla ya abierta y algo que deducir. */
  const playing = (): { room: RaceRoom; race: LiveRace } => {
    for (;;) {
      const room = started();
      sweepRace(room, 'w', { op: 'open', cell: 200, seq: 1 }, GO);
      const race = hearRace(null, raceViewFor(room, 'w', GO), GO);
      if (known(race.view) >= 0) return { room, race };
    }
  };

  it('AC-520: una bandera y una casilla segura se ven antes de que conteste el servidor', () => {
    const { race } = playing();
    const mine = unknown(race.view);
    const flagged = sweepAhead(race, { op: 'flag', cell: mine, seq: 2 });
    expect(flagged.view.you.board.cells[mine]).toBe('F');

    const safe = known(race.view);
    const opened = sweepAhead(flagged, { op: 'open', cell: safe, seq: 3 });
    expect(opened.view.you.board.cells[safe]).toBe(race.view.ahead[safe]);
    expect(opened.view.you.board.cells[mine]).toBe('F');
  });

  it('AC-522: lo que mueve el rival no borra lo que tu tienes de camino', () => {
    const { room, race } = playing();
    const mine = unknown(race.view);
    const flagged = sweepAhead(race, { op: 'flag', cell: mine, seq: 2 });

    // El servidor todavia no sabe nada de esa bandera cuando cuenta la jugada del rival.
    sweepRace(room, 'b', { op: 'flag', cell: 0, seq: 1 }, GO);
    const heard = hearRace(flagged, raceViewFor(room, 'w', GO), GO);
    expect(heard.view.rival!.board.cells[0]).toBe('F');
    expect(heard.view.you.board.cells[mine]).toBe('F');
    expect(heard.pending).toHaveLength(1);

    // Y cuando la atiende no se aplica dos veces, que la quitaria.
    sweepRace(room, 'w', { op: 'flag', cell: mine, seq: 2 }, GO);
    const settled = hearRace(heard, raceViewFor(room, 'w', GO), GO);
    expect(settled.pending).toHaveLength(0);
    expect(settled.view.you.board.cells[mine]).toBe('F');
  });

  it('AC-522: si la carrera termina, lo que iba de camino ya no cuenta', () => {
    const { room, race } = playing();
    const safe = known(race.view);
    const opened = sweepAhead(race, { op: 'open', cell: safe, seq: 2 });
    room.phase = 'over';
    const over = hearRace(opened, raceViewFor(room, 'w', GO), GO);
    expect(over.view.you.board.cells[safe]).toBe('#');
    expect(over.pending).toHaveLength(0);
  });

  it('AC-520/AC-522: con 145 ms de ida y vuelta nunca se dibuja un numero falso', () => {
    /** Casillas con un numero que no es el suyo, y las que lo tenian y lo perdieron. */
    const wrong = ({ you }: RaceView, real: number[]): number[] =>
      real.flatMap((n, i) => (isNumber(you.board.cells[i]) && you.board.cells[i] !== String(n) ? [i] : []));
    const retaken = (before: RaceView, after: RaceView): number[] =>
      [...before.you.board.cells].flatMap((c, i) =>
        isNumber(c) && !isNumber(after.you.board.cells[i]) ? [i] : [],
      );
    const rng = createRng(3);
    // Las minas de una carrera no llevan semilla. Aqui si, o un fallo no se podria repetir.
    const mines = createRng(4);
    const dealt = vi.spyOn(crypto, 'getRandomValues').mockImplementation((out) => {
      (out as unknown as Uint32Array)[0] = mines.int(2 ** 32);
      return out;
    });
    onTestFinished(() => dealt.mockRestore());
    const LAG = 72;
    let instant = 0;
    let waited = 0;
    for (let game = 0; game < 12; game++) {
      const room = started();
      let race = hearRace(null, raceViewFor(room, 'w', GO), GO);
      const up: { at: number; sweep: RaceSweep }[] = [];
      const down: { at: number; view: RaceView }[] = [];
      let seq = 0;

      for (let now = GO; now < GO + 30_000; now += 8) {
        while (up[0]?.at <= now) {
          sweepRace(room, 'w', up.shift()!.sweep, now);
          down.push({ at: now + LAG, view: raceViewFor(room, 'w', now) });
        }
        if (rng.int(40) === 0 && sweepRace(room, 'b', { op: 'flag', cell: rng.int(480), seq: 0 }, now)) {
          down.push({ at: now + LAG, view: raceViewFor(room, 'w', now) });
        }
        const before = race.view;
        while (down[0]?.at <= now) race = hearRace(race, down.shift()!.view, now);

        const real = room.seats.w!.board;
        if (race.view.you.board.status === 'lost') break;
        // Un numero que ya se vio no se vuelve a tapar.
        if (race.view !== before) expect(retaken(before, race.view)).toEqual([]);
        // Hasta unos 100 ms entre jugadas, y sin pulsar en lo que ya se sabe que es mina.
        if (now < GO + 29_000 && rng.int(12) === 0) {
          const safe = known(race.view);
          const op: SweeperOp = seq === 0 ? 'open' : (['open', 'open', 'flag', 'chord'] as const)[rng.int(4)];
          const free = real.mines?.flatMap((m, i) => (m || real.revealed[i] ? [] : [i])) ?? [200];
          const cell =
            op !== 'open' ? rng.int(480) : safe >= 0 ? safe : (free[rng.int(free.length)] ?? 0);
          const sweep = { op, cell, seq: ++seq };
          const next = sweepAhead(race, sweep);
          if (op === 'open') next.view === race.view ? waited++ : instant++;
          race = next;
          expect(wrong(race.view, real.adjacency)).toEqual([]);
          up.push({ at: now + LAG, sweep });
        }
      }
      if (race.view.you.board.status !== 'lost') {
        expect(race.pending).toHaveLength(0);
        expect(race.view.you.board.cells).toBe(raceViewFor(room, 'w', GO).you.board.cells);
      }
    }
    expect(instant).toBeGreaterThan(waited);
  });
});

describe('006 FR-5 la carrera en el store', () => {
  class FakeSocket {
    static readonly OPEN = 1;
    static last: FakeSocket;
    readyState = FakeSocket.OPEN;
    sent: ClientMessage[] = [];
    onopen: (() => void) | null = null;
    onmessage: ((event: { data: string }) => void) | null = null;
    onclose: ((event: { code: number }) => void) | null = null;
    constructor() {
      FakeSocket.last = this;
    }
    send(raw: string): void {
      this.sent.push(JSON.parse(raw) as ClientMessage);
    }
    close(): void {}
    receive(message: ServerMessage): void {
      this.onmessage?.({ data: JSON.stringify(message) });
    }
  }

  let room: RaceRoom;
  const socket = () => FakeSocket.last;
  const tell = () => socket().receive({ t: 'race', race: raceViewFor(room, 'w', GO) });
  const cells = () => useGame.getState().race!.view.you.board.cells;
  /** Lo que haria el servidor con todo lo que le ha llegado. */
  let answered = 0;
  const answer = (): void => {
    for (const message of socket().sent.slice(answered)) {
      answered++;
      if (message.t !== 'sweep') continue;
      sweepRace(room, 'w', message, GO);
      tell();
    }
  };

  beforeEach(() => {
    vi.useFakeTimers({ now: GO });
    vi.stubGlobal('window', globalThis);
    vi.stubGlobal('WebSocket', FakeSocket);
    vi.stubGlobal('location', { protocol: 'http:', hostname: 'localhost', port: '8787' });
    const saved = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => saved.get(key) ?? null,
      setItem: (key: string, value: string) => void saved.set(key, value),
      removeItem: (key: string) => void saved.delete(key),
    });
    answered = 0;
    useGame.getState().hostOnline({ game: 'race', level: 'expert' });
    socket().receive({ t: 'race-seated', code: 'ABC234', token: 'un-token' });
    do {
      room = started();
      tell();
      sweepRace(room, 'w', { op: 'open', cell: 200, seq: 0 }, GO);
      tell();
    } while (known(useGame.getState().race!.view) < 0);
    Object.values(sfx).forEach((f) => f.mockClear());
  });
  afterEach(() => {
    useGame.getState().backToMenu();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('AC-520: se dibuja y suena al pulsar, y la respuesta no lo repite', () => {
    const safe = known(useGame.getState().race!.view);
    useGame.getState().sweepRace('open', safe);
    expect(cells()[safe]).toMatch(/\d/);
    expect(sfx.playReveal).toHaveBeenCalledTimes(1);
    expect(socket().sent.at(-1)).toMatchObject({ t: 'sweep', op: 'open', cell: safe });

    const drawn = cells();
    answer();
    expect(cells()).toBe(drawn);
    expect(sfx.playReveal).toHaveBeenCalledTimes(1);
  });

  it('AC-605: el audio se prepara al pulsar Listo, una sola vez y solo si hay sonido', () => {
    const node = { connect: () => {}, gain: { value: 0 } };
    const create = vi.fn(() => ({ createGain: () => node, state: 'running' }));
    vi.stubGlobal('AudioContext', function () {
      return create();
    });
    const { readyForRace, setSoundOn } = useGame.getState();
    setSoundOn(false);
    readyForRace(true);
    expect(create).not.toHaveBeenCalled();

    vi.stubGlobal('AudioContext', undefined); // encender el sonido ya lo prepara: aqui no toca
    setSoundOn(true);
    vi.stubGlobal('AudioContext', function () {
      return create();
    });
    readyForRace(true);
    expect(socket().sent.at(-1)).toEqual({ t: 'ready', ready: true });
    expect(create).toHaveBeenCalledTimes(1);
    readyForRace(false);
    expect(create).toHaveBeenCalledTimes(1);
  });

  it('AC-522: cada jugada lleva un numero mayor que la anterior', () => {
    for (const cell of [1, 2, 3]) useGame.getState().sweepRace('flag', cell);
    const seqs = socket().sent.flatMap((m) => (m.t === 'sweep' ? [m.seq] : []));
    expect(seqs).toHaveLength(3);
    expect(seqs[0]).toBeGreaterThan(0);
    expect(seqs[1]).toBe(seqs[0] + 1);
    expect(seqs[2]).toBe(seqs[1] + 1);
  });

  /** Se cae la conexion, pasa `meanwhile` sin ella, y el cliente recupera su asiento solo. */
  const drop = (meanwhile: () => void = () => {}, failedRetries = 0): void => {
    const before = socket();
    before.readyState = 3;
    before.onclose?.({ code: 1006 });
    meanwhile();
    for (let i = 0; i < failedRetries; i++) {
      vi.advanceTimersByTime(8000);
      socket().onclose?.({ code: 1006 });
    }
    vi.advanceTimersByTime(8000);
    expect(socket()).not.toBe(before);
    answered = 0;
    resumeRaceSeat(room, room.seats.w!.token, GO);
    socket().onopen?.();
    socket().receive({ t: 'race-seated', code: 'ABC234', token: 'un-token' });
    tell();
  };

  it('AC-522: lo que se perdio con la conexion no se queda dibujado', () => {
    const mine = unknown(useGame.getState().race!.view);
    useGame.getState().sweepRace('flag', mine); // nadie la atiende: se cayo por el camino
    expect(cells()[mine]).toBe('F');
    drop();
    expect(cells()[mine]).toBe('#');
  });

  it('AC-522: sin conexion se juega sobre lo ultimo que confirmo el servidor', () => {
    const mine = unknown(useGame.getState().race!.view);
    useGame.getState().sweepRace('flag', mine); // no llega
    drop(() => {
      // Si siguiera dibujada, pulsar para quitarla la pondria: el servidor nunca la tuvo.
      expect(cells()[mine]).toBe('#');
      useGame.getState().sweepRace('flag', mine);
      expect(cells()[mine]).toBe('F');
    });
    answer();
    expect(cells()[mine]).toBe('F');
    expect(raceViewFor(room, 'w', GO).you.board.cells[mine]).toBe('F');
  });

  it.each([
    ['a la primera', 0],
    ['tras dos intentos fallidos', 2],
  ])('AC-522: lo pulsado sin conexion se conserva al volver %s, y no suena dos veces', (_when, failed) => {
    const { view } = useGame.getState().race!;
    const safe = known(view);
    const mine = unknown(view);
    drop(() => {
      useGame.getState().sweepRace('open', safe);
      useGame.getState().sweepRace('flag', mine);
    }, failed);
    const drawn = cells();
    expect(drawn[safe]).toMatch(/\d/);
    expect(drawn[mine]).toBe('F');

    answer();
    expect(cells()).toBe(drawn);
    expect(raceViewFor(room, 'w', GO).you.board.cells).toBe(drawn);
    expect(useGame.getState().race!.pending).toHaveLength(0);
    expect(sfx.playReveal).toHaveBeenCalledTimes(1);
  });
});
