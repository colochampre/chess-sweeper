/** 006 FR-4: los mejores tiempos del buscaminas individual, sin navegador. */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SweeperResult } from '../src/components/SweeperResult.js';
import { translate } from '../src/i18n.js';
import { useLang } from '../src/lang.js';
import {
  addTime,
  formatScore,
  loadRecords,
  resolveRecords,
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
    expect(game().result).toEqual({ ms: 10800, best: [record], place: 0, isRecord: false });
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

  it('AC-408/AC-409: perder no guarda nada ni muestra el cartel', () => {
    game().play('open', 0);
    game().play('open', game().board.mines!.indexOf(true));
    expect(game().board.status).toBe('lost');
    expect(game().result).toBeNull();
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
  const render = (isRecord: boolean) =>
    renderToStaticMarkup(
      createElement(SweeperResult, {
        result: {
          ms: 10800,
          best: [
            { ms: 9000, at: T0 },
            { ms: 10800, at: T0 },
          ],
          place: 1,
          isRecord,
        },
        onClose: () => {},
        onNewGame: () => {},
      }),
    );

  it('AC-409/AC-411: titulo, tiempo, mejores tiempos con su fecha y dos botones', () => {
    const html = render(false);
    expect(html).toContain('role="dialog"');
    expect(html).toContain(translate(lang, 'sweeper.wellDone'));
    expect(html).toContain(translate(lang, 'sweeper.score', { secs: '10.80' }));
    expect(html).toContain('9.00');
    expect(html).toContain(new Intl.DateTimeFormat(lang, { dateStyle: 'short' }).format(T0));
    expect(html.match(/<li/g)).toHaveLength(2);
    expect(html.match(/<button/g)).toHaveLength(2);
    expect(html).not.toContain('autofocus');
    // La fila recien hecha, y solo ella.
    expect(html.match(/aria-current/g)).toHaveLength(1);
    expect(html.indexOf('aria-current')).toBeGreaterThan(html.indexOf('9.00'));
  });

  it('AC-410: el titulo cambia cuando es record', () => {
    expect(render(true)).toContain(translate(lang, 'sweeper.newRecord'));
    expect(render(true)).not.toContain(translate(lang, 'sweeper.wellDone'));
  });
});
