import { SWEEPER_LEVELS, type SweeperLevel } from '@cm/engine';

/**
 * Los mejores tiempos del buscaminas (006 FR-4), del individual y de las carreras ganadas. Viven solo
 * en este navegador: no hay servidor ni cuenta. Todo menos leer y guardar es puro, para probarlo sin
 * navegador.
 */
export interface SweeperRecord {
  /** Lo que duro la partida, en ms y sin mas detalle que las centesimas. */
  ms: number;
  /** Cuando se gano, en ms desde la epoca. */
  at: number;
}

export type SweeperRecords = Partial<Record<SweeperLevel, SweeperRecord[]>>;

export const BEST_COUNT = 3;

const STORAGE_KEY = 'cm-sweeper-times';
/** El ultimo instante que admite `Date`: mas alla, formatear la fecha lanza. */
const MAX_DATE = 8.64e15;

const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0;

const isRecordShape = (value: unknown): value is SweeperRecord => {
  if (typeof value !== 'object' || value === null) return false;
  const { ms, at } = value as Partial<SweeperRecord>;
  return isCount(ms) && isCount(at) && at <= MAX_DATE;
};

/** Lo guardado pudo escribirlo otra version, o nadie: solo pasa lo que tiene la forma esperada. */
export function resolveRecords(saved: unknown): SweeperRecords {
  const out: SweeperRecords = {};
  if (typeof saved !== 'object' || saved === null) return out;
  for (const level of SWEEPER_LEVELS) {
    const list: unknown = (saved as Record<string, unknown>)[level];
    if (!Array.isArray(list)) continue;
    const valid = list.filter(isRecordShape).sort((a, b) => a.ms - b.ms);
    if (valid.length > 0) out[level] = valid.slice(0, BEST_COUNT);
  }
  return out;
}

export function loadRecords(): SweeperRecords {
  try {
    return resolveRecords(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null'));
  } catch {
    return {};
  }
}

export function saveRecords(records: SweeperRecords): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch {
    /* modo privado: los tiempos no sobreviven a la recarga */
  }
}

export interface AddedTime {
  best: SweeperRecord[];
  /** El puesto en el que entro, de 0 a 2, o `null` si no entro. */
  place: number | null;
  /** Mejora alguno de los que ya habia. Llenar un hueco libre no basta (AC-410). */
  isRecord: boolean;
}

export function addTime(list: readonly SweeperRecord[], entry: SweeperRecord): AddedTime {
  // Detras de los iguales: quien lo hizo antes conserva el puesto.
  const after = list.findIndex((r) => r.ms > entry.ms);
  const index = after === -1 ? list.length : after;
  const best = [...list.slice(0, index), entry, ...list.slice(index)].slice(0, BEST_COUNT);
  return {
    best,
    place: index < BEST_COUNT ? index : null,
    isRecord: list.some((r) => entry.ms < r.ms),
  };
}

/** La partida se mide en centesimas, que es lo que se ve: lo que se lee igual es un empate. */
export const toHundredths = (ms: number): number => Math.floor(ms / 10) * 10;

export const formatScore = (ms: number): string => (toHundredths(ms) / 1000).toFixed(2);

/** Casillas sin mina destapadas, tal como se ve el tablero: solo ellas ensenan un numero. */
export const openedSafe = ({ cells }: { cells: string }): number => cells.replace(/\D/g, '').length;

/**
 * Cuanto se llevaba destapado, en tanto por ciento de las casillas sin mina (AC-412 de 006). Las
 * minas no cuentan ni destapadas.
 */
export const safePercent = (board: { cells: string; mineCount: number }): number =>
  (100 * openedSafe(board)) / (board.cells.length - board.mineCount);

/** Un tiempo ganador y como quedo la tabla. */
export interface RecordedTime extends AddedTime {
  ms: number;
}

/**
 * Apunta un tiempo ganador, del individual o de la carrera. Lee en el momento: otra pestana pudo
 * guardar tiempos mientras tanto.
 */
export function recordTime(level: SweeperLevel, elapsed: number, at: number): RecordedTime {
  const ms = toHundredths(elapsed);
  const records = loadRecords();
  const added = addTime(records[level] ?? [], { ms, at });
  if (added.place !== null) saveRecords({ ...records, [level]: added.best });
  return { ms, ...added };
}
