/** 006 AC-523 y AC-524: el cartel al terminar la carrera, sin navegador. */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  RACE_COUNTDOWN_MS,
  createRace,
  leaveRace,
  playRace,
  raceViewFor,
  resumeRaceSeat,
  setRaceReady,
  takeRaceSeat,
  type Color,
  type RaceRoom,
  type RaceView,
  type ServerMessage,
} from '@cm/engine';

vi.mock('../src/sfx.js', async (original) => ({
  ...(await original<object>()),
  playReveal: vi.fn(),
  playExplosion: vi.fn(),
  playOutcome: vi.fn(),
}));

import { RaceResult } from '../src/components/RaceResult.js';
import { translate, type Key } from '../src/i18n.js';
import { useLang } from '../src/lang.js';
import { leaveWarning, raceStatus, rematchButton, type RaceOutcome } from '../src/race.js';
import { useGame } from '../src/store.js';

const KEY = 'cm-sweeper-times';
const T0 = 1_000_000;
const GO = T0 + RACE_COUNTDOWN_MS;

const started = (): RaceRoom => {
  const room = createRace('ABC234', 'beginner', T0);
  takeRaceSeat(room, T0);
  takeRaceSeat(room, T0);
  setRaceReady(room, 'w', true, T0);
  setRaceReady(room, 'b', true, T0);
  return room;
};
const clear = (room: RaceRoom, color: Color, now: number): void => {
  playRace(room, color, 'open', 40, GO);
  const { mines } = room.seats[color]!.board;
  mines!.forEach((mine, cell) => {
    if (!mine) playRace(room, color, 'open', cell, now);
  });
};
/** Deja destapadas justo `count` casillas sin mina. */
const uncover = (room: RaceRoom, color: Color, count: number): void => {
  playRace(room, color, 'open', 40, GO);
  const seat = room.seats[color]!;
  let left = count;
  seat.board = {
    ...seat.board,
    status: 'playing',
    revealed: seat.board.mines!.map((mine) => !mine && left-- > 0),
  };
};
const explodeWith = (room: RaceRoom, color: Color, count: number): void => {
  uncover(room, color, count);
  playRace(room, color, 'open', room.seats[color]!.board.mines!.indexOf(true), GO);
};

class FakeSocket {
  static readonly OPEN = 1;
  static last: FakeSocket;
  readyState = FakeSocket.OPEN;
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: string }) => void) | null = null;
  onclose: ((event: { code: number }) => void) | null = null;
  constructor() {
    FakeSocket.last = this;
  }
  send(): void {}
  close(): void {}
  receive(message: ServerMessage): void {
    this.onmessage?.({ data: JSON.stringify(message) });
  }
}

let saved: Map<string, string>;
let writes: number;

beforeEach(() => {
  vi.useFakeTimers({ now: GO });
  saved = new Map();
  writes = 0;
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('WebSocket', FakeSocket);
  vi.stubGlobal('location', { protocol: 'http:', hostname: 'localhost', port: '8787' });
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (key === KEY) writes++;
      saved.set(key, value);
    },
    removeItem: (key: string) => void saved.delete(key),
  });
});
afterEach(() => {
  useGame.getState().backToMenu();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const socket = () => FakeSocket.last;
const card = () => useGame.getState().raceResult;
const tell = (room: RaceRoom) => socket().receive({ t: 'race', race: raceViewFor(room, 'w', Date.now()) });
const sit = (): void => {
  useGame.getState().hostOnline({ game: 'race', level: 'beginner' });
  socket().receive({ t: 'race-seated', code: 'ABC234', token: 'un-token' });
};
/** Sentado, y viendo la carrera en juego. */
const watching = (): RaceRoom => {
  sit();
  const room = started();
  tell(room);
  return room;
};

describe('006 AC-523 cuando sale el cartel', () => {
  it('AC-523/AC-408: al ganar limpiando sale con el tiempo del servidor y se guarda una vez', () => {
    const room = watching();
    expect(card()).toBeNull();
    clear(room, 'w', GO + 10_809);
    tell(room);
    expect(card()).toMatchObject({ outcome: 'won', ms: 10_800, place: 0, isRecord: false });
    tell(room);
    expect(writes).toBe(1);
    expect(JSON.parse(saved.get(KEY)!).beginner).toHaveLength(1);
  });

  it('AC-523: recargar con la carrera terminada no lo vuelve a sacar ni guarda otra vez', () => {
    const room = started();
    clear(room, 'w', GO + 5000);
    sit();
    tell(room);
    tell(room);
    expect(card()).toBeNull();
    expect(writes).toBe(0);
  });

  it('AC-523: si la carrera termina durante una caida, sale al volver', () => {
    const room = watching();
    socket().readyState = 3;
    socket().onclose?.({ code: 1006 });
    clear(room, 'w', GO + 5000);
    vi.advanceTimersByTime(8000);
    resumeRaceSeat(room, room.seats.w!.token, Date.now());
    socket().onopen?.();
    socket().receive({ t: 'race-seated', code: 'ABC234', token: 'un-token' });
    tell(room);
    expect(card()).toMatchObject({ outcome: 'won', ms: 5000 });
  });

  it.each<[string, (room: RaceRoom) => void]>([
    ['al cerrarlo', () => useGame.getState().closeRaceResult()],
    [
      'con la revancha',
      (room) => {
        setRaceReady(room, 'w', true, GO);
        setRaceReady(room, 'b', true, GO);
        tell(room);
      },
    ],
    [
      'al llegar un rival nuevo',
      (room) => {
        leaveRace(room, 'b', GO);
        tell(room);
        takeRaceSeat(room, GO);
        tell(room);
      },
    ],
    ['al salir', () => useGame.getState().backToMenu()],
  ])('AC-523: desaparece %s', (_when, act) => {
    const room = watching();
    clear(room, 'w', GO + 5000);
    tell(room);
    expect(card()).not.toBeNull();
    act(room);
    expect(card()).toBeNull();
  });

  it('AC-523: cerrado no vuelve a salir con la siguiente vista', () => {
    const room = watching();
    clear(room, 'w', GO + 5000);
    tell(room);
    useGame.getState().closeRaceResult();
    setRaceReady(room, 'b', true, GO);
    tell(room);
    expect(card()).toBeNull();
    expect(writes).toBe(1);
  });

  it('AC-524: que el rival pida la revancha o se vaya no lo quita', () => {
    const room = watching();
    clear(room, 'w', GO + 5000);
    tell(room);
    const shown = card();
    expect(shown).not.toBeNull();
    setRaceReady(room, 'b', true, GO);
    tell(room);
    leaveRace(room, 'b', GO);
    tell(room);
    expect(card()).toBe(shown);
  });
});

describe('006 AC-523 que dice y que guarda cada resultado', () => {
  it.each<[string, (room: RaceRoom) => void, object]>([
    ['perder porque limpia el rival', (room) => clear(room, 'b', GO + 5000), { outcome: 'lost', pct: 0 }],
    [
      'ganar por destapar mas',
      (room) => {
        explodeWith(room, 'w', 48);
        explodeWith(room, 'b', 20);
      },
      { outcome: 'further', pct: (100 * 48) / 71 },
    ],
    [
      'ganar explotado porque se va un rival que llevaba menos',
      (room) => {
        explodeWith(room, 'w', 48);
        uncover(room, 'b', 20);
        leaveRace(room, 'b', GO);
      },
      { outcome: 'further', pct: (100 * 48) / 71 },
    ],
    ['ganar porque el rival se va', (room) => leaveRace(room, 'b', GO), { outcome: 'ahead', pct: 0 }],
    [
      'empatar',
      (room) => {
        explodeWith(room, 'w', 20);
        explodeWith(room, 'b', 20);
      },
      { outcome: 'draw', pct: (100 * 20) / 71 },
    ],
  ])('AC-523: %s no guarda nada', (_name, end, expected) => {
    saved.set(KEY, JSON.stringify({ beginner: [{ ms: 9000, at: 1 }] }));
    const room = watching();
    end(room);
    tell(room);
    expect(card()).toEqual({ ...expected, best: [{ ms: 9000, at: 1 }] });
    expect(writes).toBe(0);
  });
});

const lang = useLang.getState().lang;
const say = (es: string, en: string) => (lang === 'es' ? es : en);

describe('006 AC-523/AC-524 el cartel de la carrera', () => {
  const view = (patch: { ready?: boolean; rival?: { ready?: boolean; left?: boolean } | null } = {}) => {
    const room = started();
    clear(room, 'w', GO + 5000);
    const base = raceViewFor(room, 'w', GO);
    return {
      ...base,
      you: { ...base.you, ready: patch.ready ?? false },
      rival: patch.rival === null ? null : { ...base.rival!, ...patch.rival },
    } as RaceView;
  };
  const best = [{ ms: 9000, at: T0 }];
  const draw = (result: RaceOutcome, told = view()) =>
    renderToStaticMarkup(
      createElement(RaceResult, { view: told, result, onClose: () => {}, onRematch: () => {} }),
    );
  const percent = say('Completaste el 67.61% del tablero', 'Game 67.61% complete');
  const pct = (100 * 48) / 71;

  it('AC-523: ganando limpio es el cartel del individual, con la fila resaltada', () => {
    const html = draw({ outcome: 'won', ms: 9000, best, place: 0, isRecord: true });
    expect(html).toContain(translate(lang, 'sweeper.newRecord'));
    expect(html).toContain(translate(lang, 'sweeper.score', { secs: '9.00' }));
    expect(html).toContain('aria-current');
  });

  it.each([
    ['ahead', 'Bien hecho!', 'Well done!', 'won'],
    // Exploto: gana, pero felicitarlo como a quien limpio su tablero suena raro.
    ['further', 'Llegaste mas lejos!', 'You got further!', 'won'],
    ['lost', 'Perdiste esta vez', 'You lost this one', 'lost'],
    ['draw', 'Empate', 'It&#x27;s a draw', 'draw'],
  ] as const)('AC-523: %s dice su titulo y el porcentaje, sin resaltar nada', (outcome, es, en, tone) => {
    const html = draw({ outcome, pct, best });
    expect(html).toContain(say(es, en));
    expect(html).toContain(percent);
    expect(html).toContain(`sweeper-result ${tone}`);
    expect(html).toContain('<ol');
    expect(html).not.toContain('aria-current');
  });

  const buttons = (html: string) => [...html.matchAll(/<button([^>]*)>([^<]*)<\/button>/g)];
  const labels = (keys: Key[]) => keys.map((key) => translate(lang, key));

  // Mas cortas que las de la barra: van en una fila con la de ver el tablero.
  it.each<[string, Parameters<typeof view>[0], string, boolean]>([
    ['sin pedirla', {}, say('Revancha', 'Rematch'), false],
    ['pedida por el rival', { rival: { ready: true } }, say('Aceptar revancha', 'Accept rematch'), false],
    ['pedida por vos', { ready: true }, say('Esperando…', 'Waiting…'), true],
  ])('AC-524: con la revancha %s', (_when, patch, label, disabled) => {
    const found = buttons(draw({ outcome: 'lost', pct, best }, view(patch)));
    expect(found.map((m) => m[2])).toEqual([...labels(['sweeper.viewBoard']), label]);
    expect(found[1][1].includes('disabled')).toBe(disabled);
  });

  it('AC-524: sin rival no hay revancha, y nunca niveles', () => {
    for (const patch of [{ rival: null }, { rival: { left: true } }]) {
      const html = draw({ outcome: 'lost', pct, best }, view(patch));
      expect(buttons(html).map((m) => m[2])).toEqual(labels(['sweeper.viewBoard']));
      expect(html).not.toContain('menuitemradio');
    }
    expect(rematchButton(view({ rival: null }))).toBeNull();
  });
});

describe('006 AC-504 lo que dice la barra', () => {
  const over = (outcome: RaceView['outcome'], reason: RaceView['reason']) =>
    raceStatus({ outcome, reason } as RaceView, 'over');

  it('AC-504: el desempate por lo destapado tiene sus frases', () => {
    expect(translate('es', over('won', 'both-exploded'))).toBe('Ganaste: explotaron los dos y destapaste mas.');
    expect(translate('es', over('lost', 'both-exploded'))).toBe(
      'Perdiste: explotaron los dos y tu rival destapo mas.',
    );
    expect(translate('es', over('draw', 'both-exploded'))).toBe(
      'Empate: explotaron los dos con lo mismo destapado.',
    );
    expect(over('won', 'cleared')).toBe('race.won');
    expect(over('draw', 'abandoned')).toBe('race.drawAbandoned');
  });

  it('AC-504: al explotar ya no se promete empate', () => {
    expect(translate('es', 'race.youExploded')).toBe(
      'Explotaste. Si tu rival tambien explota, gana el que destapo mas.',
    );
  });
});

describe('006 AC-510 el aviso al salir', () => {
  const warning = (exploded: number, mine: number, left = false) => {
    const room = started();
    explodeWith(room, 'b', exploded);
    uncover(room, 'w', mine);
    const view = raceViewFor(room, 'w', GO);
    return leaveWarning({ ...view, rival: { ...view.rival!, left } });
  };

  it.each([
    ['con mas destapado que vos, pierdes', 30, 20, false, 'leave.body'],
    ['con lo mismo, empate', 20, 20, false, 'leave.bodyDraw'],
    ['con menos, empate', 10, 20, false, 'leave.bodyDraw'],
    ['y que ademas se fue no puede ganar', 30, 20, true, 'leave.bodyDraw'],
  ] as const)('AC-510: contra un rival que exploto %s', (_when, exploded, mine, left, key) => {
    expect(warning(exploded, mine, left)).toBe(key);
  });

  it('AC-510: contra un rival que sigue en juego, pierdes', () => {
    const room = started();
    uncover(room, 'b', 5);
    uncover(room, 'w', 30);
    expect(leaveWarning(raceViewFor(room, 'w', GO))).toBe('leave.body');
  });
});
