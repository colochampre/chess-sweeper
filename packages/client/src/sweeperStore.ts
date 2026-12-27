import { create } from 'zustand';
import {
  createSweeper,
  isSweeperOver,
  playSweeper,
  sweeperSize,
  type SweeperLevel,
  type SweeperOp,
  type SweeperState,
} from '@cm/engine';
import { playExplosion, playOutcome, playReveal } from './sfx.js';
import {
  addTime,
  loadRecords,
  safePercent,
  saveRecords,
  toHundredths,
  type AddedTime,
  type SweeperRecord,
} from './sweeperRecords.js';

/** La partida ganada y como quedo en la tabla. */
export interface SweeperWin extends AddedTime {
  outcome: 'won';
  ms: number;
}

/** La partida perdida: hasta donde se llego, y la tabla como estaba. */
export interface SweeperLoss {
  outcome: 'lost';
  pct: number;
  best: SweeperRecord[];
}

/** Lo que dice el cartel (AC-409 de 006). */
export type SweeperOutcome = SweeperWin | SweeperLoss;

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
  /** Solo con la partida terminada, y mientras el cartel este abierto. */
  result: SweeperOutcome | null;
  setLevel: (level: SweeperLevel) => void;
  restart: () => void;
  play: (op: SweeperOp, cell: number) => void;
  closeResult: () => void;
}

export const DEFAULT_LEVEL: SweeperLevel = 'beginner';

const fresh = (level: SweeperLevel) => ({
  level,
  board: createSweeper(sweeperSize(level, 'solo')),
  startedAt: null,
  endedAt: null,
  result: null,
});

export const useSweeper = create<SweeperGame>((set, get) => ({
  ...fresh(DEFAULT_LEVEL),
  setLevel: (level) => set(fresh(level)),
  restart: () => set(fresh(get().level)),
  closeResult: () => set({ result: null }),
  play: (op, cell) => {
    const before = get();
    const board = playSweeper(before.board, op, cell);
    if (board === before.board) return;
    const now = Date.now();
    // AC-402: arranca al destapar, no al poner una bandera.
    const startedAt = before.startedAt ?? (board.status === 'ready' ? null : now);
    set({
      board,
      startedAt,
      endedAt: isSweeperOver(board) ? now : null,
      result:
        board.status === 'won'
          ? recordWin(before.level, now - (startedAt ?? now), now)
          : board.status === 'lost'
            ? readLoss(before.level, board)
            : null,
    });
    if (board.status === 'lost') playExplosion();
    else if (board.status === 'won') playOutcome('win');
    else if (op !== 'flag') playReveal(opened(board) - opened(before.board));
  },
}));

/** Lee en el momento de ganar: otra pestana pudo guardar tiempos mientras tanto. */
function recordWin(level: SweeperLevel, elapsed: number, at: number): SweeperWin {
  const ms = toHundredths(elapsed);
  const records = loadRecords();
  const added = addTime(records[level] ?? [], { ms, at });
  if (added.place !== null) saveRecords({ ...records, [level]: added.best });
  return { outcome: 'won', ms, ...added };
}

/** Perder no escribe nada. */
function readLoss(level: SweeperLevel, board: SweeperState): SweeperLoss {
  return {
    outcome: 'lost',
    pct: safePercent(board.revealed, board.mines),
    best: loadRecords()[level] ?? [],
  };
}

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
