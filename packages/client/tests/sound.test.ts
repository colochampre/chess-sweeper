/** 006 FR-6: que suena al destapar y al contar, sin navegador ni altavoces. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  applyMove,
  classicConfig,
  createGame,
  legalMoves,
  configFor,
  createRace,
  createSweeper,
  leaveRace,
  raceViewFor,
  setRaceReady,
  sweeperSize,
  takeRaceSeat,
  type GameEvent,
} from '@cm/engine';

const sfx = vi.hoisted(() => ({
  playReveal: vi.fn(),
  playExplosion: vi.fn(),
  playOutcome: vi.fn(),
  playPath: vi.fn(),
  playHop: vi.fn(),
  playCapture: vi.fn(),
}));
vi.mock('../src/sfx.js', async (original) => ({ ...(await original<object>()), ...sfx }));

import { playEvents, type AnimApi } from '../src/anim/eventPlayer.js';
import { countdownCue, countdownNumber, openedCells, phaseNow, type RaceInfo } from '../src/race.js';
import { revealGain } from '../src/sfx.js';
import { useSweeper } from '../src/sweeperStore.js';

beforeEach(() => Object.values(sfx).forEach((f) => f.mockClear()));
afterEach(() => vi.unstubAllGlobals());

describe('006 FR-6 sonido al destapar', () => {
  it('AC-601: cuantas mas casillas, mas fuerte, y con tope', () => {
    const [none, one, two, nine, forty, top, more] = [0, 1, 2, 9, 40, 64, 400].map(revealGain);
    expect(none).toBe(0);
    expect(one).toBeGreaterThan(0);
    expect(two).toBeGreaterThan(one);
    expect(nine).toBeGreaterThan(two);
    expect(forty).toBeGreaterThan(nine);
    expect(top).toBeGreaterThan(forty);
    expect(more).toBe(top);
  });

  it('AC-602: en el individual suena lo destapado, no una bandera ni un clic sin efecto', () => {
    const { setLevel, play } = useSweeper.getState();
    setLevel('expert');
    play('flag', 0);
    expect(sfx.playReveal).not.toHaveBeenCalled();
    play('open', 200);
    const opened = useSweeper.getState().board.revealed.filter(Boolean).length;
    expect(sfx.playReveal.mock.calls).toEqual([[opened]]);
    play('flag', 200);
    expect(sfx.playReveal).toHaveBeenCalledTimes(1);
  });

  it('AC-602: al pisar una mina solo suena la explosion, y al ganar solo la victoria', () => {
    const { setLevel, play } = useSweeper.getState();
    setLevel('beginner');
    play('open', 40);
    sfx.playReveal.mockClear();
    play('open', useSweeper.getState().board.mines!.indexOf(true));
    expect(sfx.playExplosion).toHaveBeenCalledTimes(1);
    expect(sfx.playReveal).not.toHaveBeenCalled();

    // Un campo de dos casillas: destapar la que no tiene mina ya es ganar.
    useSweeper.setState({
      board: { ...createSweeper(sweeperSize('beginner', 'solo')), files: 2, ranks: 1, mineCount: 1,
        mines: [true, false], adjacency: [0, 1], revealed: [false, false], flags: [false, false],
        status: 'playing' },
    });
    play('open', 1);
    expect(useSweeper.getState().board.status).toBe('won');
    expect(sfx.playOutcome.mock.calls).toEqual([['win']]);
    expect(sfx.playReveal).not.toHaveBeenCalled();
    setLevel('beginner');
  });

  it('AC-603: en la carrera cuenta lo recien destapado, y un tablero nuevo no suena', () => {
    expect(openedCells('####', '1F##')).toBe(1);
    expect(openedCells('1###', '1021')).toBe(3);
    expect(openedCells('1###', '1F##')).toBe(0);
    expect(openedCells('1021', '####')).toBe(0);
  });

  const api: AnimApi = {
    config: configFor('normal'),
    orientation: () => 'w',
    setPieceSquare: () => {},
    removePiece: () => {},
    markDying: () => {},
    promote: () => {},
    setBlasts: () => {},
    burnCells: () => {},
    reveal: () => {},
    gameEnd: () => {},
  };

  it('AC-604: en el ajedrez minado suena al destapar, salvo tras una explosion', async () => {
    const reveal: GameEvent = { type: 'reveal', cells: [20, 21, 22] };
    await playEvents([reveal], api);
    expect(sfx.playReveal.mock.calls).toEqual([[3]]);
    sfx.playReveal.mockClear();
    await playEvents([{ type: 'explosion', center: 20, cells: [20], victims: [] } as GameEvent, reveal], api);
    expect(sfx.playExplosion).toHaveBeenCalledTimes(1);
    expect(sfx.playReveal).not.toHaveBeenCalled();
  });

  it('AC-604: el ajedrez normal no destapa nada al mover', () => {
    const game = createGame({ ...classicConfig(), seed: 1 });
    for (const move of legalMoves(game)) {
      expect(applyMove(game, move).events.some((e) => e.type === 'reveal')).toBe(false);
    }
  });

  describe('AC-605: el audio se prepara con la primera pulsacion', () => {
    const create = vi.fn(() => ({ createGain: () => ({ connect: () => {}, gain: {} }), state: 'running' }));
    const loadPage = async () => {
      create.mockClear();
      vi.stubGlobal('window', { AudioContext: function () { return create(); } });
      vi.resetModules();
      const { prepareSound, setSoundEnabled } =
        await vi.importActual<typeof import('../src/sfx.js')>('../src/sfx.js');
      const page = new EventTarget();
      prepareSound(page);
      return { press: (type: string) => page.dispatchEvent(new Event(type)), setSoundEnabled };
    };

    it.each(['pointerdown', 'keydown'])('con %s, y una sola vez', async (type) => {
      const { press } = await loadPage();
      expect(create).not.toHaveBeenCalled();
      press(type);
      expect(create).toHaveBeenCalledTimes(1);
      ['pointerdown', 'keydown'].forEach(press);
      expect(create).toHaveBeenCalledTimes(1);
    });

    it('con el sonido apagado no se prepara', async () => {
      const { press, setSoundEnabled } = await loadPage();
      setSoundEnabled(false);
      press('pointerdown');
      expect(create).not.toHaveBeenCalled();
    });
  });

  describe('AC-606: la cuenta atras de la carrera', () => {
    const T0 = 1_000_000;
    const counting = () => {
      const room = createRace('AAAAAA', 'beginner', T0);
      takeRaceSeat(room, T0);
      takeRaceSeat(room, T0);
      setRaceReady(room, 'w', true, T0);
      setRaceReady(room, 'b', true, T0);
      return room;
    };
    /** Lo que suena, y cuando, si la pantalla se dibuja en esos instantes. */
    const heard = (steps: [ms: number, race: RaceInfo][]) => {
      let before: number | null = null;
      return steps.flatMap(([ms, race]) => {
        const count = countdownNumber(race, T0 + ms);
        const cue = countdownCue(before, count, phaseNow(race, T0 + ms));
        before = count;
        return cue === null ? [] : [[ms, cue]];
      });
    };

    it('un aviso por numero y otro al empezar, aunque se dibuje veinte veces por segundo', () => {
      const race = { view: raceViewFor(counting(), 'w', T0), startsAt: T0 + 3000 };
      const steps = Array.from({ length: 80 }, (_, i): [number, RaceInfo] => [i * 50, race]);
      expect(heard(steps)).toEqual([[0, 'tick'], [1000, 'tick'], [2000, 'tick'], [3000, 'go']]);
    });

    it('si se cancela no suena el de empezar, y la siguiente cuenta suena entera', () => {
      const room = counting();
      const first = { view: raceViewFor(room, 'w', T0), startsAt: T0 + 3000 };
      leaveRace(room, 'b', T0 + 1500);
      const lobby = { view: raceViewFor(room, 'w', T0 + 1500), startsAt: null };
      expect(lobby.view.phase).toBe('lobby');
      takeRaceSeat(room, T0 + 1600);
      setRaceReady(room, 'w', true, T0 + 2000);
      setRaceReady(room, 'b', true, T0 + 2000);
      const again = { view: raceViewFor(room, 'w', T0 + 2000), startsAt: T0 + 5000 };
      expect(heard([[0, first], [1000, first], [1500, lobby], [2000, again], [3000, again], [4000, again], [5000, again]]))
        .toEqual([[0, 'tick'], [1000, 'tick'], [2000, 'tick'], [3000, 'tick'], [4000, 'tick'], [5000, 'go']]);
    });

    it('volver a una carrera ya empezada no suena, ni repetir un numero', () => {
      expect(countdownCue(null, null, 'playing')).toBeNull();
      expect(countdownCue(2, 3, 'countdown')).toBeNull();
    });

    it('el de empezar es mas agudo y mas largo, y con el sonido apagado no suena ninguno', async () => {
      const played: { hz: number; seconds: number }[] = [];
      const param = { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} };
      const node = (extra = {}) => ({ connect: (to: unknown) => to, ...extra });
      const create = () => ({
        state: 'running',
        currentTime: 0,
        createGain: () => node({ gain: { ...param } }),
        createOscillator: () => {
          const note = { hz: 0, seconds: 0 };
          return node({
            frequency: { ...param, setValueAtTime: (hz: number) => void (note.hz = hz) },
            start: () => void played.push(note),
            stop: (at: number) => void (note.seconds = at),
          });
        },
      });
      vi.stubGlobal('window', { AudioContext: function () { return create(); } });
      vi.resetModules();
      const { playCountdown, setSoundEnabled } =
        await vi.importActual<typeof import('../src/sfx.js')>('../src/sfx.js');
      playCountdown('tick');
      playCountdown('go');
      expect(played).toHaveLength(2);
      const [tick, go] = played;
      expect(go!.hz).toBeGreaterThan(tick!.hz);
      expect(go!.seconds).toBeGreaterThan(tick!.seconds);
      setSoundEnabled(false);
      playCountdown('tick');
      playCountdown('go');
      expect(played).toHaveLength(2);
    });
  });
});
