/** 006 FR-3: el buscaminas. */
import { describe, expect, it } from 'vitest';
import {
  chordCell,
  createSweeper,
  flagCell,
  isSweeperOver,
  openCell,
  sweeperSize,
  sweeperView,
  type SweeperState,
} from '@cm/engine';

/** Tablero dibujado a mano: `*` es mina. */
function board(rows: string[]): SweeperState {
  const files = rows[0].length;
  const mines = [...rows.join('')].map((c) => c === '*');
  const base = createSweeper({ files, ranks: rows.length, mineCount: mines.filter(Boolean).length }, 1);
  const adjacency = mines.map((_, i) => {
    let n = 0;
    for (let j = 0; j < mines.length; j++) {
      const near =
        Math.abs((i % files) - (j % files)) <= 1 &&
        Math.abs(Math.floor(i / files) - Math.floor(j / files)) <= 1;
      if (i !== j && near && mines[j]) n++;
    }
    return n;
  });
  return { ...base, mines, adjacency, status: 'playing' };
}

describe('006 FR-3 buscaminas', () => {
  it('AC-301: los tres tableros', () => {
    expect(sweeperSize('beginner', 'solo')).toEqual({ files: 9, ranks: 9, mineCount: 10 });
    expect(sweeperSize('intermediate', 'solo')).toEqual({ files: 16, ranks: 16, mineCount: 40 });
    expect(sweeperSize('expert', 'solo')).toEqual({ files: 30, ranks: 16, mineCount: 99 });
  });

  it('AC-507: en carrera el de 99 minas va de pie', () => {
    expect(sweeperSize('expert', 'race')).toEqual({ files: 16, ranks: 30, mineCount: 99 });
    expect(sweeperSize('beginner', 'race')).toEqual(sweeperSize('beginner', 'solo'));
  });

  it('AC-302: la primera casilla y sus vecinas estan libres, en cualquier sitio', () => {
    const size = sweeperSize('expert', 'solo');
    for (let seed = 0; seed < 60; seed++) {
      const cell = (seed * 37) % (size.files * size.ranks);
      const next = openCell(createSweeper(size, seed), cell);
      expect(next.status).toBe('playing');
      expect(next.mines?.filter(Boolean)).toHaveLength(99);
      expect(next.adjacency[cell]).toBe(0);
    }
  });

  it('AC-302: sin sitio para las vecinas, al menos la casilla pulsada esta libre', () => {
    const next = openCell(createSweeper({ files: 3, ranks: 3, mineCount: 8 }, 5), 4);
    expect(next.status).toBe('won');
  });

  it('AC-303: la cascada respeta las banderas', () => {
    let s = board(['....', '....', '...*']);
    s = flagCell(s, 1);
    s = openCell(s, 0);
    expect(s.revealed[1]).toBe(false);
    expect(s.revealed[8]).toBe(true);
    expect(openCell(s, 1)).toBe(s);
  });

  it('AC-304: pulsar un numero con sus banderas destapa las vecinas', () => {
    let s = board(['*..', '...', '...', '..*']);
    s = openCell(s, 4);
    expect(chordCell(s, 4)).toBe(s); // sin banderas no hace nada
    s = chordCell(flagCell(s, 0), 4);
    expect(s.revealed[1] && s.revealed[3] && s.revealed[5]).toBe(true);
    expect(s.status).not.toBe('lost');
  });

  it('AC-304: con la bandera equivocada, explota', () => {
    let s = openCell(board(['*..', '...', '...']), 4);
    s = chordCell(flagCell(s, 1), 4);
    expect(s.status).toBe('lost');
    expect(s.exploded).toBe(0);
  });

  it('AC-305: se gana al destapar todo lo que no es mina', () => {
    const s = openCell(board(['*..', '...', '...']), 8);
    expect(s.status).toBe('won');
    expect(sweeperView(s).cells[0]).toBe('F');
    expect(sweeperView(s).minesLeft).toBe(0);
  });

  it('AC-305: al perder se ven las minas, la que exploto y las banderas equivocadas', () => {
    let s = board(['*.*', '...', '..*']);
    s = openCell(flagCell(flagCell(s, 1), 8), 0);
    expect(s.status).toBe('lost');
    expect(sweeperView(s).cells).toBe('Xx*#####F');
  });

  it('AC-306: terminada la partida nada cambia', () => {
    const s = openCell(board(['*.', '..']), 0);
    expect(isSweeperOver(s)).toBe(true);
    expect(openCell(s, 1)).toBe(s);
    expect(flagCell(s, 1)).toBe(s);
    expect(chordCell(s, 1)).toBe(s);
  });

  it('AC-306: una casilla que no existe no cambia nada', () => {
    const s = createSweeper(sweeperSize('beginner', 'solo'), 1);
    for (const cell of [-1, 81, 1.5, Number.NaN, '3' as never, undefined as never]) {
      expect(openCell(s, cell)).toBe(s);
      expect(flagCell(s, cell)).toBe(s);
      expect(chordCell(s, cell)).toBe(s);
    }
  });

  it('AC-307: en juego, la vista no delata las minas', () => {
    const s = openCell(board(['*..', '...', '..*']), 1);
    const view = sweeperView(s);
    expect(view.cells).toBe('#1#######');
    expect(Object.keys(view).sort()).toEqual(
      ['cells', 'files', 'mineCount', 'minesLeft', 'ranks', 'status'].sort(),
    );
  });

  it('AC-402: el contador baja con cada bandera y puede ser negativo', () => {
    let s = board(['*..', '...', '...']);
    s = flagCell(flagCell(s, 4), 5);
    expect(sweeperView(s).minesLeft).toBe(-1);
    expect(sweeperView(flagCell(s, 4)).minesLeft).toBe(0);
  });
});
