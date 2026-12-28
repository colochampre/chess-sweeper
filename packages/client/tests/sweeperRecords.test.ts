/** 006 FR-4: los mejores tiempos del buscaminas individual, sin navegador. */
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GameSwitch } from '../src/components/GameSwitch.js';
import { SweeperResult } from '../src/components/SweeperResult.js';
import { ThemeSwitch } from '../src/components/ThemeSwitch.js';
import { translate } from '../src/i18n.js';
import { useLang } from '../src/lang.js';
import {
  addTime,
  formatScore,
  loadRecords,
  resolveRecords,
  safePercent,
  saveRecords,
  type SweeperRecord,
} from '../src/sweeperRecords.js';
import { useSweeper } from '../src/sweeperStore.js';

const KEY = 'cm-sweeper-times';
const T0 = 1_700_000_000_000;

const times = (...ms: number[]): SweeperRecord[] => ms.map((value, i) => ({ ms: value, at: i }));
const msOf = (list: readonly SweeperRecord[]) => list.map((r) => r.ms);

let storage: Map<string, string>;
let writes: number;

beforeEach(() => {
  storage = new Map();
  writes = 0;
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => storage.get(k) ?? null,
    setItem: (k: string, v: string) => {
      writes++;
      storage.set(k, v);
    },
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('006 AC-408 la lista de mejores tiempos', () => {
  it('AC-408: ordena de menor a mayor y dice el puesto que ocupo', () => {
    const { best, place } = addTime(times(1000, 3000), { ms: 2000, at: 9 });
    expect(msOf(best)).toEqual([1000, 2000, 3000]);
    expect(place).toBe(1);
  });

  it('AC-408: se quedan tres, y el que no entra no cambia nada', () => {
    expect(msOf(addTime(times(1000, 2000, 3000), { ms: 500, at: 9 }).best)).toEqual([500, 1000, 2000]);
    const out = addTime(times(1000, 2000, 3000), { ms: 4000, at: 9 });
    expect(out).toMatchObject({ place: null, isRecord: false });
    expect(msOf(out.best)).toEqual([1000, 2000, 3000]);
  });

  it('AC-408/AC-410: el empate va detras del que ya estaba, y no es record', () => {
    const tie = addTime(times(1000, 3000), { ms: 1000, at: 9 });
    expect(tie.best.map((r) => r.at)).toEqual([0, 9, 1]);
    expect(tie).toMatchObject({ place: 1, isRecord: true });
    // Iguala al unico que habia: no mejora ninguno.
    expect(addTime(times(1000), { ms: 1000, at: 9 })).toMatchObject({ place: 1, isRecord: false });
    expect(addTime(times(1000, 2000, 3000), { ms: 3000, at: 9 }).place).toBeNull();
  });

  it('AC-410: ni la primera victoria ni llenar un hueco libre son record', () => {
    expect(addTime([], { ms: 9000, at: 1 })).toMatchObject({ place: 0, isRecord: false });
    expect(addTime(times(1000), { ms: 2000, at: 1 })).toMatchObject({ place: 1, isRecord: false });
    expect(addTime(times(1000, 2000), { ms: 3000, at: 1 })).toMatchObject({ place: 2, isRecord: false });
  });

  it('AC-410: mejorar el tercero o el primero si lo es', () => {
    expect(addTime(times(1000, 2000, 3000), { ms: 2500, at: 9 })).toMatchObject({ place: 2, isRecord: true });
    expect(addTime(times(1000, 2000, 3000), { ms: 900, at: 9 })).toMatchObject({ place: 0, isRecord: true });
  });

  it('AC-409: el tiempo se escribe en segundos con dos decimales', () => {
    // Se corta, no se redondea: el cartel no puede decir un segundo que no se llego a jugar.
    expect([10800, 10809, 0, 999, 61234].map(formatScore)).toEqual([
      '10.80', '10.80', '0.00', '0.99', '61.23',
    ]);
  });
});

describe('006 AC-412 cuanto se llevaba destapado', () => {
  /** Un tablero con `mines` minas al principio y las `open` primeras casillas libres destapadas. */
  const board = (size: number, mines: number, open: number) => ({
    mines: Array.from({ length: size }, (_, i) => i < mines),
    revealed: Array.from({ length: size }, (_, i) => i >= mines && i < mines + open),
  });
  const percent = ({ revealed, mines }: ReturnType<typeof board>) => safePercent(revealed, mines).toFixed(2);

  it('AC-412: casillas libres destapadas sobre todas las libres', () => {
    expect(percent(board(81, 10, 48))).toBe('67.61');
  });

  it('AC-412: la mina pisada no cuenta aunque figure destapada', () => {
    const only = board(81, 10, 0);
    only.revealed[0] = true;
    expect(percent(only)).toBe('0.00');
  });

  it('AC-412: a una casilla de ganar el experto no dice 100', () => {
    expect(percent(board(480, 99, 380))).toBe('99.74');
  });

  it('AC-412: sin minas repartidas no hay nada destapado', () => {
    expect(safePercent([false, false], null)).toBe(0);
  });
});

describe('006 AC-408 lo guardado en el navegador', () => {
  it('AC-408: cualquier cosa con otra forma se ignora sin fallar', () => {
    for (const saved of [null, undefined, 3, 'x', [], {}, { beginner: 7 }, { beginner: {} }]) {
      expect(resolveRecords(saved), JSON.stringify(saved)).toEqual({});
    }
  });

  it('AC-408: se descartan los niveles y tiempos imposibles, y se reordena y recorta', () => {
    const good = (ms: number) => ({ ms, at: T0 });
    expect(
      resolveRecords({
        nightmare: [good(1)],
        beginner: [
          null,
          'x',
          { ms: '1', at: T0 },
          { ms: -1, at: T0 },
          { ms: Infinity, at: T0 },
          { ms: NaN, at: T0 },
          { ms: 5 },
          { ms: 5, at: -1 },
          // Una fecha que no existe romperia el formateo al pintar.
          { ms: 5, at: 1e300 },
          good(4000),
          good(1000),
          good(3000),
          good(2000),
        ],
      }),
    ).toEqual({ beginner: [good(1000), good(2000), good(3000)] });
  });

  it('AC-408: cada nivel tiene los suyos', () => {
    saveRecords({ beginner: times(1000), expert: times(9000) });
    expect(loadRecords()).toEqual({ beginner: times(1000), expert: times(9000) });
    expect([...storage.keys()]).toEqual([KEY]);
  });

  it('AC-408: un texto que no es JSON se lee como vacio', () => {
    storage.set(KEY, '{roto');
    expect(loadRecords()).toEqual({});
  });

  it('AC-408: si el almacenamiento falla, ni leer ni guardar rompen', () => {
    const deny = () => {
      throw new Error('denied');
    };
    vi.stubGlobal('localStorage', { getItem: deny, setItem: deny });
    expect(loadRecords()).toEqual({});
    expect(() => saveRecords({ beginner: times(1000) })).not.toThrow();
  });
});

const game = () => useSweeper.getState();

/** Gana la partida del nivel elegido tardando `ms` desde la primera casilla. */
function win(ms: number, startAt = T0): void {
  vi.setSystemTime(startAt);
  game().play('open', 0);
  vi.setSystemTime(startAt + ms);
  const { mines } = game().board;
  mines!.forEach((mine, cell) => {
    if (!mine) game().play('open', cell);
  });
  expect(game().board.status).toBe('won');
}

describe('006 FR-4 al ganar', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    game().setLevel('beginner');
  });

  it('AC-408/AC-409: ganar guarda el tiempo y prepara el cartel', () => {
    win(10800);
    const record = { ms: 10800, at: T0 + 10800 };
    expect(game().result).toEqual({ outcome: 'won', ms: 10800, best: [record], place: 0, isRecord: false });
    expect(loadRecords()).toEqual({ beginner: [record] });
  });

  it('AC-408/AC-410: se lee lo guardado en ese momento, que pudo escribirlo otra pestana', () => {
    game().play('open', 0);
    saveRecords({ beginner: times(60000), expert: times(5) });
    game().restart();
    win(10000);
    expect(game().result).toMatchObject({ place: 0, isRecord: true });
    expect(msOf(loadRecords().beginner!)).toEqual([10000, 60000]);
    expect(msOf(loadRecords().expert!)).toEqual([5]);
  });

  it('AC-410: dos tiempos que se leen igual son un empate, aunque difieran en milisegundos', () => {
    win(10809);
    game().restart();
    win(10801, T0 + 60000);
    expect(game().result).toMatchObject({ place: 1, isRecord: false });
    expect(msOf(loadRecords().beginner!)).toEqual([10800, 10800]);
  });

  it('AC-409: sin almacenamiento el cartel sale igual, con la partida recien ganada', () => {
    const deny = () => {
      throw new Error('denied');
    };
    vi.stubGlobal('localStorage', { getItem: deny, setItem: deny });
    win(2000);
    expect(game().result).toMatchObject({ ms: 2000, place: 0, isRecord: false });
    expect(msOf(game().result!.best)).toEqual([2000]);
  });

  /** Destapa la primera casilla y despues una mina. */
  const lose = () => {
    game().play('open', 0);
    game().play('open', game().board.mines!.indexOf(true));
    expect(game().board.status).toBe('lost');
  };

  it('AC-408/AC-409: perder prepara el cartel con lo guardado y no escribe nada', () => {
    game().play('open', 0);
    // Guardados despues de empezar: se leen al terminar.
    saveRecords({ beginner: times(9000, 12000), expert: times(5) });
    writes = 0;
    game().play('open', game().board.mines!.indexOf(true));
    const { board, result } = game();
    expect(result).toEqual({
      outcome: 'lost',
      pct: safePercent(board.revealed, board.mines),
      best: times(9000, 12000),
    });
    expect(writes).toBe(0);
  });

  it('AC-409: perder sin tiempos guardados deja la lista vacia', () => {
    lose();
    expect(game().result).toMatchObject({ outcome: 'lost', best: [] });
    expect(writes).toBe(0);
  });

  it('AC-411: ver el tablero cierra el cartel y deja la partida terminada', () => {
    win(3000);
    const { board, startedAt, endedAt } = game();
    game().closeResult();
    expect(game().result).toBeNull();
    expect(game().board).toBe(board);
    expect(game()).toMatchObject({ startedAt, endedAt });
  });

  it('AC-411: partida nueva y cambiar de nivel quitan el cartel', () => {
    win(3000);
    game().restart();
    expect(game().result).toBeNull();
    expect(game().board.status).toBe('ready');
    win(3000);
    game().setLevel('intermediate');
    expect(game().result).toBeNull();
  });
});

describe('006 AC-409 el cartel', () => {
  // Pintando en el servidor, el idioma es el inicial del store.
  const lang = useLang.getState().lang;
  const say = (es: string, en: string) => (lang === 'es' ? es : en);
  const best = [
    { ms: 9000, at: T0 },
    { ms: 10800, at: T0 },
  ];
  const draw = (result: object, level = 'beginner') =>
    renderToStaticMarkup(
      createElement(SweeperResult, {
        result,
        level,
        onClose: () => {},
        onNewGame: () => {},
        onPickLevel: () => {},
      } as unknown as Parameters<typeof SweeperResult>[0]),
    );
  const render = (isRecord: boolean) => draw({ outcome: 'won', ms: 10800, best, place: 1, isRecord });
  const lost = (list = best) => draw({ outcome: 'lost', pct: (48 / 71) * 100, best: list });
  /** Los botones a la vista: las opciones del menu van aparte. */
  const buttons = (html: string) => html.match(/<button(?![^>]*role="menuitemradio")/g);

  it('AC-409/AC-411: titulo, tiempo, mejores tiempos con su fecha y botones', () => {
    const html = render(false);
    expect(html).toContain('role="dialog"');
    expect(html).toContain(translate(lang, 'sweeper.wellDone'));
    expect(html).toContain(translate(lang, 'sweeper.score', { secs: '10.80' }));
    expect(html).toContain('9.00');
    expect(html).toContain(new Intl.DateTimeFormat(lang, { dateStyle: 'short' }).format(T0));
    expect(html.match(/<li/g)).toHaveLength(2);
    expect(buttons(html)).toHaveLength(3);
    expect(html).not.toContain('autofocus');
    // La fila recien hecha, y solo ella.
    expect(html.match(/aria-current/g)).toHaveLength(1);
    expect(html.indexOf('aria-current')).toBeGreaterThan(html.indexOf('9.00'));
  });

  it('AC-410: el titulo cambia cuando es record', () => {
    expect(render(true)).toContain(translate(lang, 'sweeper.newRecord'));
    expect(render(true)).not.toContain(translate(lang, 'sweeper.wellDone'));
  });

  it('AC-409: al perder dice que se perdio y cuanto se llevaba, sin resaltar ningun tiempo', () => {
    const html = lost();
    expect(html).toContain(say('Perdiste esta vez', 'You lost this one'));
    expect(html).toContain(say('Completaste el 67.61% del tablero', 'Game 67.61% complete'));
    expect(html).not.toContain(translate(lang, 'sweeper.wellDone'));
    expect(html.match(/<li/g)).toHaveLength(2);
    expect(html).not.toContain('aria-current');
    expect(buttons(html)).toHaveLength(3);
  });

  it('AC-409: sin tiempos en el nivel no queda ni la lista vacia', () => {
    const html = lost([]);
    expect(html).toContain(say('Perdiste esta vez', 'You lost this one'));
    expect(html).not.toContain('<ol');
  });

  it('AC-411: el desplegable ofrece los tres niveles y marca el actual, al ganar y al perder', () => {
    for (const html of [draw({ outcome: 'lost', pct: 0, best: [] }, 'intermediate'), render(false)]) {
      expect(html).toContain(say('Partida nueva en otro nivel', 'New game at another level'));
      expect(html.match(/role="menuitemradio"/g)).toHaveLength(3);
      expect(html.match(/aria-checked="true"/g)).toHaveLength(1);
      for (const count of [10, 40, 99]) {
        expect(html).toContain(translate(lang, 'sweeper.mines', { count }));
      }
    }
    const items = draw({ outcome: 'lost', pct: 0, best: [] }, 'intermediate').split('role="menuitemradio"');
    expect(items[2]).toContain('aria-checked="true"');
    expect(items[2]).toContain(translate(lang, 'sweeper.mines', { count: 40 }));
  });

  it('AC-101/AC-1301: los desplegables del juego y del tema siguen con su icono y sus nombres', () => {
    for (const [component, count] of [[GameSwitch, 3], [ThemeSwitch, 2]] as const) {
      const html = renderToStaticMarkup(createElement(component));
      expect(html.match(/role="menuitemradio"/g)).toHaveLength(count);
      expect(html.split('role="menu"')[0]).toMatch(/<(img|svg)/);
      expect(html).toContain('<strong>');
    }
  });

  it('AC-413: espera 700 ms antes de salir, tambien con menos movimiento', () => {
    const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
    const rules = [...css.matchAll(/\.sweeper-play > \.game-over \{([^}]*)\}/g)].map((m) => m[1]);
    expect(rules).toHaveLength(2);
    expect(rules[0]).toContain('result-wait 0.7s, fade-in 0.25s ease-out 0.7s backwards');
    expect(rules[1]).toMatch(/animation: result-wait 0\.7s;/);
    expect(css).toMatch(/@keyframes result-wait \{\s*from,\s*to \{\s*visibility: hidden;/);
  });
});
