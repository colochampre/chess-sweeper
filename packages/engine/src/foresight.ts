/**
 * Que la carrera no espere a la red. Ver specs/006-modos-de-juego/spec.md (AC-520 a AC-522).
 *
 * El servidor adelanta los numeros de las casillas que el jugador ya puede deducir que son
 * seguras, y el cliente dibuja con ellos la jugada en el acto. No se regala nada: quien hiciera
 * trampas leyendo el cable aprenderia lo mismo que destapando esas casillas, sin riesgo ninguno.
 * Lo que hay que adivinar no se adelanta, y ahi es donde estan las minas.
 */
import { neighbours } from './board.js';
import {
  isSweeperOver,
  openCell,
  playSweeper,
  sweeperView,
  type SweeperOp,
  type SweeperSize,
  type SweeperState,
  type SweeperView,
} from './sweeper.js';

/**
 * Cuantas deducciones seguidas se adelantan. Con una, quien encadena clics mas deprisa que la ida
 * y vuelta al servidor los ve llegar tarde; con dos llega a diez por segundo a 145 ms.
 */
export const FORESIGHT_STEPS = 2;

/** "Entre estas casillas tapadas hay tantas minas". */
interface Clue {
  cells: number[];
  mines: number;
}

const isNumber = (c: string | undefined): boolean => c !== undefined && c >= '0' && c <= '8';

/**
 * Las casillas tapadas que no pueden tener mina, vistos los numeros de `cells`.
 *
 * Recibe el tablero tal como se ve y no el `SweeperState` a proposito: asi no puede usar las
 * minas ni por descuido. Aplica las reglas de un buen jugador —un numero solo, y dos cuando las
 * casillas de uno estan dentro de las del otro—. No las encuentra todas, pero no se equivoca.
 */
export function provablySafe(cells: string, size: SweeperSize): Set<number> {
  const safe = new Set<number>();
  const mined = new Set<number>();
  let clues: Clue[] = [];
  for (let i = 0; i < cells.length; i++) {
    if (!isNumber(cells[i])) continue;
    const covered = neighbours(i, size).filter((nb) => !isNumber(cells[nb]));
    clues.push({ cells: covered, mines: Number(cells[i]) });
  }

  let found = true;
  const learn = (known: Set<number>, news: number[]): void => {
    for (const cell of news) {
      if (known.has(cell)) continue;
      known.add(cell);
      found = true;
    }
  };
  /** Lo que `mines` minas dicen de `group`, si dicen algo. */
  const settle = ({ cells: group, mines }: Clue): void => {
    if (mines === 0) learn(safe, group);
    else if (mines === group.length) learn(mined, group);
  };

  while (found) {
    found = false;
    clues = clues
      .map((clue) => ({
        cells: clue.cells.filter((c) => !safe.has(c) && !mined.has(c)),
        mines: clue.mines - clue.cells.filter((c) => mined.has(c)).length,
      }))
      .filter((clue) => clue.cells.length > 0);
    clues.forEach(settle);
    if (found) continue;

    const touching = new Map<number, Clue[]>();
    for (const clue of clues) {
      for (const cell of clue.cells) touching.set(cell, [...(touching.get(cell) ?? []), clue]);
    }
    for (const inner of clues) {
      for (const outer of touching.get(inner.cells[0]) ?? []) {
        if (outer.cells.length <= inner.cells.length) continue;
        if (!inner.cells.every((c) => outer.cells.includes(c))) continue;
        settle({
          cells: outer.cells.filter((c) => !inner.cells.includes(c)),
          mines: outer.mines - inner.mines,
        });
      }
    }
  }

  // Con todas las minas localizadas, lo demas esta libre aunque no lo toque ningun numero.
  if (mined.size === size.mineCount) {
    for (let i = 0; i < cells.length; i++) if (!isNumber(cells[i]) && !mined.has(i)) safe.add(i);
  }
  return safe;
}

/**
 * El tablero como quedaria tras destapar lo que ya se puede deducir, con `#` en lo que no. Vacio
 * si no hay nada en juego. Sin contar las banderas: son lo que opina el jugador, no lo que se sabe.
 */
export function foresee(s: SweeperState): string {
  if (s.status !== 'playing') return '';
  let known: SweeperState = { ...s, flags: s.flags.map(() => false) };
  const seen = (): string =>
    known.revealed.map((open, i) => (open ? String(s.adjacency[i]) : '#')).join('');

  for (let step = 0; step < FORESIGHT_STEPS; step++) {
    const safe = provablySafe(seen(), s);
    if (safe.size === 0) break;
    for (const cell of safe) known = openCell(known, cell);
  }
  return seen();
}

/**
 * La jugada tal como la va a contestar el servidor, o la MISMA vista si eso no se puede saber.
 *
 * Juega con las reglas de verdad sobre un tablero en el que todo lo que no se conoce es una mina:
 * si la jugada tropieza con una, es que hay que esperar. Que se gana tampoco se adelanta.
 */
export function predictSweeper(
  view: SweeperView,
  ahead: string,
  op: SweeperOp,
  cell: number,
): SweeperView {
  if (isSweeperOver(view)) return view;
  const cells = [...view.cells];
  const numbers = cells.map((c, i) => (isNumber(c) ? c : isNumber(ahead[i]) ? ahead[i] : null));
  const guess: SweeperState = {
    files: view.files,
    ranks: view.ranks,
    mineCount: view.mineCount,
    seed: null,
    mines: numbers.map((n) => n === null),
    adjacency: numbers.map(Number),
    revealed: cells.map(isNumber),
    flags: cells.map((c) => c === 'F'),
    status: 'playing',
    exploded: null,
  };
  const next = playSweeper(guess, op, cell);
  if (next === guess || next.status === 'lost') return view;
  // Destapar todo lo conocido parece ganar, y ganar marca las minas: aqui serian inventadas.
  const flags = next.status === 'won' ? guess.flags : next.flags;
  return { ...sweeperView({ ...next, flags, status: 'playing' }), status: view.status };
}
