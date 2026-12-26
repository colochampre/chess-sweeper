/**
 * El buscaminas a secas, sin ajedrez. Ver specs/006-modos-de-juego/spec.md (FR-3).
 *
 * Funciones puras sobre un objeto plano: lo usan el modo individual, en el navegador, y la
 * carrera, en el servidor. Una accion que no cambia nada devuelve EL MISMO estado, y asi quien
 * llama sabe si hay algo que difundir sin comparar tableros.
 */
import { neighbours } from './board.js';
import { computeAdjacency } from './minefield.js';
import { createRng, randomSeed, secureRng } from './rng.js';

export type SweeperLevel = 'beginner' | 'intermediate' | 'expert';

export interface SweeperSize {
  files: number;
  ranks: number;
  mineCount: number;
}

/** De menos a mas minas: es el orden en que se ofrecen. */
export const SWEEPER_LEVELS: readonly SweeperLevel[] = ['beginner', 'intermediate', 'expert'];

const SIZES: Record<SweeperLevel, SweeperSize> = {
  beginner: { files: 9, ranks: 9, mineCount: 10 },
  intermediate: { files: 16, ranks: 16, mineCount: 40 },
  expert: { files: 30, ranks: 16, mineCount: 99 },
};

export const isSweeperLevel = (value: unknown): value is SweeperLevel =>
  (SWEEPER_LEVELS as readonly unknown[]).includes(value);

/** En carrera la pantalla se parte en dos, asi que el tablero apaisado se pone de pie (AC-507). */
export function sweeperSize(level: SweeperLevel, layout: 'solo' | 'race'): SweeperSize {
  const { files, ranks, mineCount } = SIZES[level];
  return layout === 'race' && files > ranks
    ? { files: ranks, ranks: files, mineCount }
    : { files, ranks, mineCount };
}

/** `ready`: todavia no se ha destapado nada, y por eso todavia no hay minas. */
export type SweeperStatus = 'ready' | 'playing' | 'won' | 'lost';

export interface SweeperState extends SweeperSize {
  /** `null`: las minas salen de `secureRng` y el tablero no se puede repetir. */
  seed: number | null;
  /** VERDAD OCULTA, o `null` hasta la primera casilla: se reparten al destaparla (AC-302). */
  mines: boolean[] | null;
  adjacency: number[];
  revealed: boolean[];
  flags: boolean[];
  status: SweeperStatus;
  /** La mina que se piso, para distinguirla de las demas al ensenarlas. */
  exploded: number | null;
}

/** Lo que se dibuja, y lo unico del tablero que ven los dos jugadores. */
export interface SweeperView extends SweeperSize {
  /** Minas menos banderas. Puede ser negativo (AC-402). */
  minesLeft: number;
  status: SweeperStatus;
  /**
   * Un caracter por casilla, por filas: `#` tapada, `F` bandera, `0`-`8` destapada, y al
   * perder `*` mina, `X` la que exploto y `x` bandera equivocada. Una cadena y no un array
   * porque en carrera viajan dos tableros enteros en cada pulsacion.
   */
  cells: string;
}

export function createSweeper(
  size: SweeperSize,
  seed: number | null = randomSeed(),
): SweeperState {
  const n = size.files * size.ranks;
  return {
    files: size.files,
    ranks: size.ranks,
    mineCount: size.mineCount,
    seed,
    mines: null,
    adjacency: new Array<number>(n).fill(0),
    revealed: new Array<boolean>(n).fill(false),
    flags: new Array<boolean>(n).fill(false),
    status: 'ready',
    exploded: null,
  };
}

export const isSweeperOver = (s: { status: SweeperStatus }): boolean =>
  s.status === 'won' || s.status === 'lost';

/** La casilla puede venir de la red: tiene que existir antes de usarla como indice. */
const isPlayable = (s: SweeperState, cell: number): boolean =>
  !isSweeperOver(s) && Number.isInteger(cell) && cell >= 0 && cell < s.revealed.length;

/** AC-302: la primera casilla queda libre, y sus vecinas tambien si caben las minas fuera. */
function layMines(s: SweeperState, first: number): boolean[] {
  const n = s.revealed.length;
  const clearing = new Set([first, ...neighbours(first, s)]);
  const safe = n - clearing.size >= s.mineCount ? clearing : new Set([first]);
  const pool: number[] = [];
  for (let i = 0; i < n; i++) if (!safe.has(i)) pool.push(i);

  const rng = s.seed === null ? secureRng() : createRng(s.seed);
  const mines = new Array<boolean>(n).fill(false);
  for (let i = 0; i < s.mineCount && i < pool.length; i++) {
    const j = i + rng.int(pool.length - i);
    [pool[i], pool[j]] = [pool[j], pool[i]];
    mines[pool[i]] = true;
  }
  return mines;
}

/** Destapa `cells` sobre una copia, con su cascada, y resuelve si se gana o se pierde. */
function reveal(s: SweeperState, cells: number[], mines: boolean[]): SweeperState {
  const hit = cells.find((cell) => mines[cell]);
  if (hit !== undefined) return { ...s, mines, status: 'lost', exploded: hit };

  const revealed = s.revealed.slice();
  const stack = cells.slice();
  while (stack.length > 0) {
    const cell = stack.pop() as number;
    if (revealed[cell] || s.flags[cell]) continue; // AC-303: con bandera no se destapa
    revealed[cell] = true;
    if (s.adjacency[cell] === 0) stack.push(...neighbours(cell, s));
  }

  const won = revealed.every((seen, cell) => seen || mines[cell]);
  return {
    ...s,
    mines,
    revealed,
    status: won ? 'won' : 'playing',
    flags: won ? mines.slice() : s.flags, // AC-305
  };
}

export function openCell(s: SweeperState, cell: number): SweeperState {
  if (!isPlayable(s, cell) || s.revealed[cell] || s.flags[cell]) return s;
  if (s.mines !== null) return reveal(s, [cell], s.mines);
  const mines = layMines(s, cell);
  return reveal({ ...s, adjacency: computeAdjacency(mines, s) }, [cell], mines);
}

/** AC-304: sobre un numero que ya tiene todas sus banderas, destapa las demas vecinas. */
export function chordCell(s: SweeperState, cell: number): SweeperState {
  if (!isPlayable(s, cell) || s.mines === null || !s.revealed[cell]) return s;
  const around = neighbours(cell, s);
  if (s.adjacency[cell] === 0) return s;
  if (around.filter((nb) => s.flags[nb]).length !== s.adjacency[cell]) return s;
  const hidden = around.filter((nb) => !s.revealed[nb] && !s.flags[nb]);
  return hidden.length === 0 ? s : reveal(s, hidden, s.mines);
}

export function flagCell(s: SweeperState, cell: number): SweeperState {
  if (!isPlayable(s, cell) || s.revealed[cell]) return s;
  const flags = s.flags.slice();
  flags[cell] = !flags[cell];
  return { ...s, flags };
}

export type SweeperOp = 'open' | 'flag' | 'chord';

const OPS: Record<SweeperOp, (s: SweeperState, cell: number) => SweeperState> = {
  open: openCell,
  flag: flagCell,
  chord: chordCell,
};

/** Una accion por su nombre. Una desconocida no hace nada: puede venir de la red. */
export const playSweeper = (s: SweeperState, op: SweeperOp, cell: number): SweeperState =>
  Object.hasOwn(OPS, op) ? OPS[op](s, cell) : s;

/** AC-307: unica proyeccion del tablero. Solo ensena minas cuando ya se perdio. */
export function sweeperView(s: SweeperState): SweeperView {
  const lost = s.status === 'lost';
  let cells = '';
  let flagged = 0;
  for (let i = 0; i < s.revealed.length; i++) {
    const flag = s.flags[i];
    if (flag) flagged++;
    if (s.revealed[i]) cells += s.adjacency[i];
    else if (lost && i === s.exploded) cells += 'X';
    else if (flag) cells += lost && !s.mines?.[i] ? 'x' : 'F';
    else cells += lost && s.mines?.[i] ? '*' : '#';
  }
  return {
    files: s.files,
    ranks: s.ranks,
    mineCount: s.mineCount,
    minesLeft: s.mineCount - flagged,
    status: s.status,
    cells,
  };
}
