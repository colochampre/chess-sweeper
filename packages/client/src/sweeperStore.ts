import { create } from 'zustand';
import {
  createSweeper,
  isSweeperOver,
  playSweeper,
  sweeperSize,
  type SweeperLevel,
  type SweeperOp,
  type SweeperSize,
  type SweeperState,
} from '@cm/engine';
import { playExplosion, playOutcome, playReveal } from './sfx.js';

/**
 * El buscaminas individual (006 FR-4). Store aparte del de la partida: no comparte nada con el
 * ajedrez ni con el servidor. La carrera si vive en el otro, porque va por su mismo socket.
 */
interface SweeperGame {
  /** El nivel elegido en el menu. Lo usan tanto el individual como la carrera. */
  level: SweeperLevel;
  board: SweeperState;
  startedAt: number | null;
  endedAt: number | null;
  setLevel: (level: SweeperLevel) => void;
  restart: () => void;
  play: (op: SweeperOp, cell: number) => void;
}

export const DEFAULT_LEVEL: SweeperLevel = 'beginner';

/**
 * El tablero de 99 minas tumbado no entra en un telefono: de pie si, y son las mismas casillas
 * (AC-404 de 006). Es la forma que ya usa la carrera, por el mismo motivo.
 */
export const soloSize = (level: SweeperLevel): SweeperSize =>
  sweeperSize(
    level,
    typeof matchMedia === 'function' && matchMedia('(max-width: 760px)').matches ? 'race' : 'solo',
  );

const fresh = (level: SweeperLevel) => ({
  level,
  board: createSweeper(soloSize(level)),
  startedAt: null,
  endedAt: null,
});

export const useSweeper = create<SweeperGame>((set, get) => ({
  ...fresh(DEFAULT_LEVEL),
  setLevel: (level) => set(fresh(level)),
  restart: () => set(fresh(get().level)),
  play: (op, cell) => {
    const before = get();
    const board = playSweeper(before.board, op, cell);
    if (board === before.board) return;
    const now = Date.now();
    set({
      board,
      // AC-402: arranca al destapar, no al poner una bandera.
      startedAt: before.startedAt ?? (board.status === 'ready' ? null : now),
      endedAt: isSweeperOver(board) ? now : null,
    });
    if (board.status === 'lost') playExplosion();
    else if (board.status === 'won') playOutcome('win');
    else if (op !== 'flag') playReveal(opened(board) - opened(before.board));
  },
}));

const opened = (board: SweeperState): number => board.revealed.filter(Boolean).length;

/** Segundos de partida, como los cuenta el buscaminas: el primero ya es el 1. */
export function elapsedSeconds(
  startedAt: number | null,
  endedAt: number | null,
  now: number,
): number {
  if (startedAt === null) return 0;
  return Math.floor(Math.max(0, (endedAt ?? now) - startedAt) / 1000) + 1;
}
