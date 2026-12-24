import { neighbours, type SweeperOp, type SweeperView } from '@cm/engine';

/**
 * Los controles del buscaminas (006 FR-7), como los del de Windows 7 y sin React: que hace cada
 * boton, y que casillas se ven hundidas mientras tanto. Lo unico distinto es que en un numero basta
 * un clic. El dedo no pasa por aqui: no tiene segundo boton que distinguir.
 */

/**
 * Cuanto hay que mantener el dedo para que cuente como bandera, aqui y en el Ajedrez Minado. Un toque
 * normal dura unos 100.
 */
export const HOLD_MS = 220;

type Board = Pick<SweeperView, 'files' | 'ranks' | 'cells'>;
export type Button = 'left' | 'right';

export interface Pointer {
  left: boolean;
  right: boolean;
  /** Los dos botones a la vez: al soltar se destapa alrededor. */
  around: boolean;
  /** Ya se destapo alrededor y queda un boton por soltar: ese no hace nada. */
  spent: boolean;
  /** La casilla bajo el raton mientras hay algo pulsado. */
  cell: number | null;
}

export const IDLE: Pointer = {
  left: false,
  right: false,
  around: false,
  spent: false,
  cell: null,
};

export type MouseInput =
  | { type: 'down'; button: Button; cell: number }
  | { type: 'move'; cell: number | null }
  | { type: 'up'; button: Button };

export type Step = { state: Pointer } & (
  | { op: SweeperOp; cell: number }
  | { op: null; cell: number | null }
);

const isNumber = (board: Board, cell: number): boolean => /[1-8]/.test(board.cells[cell] ?? '');
const isCovered = (board: Board, cell: number): boolean => board.cells[cell] === '#';

export function mouse(state: Pointer, input: MouseInput, board: Board): Step {
  if (input.type === 'move') {
    return { state: { ...state, cell: input.cell }, op: null, cell: input.cell };
  }

  if (input.type === 'down') {
    const { button, cell } = input;
    const next: Pointer = { ...state, [button]: true, cell };
    next.around = next.left && next.right;
    const markable = isCovered(board, cell) || board.cells[cell] === 'F';
    return button === 'right' && !next.around && markable
      ? { state: next, op: 'flag', cell }
      : { state: next, op: null, cell };
  }

  const { button } = input;
  const { cell } = state;
  const next: Pointer = { ...state, [button]: false, around: false };
  const held = next.left || next.right;
  next.spent = held && (state.around || state.spent);
  if (!held) next.cell = null;
  if (cell === null || state.spent || !state[button]) return { state: next, op: null, cell };
  if ((state.around || button === 'left') && isNumber(board, cell)) {
    return { state: next, op: 'chord', cell };
  }
  if (!state.around && button === 'left' && isCovered(board, cell)) {
    return { state: next, op: 'open', cell };
  }
  return { state: next, op: null, cell };
}

/** Las casillas que se ven hundidas: la pulsada, o las tapadas de alrededor. */
export function litCells(state: Pointer, board: Board): Set<number> {
  const { cell } = state;
  if (cell === null || state.spent) return new Set();
  const around = state.around || (state.left && isNumber(board, cell));
  const cells = around ? [cell, ...neighbours(cell, board)] : state.left ? [cell] : [];
  return new Set(cells.filter((c) => isCovered(board, c)));
}

const STEPS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/**
 * A que casilla lleva una flecha, o `null` si la tecla no es una flecha. Con el tablero de pie
 * (`turned`) las filas se ven como columnas, y la flecha sigue a lo que se ve.
 */
export function moveCursor(
  from: number | null,
  key: string,
  board: Board,
  turned = false,
): number | null {
  if (!Object.hasOwn(STEPS, key)) return null;
  const { files, ranks } = board;
  if (from === null || from >= files * ranks) {
    return Math.floor(ranks / 2) * files + Math.floor(files / 2);
  }
  const [across, down] = STEPS[key];
  const [dx, dy] = turned ? [down, across] : [across, down];
  const x = Math.min(files - 1, Math.max(0, (from % files) + dx));
  const y = Math.min(ranks - 1, Math.max(0, Math.floor(from / files) + dy));
  return y * files + x;
}

/** Enter o la barra espaciadora: hacen lo mismo, solas o con Shift. */
export const isPressKey = (key: string): boolean => key === 'Enter' || key === ' ';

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
  ...mouse(state, { type: 'up', button: 'left' }, board),
  state: IDLE,
});
