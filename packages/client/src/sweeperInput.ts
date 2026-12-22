import { neighbours, type SweeperOp, type SweeperView } from '@cm/engine';

/**
 * Los controles del buscaminas (006 FR-7), como los del de Windows 7 y sin React: que hace cada
 * boton, y que casillas se ven hundidas mientras tanto. El dedo no pasa por aqui: con un solo
 * dedo no hay ni segundo boton ni doble clic que distinguir.
 */

/** Cuanto hay que mantener el dedo para que cuente como bandera. Un toque normal dura unos 100. */
export const HOLD_MS = 220;
/** Lo que pueden separarse dos clics para ser uno doble. Es lo que trae Windows. */
export const DOUBLE_MS = 500;

type Board = Pick<SweeperView, 'files' | 'ranks' | 'cells'>;
export type Button = 'left' | 'right';

export interface Pointer {
  left: boolean;
  right: boolean;
  /** Los dos botones, o el segundo clic de uno doble: al soltar se destapa alrededor. */
  around: boolean;
  /** Ya se destapo alrededor y queda un boton por soltar: ese no hace nada. */
  spent: boolean;
  /** La casilla bajo el raton mientras hay algo pulsado. */
  cell: number | null;
  /** El ultimo clic suelto sobre un numero, por si el siguiente lo convierte en doble. */
  last: { cell: number; at: number } | null;
}

export const IDLE: Pointer = {
  left: false,
  right: false,
  around: false,
  spent: false,
  cell: null,
  last: null,
};

export type MouseInput =
  | { type: 'down'; button: Button; cell: number; at: number }
  | { type: 'move'; cell: number | null }
  | { type: 'up'; button: Button; at: number };

export type Step = { state: Pointer } & (
  | { op: SweeperOp; cell: number }
  | { op: null; cell: number | null }
);

const isNumber = (board: Board, cell: number): boolean => /[1-8]/.test(board.cells[cell] ?? '');
const isCovered = (board: Board, cell: number): boolean => board.cells[cell] === '#';

const isDouble = (last: Pointer['last'], cell: number, at: number): boolean =>
  last !== null && last.cell === cell && at - last.at <= DOUBLE_MS;

export function mouse(state: Pointer, input: MouseInput, board: Board): Step {
  if (input.type === 'move') {
    return { state: { ...state, cell: input.cell }, op: null, cell: input.cell };
  }

  if (input.type === 'down') {
    const { button, cell, at } = input;
    const next: Pointer = { ...state, [button]: true, cell };
    if (next.left && next.right) {
      return { state: { ...next, around: true, last: null }, op: null, cell };
    }
    if (button === 'left') {
      const around = isNumber(board, cell) && isDouble(state.last, cell, at);
      return { state: { ...next, around, last: null }, op: null, cell };
    }
    const markable = isCovered(board, cell) || board.cells[cell] === 'F';
    return markable ? { state: next, op: 'flag', cell } : { state: next, op: null, cell };
  }

  const { button, at } = input;
  const { cell } = state;
  const next: Pointer = { ...state, [button]: false, around: false };
  const held = next.left || next.right;
  next.spent = held && (state.around || state.spent);
  if (!held) next.cell = null;
  if (cell === null || state.spent || !state[button]) return { state: next, op: null, cell };
  if (state.around) {
    return isNumber(board, cell) ? { state: next, op: 'chord', cell } : { state: next, op: null, cell };
  }
  if (button === 'left') {
    if (isCovered(board, cell)) return { state: next, op: 'open', cell };
    if (isNumber(board, cell)) next.last = { cell, at };
  }
  return { state: next, op: null, cell };
}

/** Las casillas que se ven hundidas: la pulsada, o las tapadas de alrededor. */
export function litCells(state: Pointer, board: Board): Set<number> {
  const { cell } = state;
  if (cell === null || state.spent) return new Set();
  const cells = state.around ? [cell, ...neighbours(cell, board)] : state.left ? [cell] : [];
  return new Set(cells.filter((c) => isCovered(board, c)));
}

const STEPS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/** A que casilla lleva una flecha, o `null` si la tecla no es una flecha. */
export function moveCursor(from: number | null, key: string, board: Board): number | null {
  if (!Object.hasOwn(STEPS, key)) return null;
  const { files, ranks } = board;
  if (from === null || from >= files * ranks) {
    return Math.floor(ranks / 2) * files + Math.floor(files / 2);
  }
  const [dx, dy] = STEPS[key];
  const x = Math.min(files - 1, Math.max(0, (from % files) + dx));
  const y = Math.min(ranks - 1, Math.max(0, Math.floor(from / files) + dy));
  return y * files + x;
}

/**
 * Enter destapa y Shift+Enter marca. En un numero, Shift+Enter son los dos botones a la vez: se
 * queda pulsado, con lo de alrededor iluminado, hasta `releaseKey`.
 */
export function pressKey(cell: number, shift: boolean, board: Board): Step {
  if (shift && isNumber(board, cell)) {
    return { state: { ...IDLE, left: true, right: true, around: true, cell }, op: null, cell };
  }
  if (shift && (isCovered(board, cell) || board.cells[cell] === 'F')) {
    return { state: IDLE, op: 'flag', cell };
  }
  if (!shift && isCovered(board, cell)) return { state: IDLE, op: 'open', cell };
  return { state: IDLE, op: null, cell };
}

/** Al soltar Enter se sueltan los dos botones a la vez. */
export const releaseKey = (state: Pointer, board: Board): Step => ({
  ...mouse(state, { type: 'up', button: 'left', at: 0 }, board),
  state: IDLE,
});
