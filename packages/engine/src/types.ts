/** Tipos compartidos por todo el motor. Ver specs/001-core-rules/spec.md */

export type Color = 'w' | 'b';
export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';

/** Indice de casilla: `rank * files + file`, con rank 0 = primera fila de las blancas. */
export type Square = number;

export interface Piece {
  /** Estable durante toda la partida; la UI lo usa para animar. */
  readonly id: string;
  readonly type: PieceType;
  readonly color: Color;
  readonly hasMoved: boolean;
}

/** Los dos juegos que comparten las reglas del ajedrez: con minas y sin ellas. */
export type ChessGame = 'mined' | 'chess';

export type Difficulty = 'easy' | 'normal' | 'hard';

/** Medidas de un tablero cualquiera: lo comparten el ajedrez y el buscaminas. */
export interface BoardSize {
  files: number;
  ranks: number;
}

/** Las reglas de una partida: publicas, viajan en la vista. */
export interface GameRules extends BoardSize {
  /** Filas centrales donde pueden aparecer minas (se recorta para no tocar las filas de inicio). */
  mineRows: number;
  mineCount: number;
  /** 1 => area de 3x3 centrada en la mina. */
  explosionRadius: number;
  chainExplosions: boolean;
  /** Si las casillas atravesadas se revelan al pasar por encima. */
  revealOnTransit: boolean;
  kingImmuneToMines: boolean;
}

export interface GameConfig extends GameRules {
  /** VERDAD OCULTA: con ella se rehace el campo de minas entero. No sale en `PlayerView`. */
  seed: number;
}

export interface Move {
  from: Square;
  to: Square;
  promotion?: PieceType;
}

export interface MoveRecord extends Move {
  pieceId: string;
  pieceType: PieceType;
  color: Color;
  captured?: PieceType;
  /** Casilla donde la pieza piso una mina y murio, si ocurrio. */
  detonatedAt?: Square;
  castle?: 'k' | 'q';
  enPassant?: boolean;
}

/** Por que termino la partida. Se usa en el mensaje final y en las metricas de balance. */
export type EndReason =
  | 'checkmate'
  | 'stalemate'
  | 'king-destroyed'
  | 'both-kings-destroyed'
  | 'insufficient-material'
  | 'fifty-move'
  | 'threefold'
  /** Un jugador se fue de la partida, o se ausento el tiempo suficiente. Solo en online. */
  | 'abandoned'
  /** Los dos jugadores acordaron tablas. Solo en online: hace falta con quien acordar. */
  | 'agreed-draw'
  /** A un jugador se le acabo el tiempo. Solo en online: el reloj lo lleva el servidor. */
  | 'timeout';

export type GameStatus =
  | 'playing'
  | 'checkmate'
  | 'stalemate'
  | 'king-destroyed'
  | 'draw'
  | 'abandoned'
  | 'timeout';

export interface CastlingRights {
  w: { k: boolean; q: boolean };
  b: { k: boolean; q: boolean };
}

export interface GameState {
  config: GameConfig;
  board: (Piece | null)[];
  /** VERDAD OCULTA. Nunca debe salir del motor hacia un cliente o un bot. */
  mines: boolean[];
  /** Conocimiento compartido por ambos jugadores. */
  revealed: boolean[];
  /** Minas vecinas por casilla; se recalcula tras cada explosion. */
  adjacency: number[];
  /** Crateres: casillas alcanzadas por una explosion. */
  detonated: boolean[];
  /** Casillas exactas donde habia una mina que ya ha detonado (para dibujar el crater). */
  craters: boolean[];
  /**
   * Minas cuya posicion es publica: quedaron a la vista dentro del area de una explosion
   * sin llegar a detonar (solo ocurre con `chainExplosions: false`).
   */
  knownMines: boolean[];
  /** Banderas rojas, privadas de cada jugador. */
  flags: Record<Color, boolean[]>;
  turn: Color;
  castling: CastlingRights;
  enPassant: Square | null;
  halfmoveClock: number;
  fullmove: number;
  status: GameStatus;
  winner: Color | null;
  endReason: EndReason | null;
  inCheck: boolean;
  captured: Piece[];
  history: MoveRecord[];
  /**
   * Veces que se ha dado cada posicion desde el ultimo peon, captura o detonacion (AC-710).
   * No sale del motor: `PlayerView` la omite, como omite las minas (AC-711).
   */
  positions: Record<string, number>;
}

/**
 * Proyeccion del estado para un jugador concreto: sin minas, sin nada de lo que se puedan
 * deducir y solo con sus banderas.
 */
export interface PlayerView
  extends Omit<GameState, 'config' | 'adjacency' | 'mines' | 'flags' | 'positions'> {
  as: Color;
  /** Sin la semilla (AC-904). */
  config: GameRules;
  /** Minas vecinas, o `null` en las casillas tapadas: ese numero tambien delata (AC-905). */
  adjacency: (number | null)[];
  flags: boolean[];
  /** Minas que quedan sin detonar: informacion publica, como el contador del Buscaminas. */
  minesRemaining: number;
}

export type GameEvent =
  | { type: 'hop'; pieceId: string; from: Square; to: Square }
  | { type: 'capture'; pieceId: string; pieceType: PieceType; color: Color; at: Square }
  | {
      type: 'explosion';
      center: Square;
      cells: Square[];
      victims: { pieceId: string; pieceType: PieceType; color: Color; at: Square }[];
    }
  | { type: 'reveal'; cells: Square[] }
  | { type: 'promotion'; pieceId: string; at: Square; to: PieceType }
  | { type: 'end'; status: GameStatus; winner: Color | null; reason: EndReason };

export interface MoveResult {
  state: GameState;
  events: GameEvent[];
}
