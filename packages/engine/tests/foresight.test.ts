/** 006 FR-5: los numeros que el servidor adelanta, y la jugada que se dibuja sin esperarle. */
import { describe, expect, it } from 'vitest';
import {
  FORESIGHT_STEPS,
  createRng,
  createSweeper,
  flagCell,
  foresee,
  neighbours,
  openCell,
  playSweeper,
  predictSweeper,
  provablySafe,
  sweeperView,
  type SweeperOp,
  type SweeperSize,
  type SweeperState,
} from '@cm/engine';

const SMALL: SweeperSize = { files: 5, ranks: 4, mineCount: 4 };
const BIG: SweeperSize = { files: 16, ranks: 30, mineCount: 99 };
const isNumber = (c: string | undefined): boolean => c !== undefined && c >= '0' && c <= '8';
/** Lo que se ve, sin banderas: una bandera es una opinion, no informacion. */
const seen = (s: SweeperState): string =>
  s.revealed.map((open, i) => (open ? String(s.adjacency[i]) : '#')).join('');

/** Todos los repartos de `mineCount` minas en un tablero pequeno. */
function layouts({ files, ranks, mineCount }: SweeperSize): number[][] {
  const out: number[][] = [];
  const pick = (from: number, chosen: number[]): void => {
    if (chosen.length === mineCount) return void out.push(chosen);
    for (let i = from; i < files * ranks; i++) pick(i + 1, [...chosen, i]);
  };
  pick(0, []);
  return out;
}

/** Partidas a medias: abre casillas libres al azar y se para en cada paso. */
function* positions(size: SweeperSize, games: number, seed = 1): Generator<SweeperState> {
  const rng = createRng(seed);
  for (let g = 0; g < games; g++) {
    let s = openCell(createSweeper(size, seed * 1000 + g), rng.int(size.files * size.ranks));
    while (s.status === 'playing') {
      yield s;
      const free = s.revealed.flatMap((open, i) => (!open && !s.mines![i] ? [i] : []));
      s = openCell(s, free[rng.int(free.length)]);
    }
  }
}

describe('006 FR-5 adelantar numeros', () => {
  it('AC-521: solo se da por segura una casilla libre en TODOS los repartos posibles', () => {
    const all = layouts(SMALL);
    let proven = 0;
    for (const s of positions(SMALL, 60)) {
      const cells = seen(s);
      const open = [...cells].flatMap((c, i) => (c === '#' ? [] : [i]));
      const possible = all.filter((mines) =>
        open.every(
          (i) =>
            !mines.includes(i) &&
            neighbours(i, SMALL).filter((nb) => mines.includes(nb)).length === Number(cells[i]),
        ),
      );
      expect(possible.length).toBeGreaterThan(0);
      for (const cell of provablySafe(cells, SMALL)) {
        proven++;
        expect(possible.some((mines) => mines.includes(cell)), `${cells} -> ${cell}`).toBe(false);
      }
    }
    // Si no dedujera nada, lo de arriba se cumpliria sin comprobar nada.
    expect(proven).toBeGreaterThan(50);
  });

  it('AC-521: se adelanta justo lo que se destaparia sin arriesgar, y ni un numero mas', () => {
    for (const s of positions(BIG, 4)) {
      let reached = s;
      for (let step = 0; step < FORESIGHT_STEPS && reached.status === 'playing'; step++) {
        for (const cell of provablySafe(seen(reached), BIG)) reached = openCell(reached, cell);
      }
      expect(reached.status).not.toBe('lost');
      expect(foresee(s)).toBe(seen(reached));
    }
  });

  it('AC-521: una mina se adelanta como cualquier otra casilla que no se sabe', () => {
    for (const s of positions(BIG, 4, 2)) {
      const ahead = foresee(s);
      expect(ahead).toMatch(/^[0-8#]+$/);
      s.mines!.forEach((mine, i) => mine && expect(ahead[i]).toBe('#'));
    }
  });

  it('AC-521: las banderas no cambian lo que se adelanta, ni acertadas ni equivocadas', () => {
    const rng = createRng(7);
    for (const s of positions(BIG, 2, 3)) {
      let flagged = s;
      for (let i = 0; i < 12; i++) flagged = flagCell(flagged, rng.int(480));
      expect(foresee(flagged)).toBe(foresee(s));
    }
  });

  it('AC-521: sin partida en juego no se adelanta nada', () => {
    const fresh = createSweeper(SMALL, 1);
    expect(foresee(fresh)).toBe('');
    const playing = openCell(fresh, 0);
    expect(foresee(openCell(playing, playing.mines!.indexOf(true)))).toBe('');
  });
});

describe('006 FR-5 dibujar sin esperar', () => {
  const OPS: SweeperOp[] = ['open', 'flag', 'chord'];

  it('AC-520: lo que se dibuja por adelantado es lo que dira el servidor, o nada', () => {
    const rng = createRng(11);
    const drawn = { open: 0, flag: 0, chord: 0 };
    for (const start of positions(BIG, 6, 4)) {
      let s = start;
      // Con las minas marcadas se puede destapar alrededor de los numeros.
      s.mines!.forEach((mine, i) => {
        if (mine && rng.int(3) > 0) s = flagCell(s, i);
      });
      const view = sweeperView(s);
      const ahead = foresee(s);
      for (let i = 0; i < 40; i++) {
        const op = OPS[rng.int(3)];
        const cell = rng.int(480);
        const predicted = predictSweeper(view, ahead, op, cell);
        if (predicted === view) continue;
        drawn[op]++;
        const truth = sweeperView(playSweeper(s, op, cell));
        // Ganar es lo unico que no se adelanta: lo decide el servidor (AC-522).
        if (truth.status === 'playing') expect(predicted).toEqual(truth);
        expect(predicted.status).toBe('playing');
      }
    }
    for (const op of OPS) expect(drawn[op], op).toBeGreaterThan(20);
  });

  it('AC-522: destapar todo lo que se sabe no es ganar, ni marca minas por su cuenta', () => {
    for (const s of positions(BIG, 2, 6)) {
      const ahead = foresee(s);
      let view = sweeperView(s);
      [...ahead].forEach((c, i) => {
        if (isNumber(c)) view = predictSweeper(view, ahead, 'open', i);
      });
      expect(view.cells).toBe(ahead);
      expect(view).toMatchObject({ status: 'playing', minesLeft: BIG.mineCount });
    }
    // Recorre dos partidas enteras de 99 minas: en un equipo lento roza los 5 s por defecto.
  }, 20_000);

  it('AC-520: una casilla que hay que adivinar espera al servidor', () => {
    const s = openCell(createSweeper(BIG, 5), 200);
    const ahead = foresee(s);
    const guess = ahead.indexOf('#');
    const view = sweeperView(s);
    expect(predictSweeper(view, ahead, 'open', guess)).toBe(view);
    expect(isNumber(ahead[guess])).toBe(false);
  });

  it('AC-520: las banderas se dibujan antes incluso de la primera casilla', () => {
    const view = sweeperView(createSweeper(SMALL, 1));
    const flagged = predictSweeper(view, '', 'flag', 3);
    expect(flagged).toMatchObject({ status: 'ready', minesLeft: 3 });
    expect(flagged.cells[3]).toBe('F');
    expect(predictSweeper(flagged, '', 'flag', 3)).toEqual(view);
  });

  it('AC-522: en un tablero terminado no se dibuja nada', () => {
    const playing = openCell(createSweeper(SMALL, 1), 0);
    const lost = sweeperView(openCell(playing, playing.mines!.indexOf(true)));
    for (const op of OPS) expect(predictSweeper(lost, '', op, 1)).toBe(lost);
  });
});
