/**
 * Sala de carrera de buscaminas: dos jugadores, un tablero cada uno, gana el primero que lo
 * limpia. Ver specs/006-modos-de-juego/spec.md (FR-5).
 *
 * Aparte de `room.ts` porque no comparten mas que los asientos: aqui no hay turnos, ni reloj, ni
 * tablas. Mismo estilo a proposito —funciones sobre datos planos, sin Node ni navegador— para que
 * la compartan los dos transportes.
 *
 * Los asientos se llaman `w` y `b` como en el ajedrez. Aqui no son colores, solo dos sitios, pero
 * asi los transportes identifican a los jugadores igual en los dos tipos de sala.
 */
import { ABSENCE_FORFEIT_MS, isStale, opponentOf, type RoomError } from './room.js';
import { RESUME_REFUSED_MESSAGE } from './protocol.js';
import { foresee } from './foresight.js';
import {
  createSweeper,
  isSweeperOver,
  playSweeper,
  sweeperSize,
  sweeperView,
  type SweeperLevel,
  type SweeperOp,
  type SweeperState,
  type SweeperView,
} from './sweeper.js';
import type { Color } from './types.js';

/** AC-501. */
export const RACE_COUNTDOWN_MS = 3_000;

export type RacePhase = 'lobby' | 'countdown' | 'playing' | 'over';
export type RaceEndReason = 'cleared' | 'both-exploded' | 'abandoned';

export interface RaceSeat {
  color: Color;
  /** Credencial para recuperar el asiento tras una caida. */
  token: string;
  /** Conexion vigente; ver `Seat.session` en `room.ts`. */
  session: string;
  connected: boolean;
  disconnectedAt: number | null;
  /** Ausencia ya gastada en esta carrera: el presupuesto no se renueva al volver (AC-510). */
  absenceSpentMs: number;
  ready: boolean;
  /**
   * Se fue a proposito y no va a volver. El asiento se conserva para que su tablero se siga
   * viendo, pero en cuanto termina la carrera puede ocuparlo otro.
   */
  left: boolean;
  /** El numero de su ultima jugada atendida: ver `RaceView.ack`. */
  ack: number;
  /**
   * Carreras ganadas contra quien esta enfrente (AC-525). Opcional: una sala guardada por una
   * version anterior no lo trae.
   */
  wins?: number;
  /** VERDAD OCULTA: contiene las minas. */
  board: SweeperState;
}

export interface RaceRoom {
  code: string;
  level: SweeperLevel;
  /** `countdown` pasa a `playing` solo con la hora: ver `racePhase`. */
  phase: Exclude<RacePhase, 'playing'>;
  /** Cuando empieza o empezo a jugarse. */
  startsAt: number;
  seats: Partial<Record<Color, RaceSeat>>;
  winner: Color | null;
  endReason: RaceEndReason | null;
  /**
   * Lo que tardo en limpiar su tablero quien gano asi. Opcional: una sala guardada por una version
   * anterior no lo trae.
   */
  clearedMs?: number;
  createdAt: number;
  lastActivity: number;
}

/** Un lado de la pantalla partida. */
export interface RaceSideView {
  board: SweeperView;
  ready: boolean;
  connected: boolean;
  left: boolean;
  /** AC-525. */
  wins: number;
  /** Si esta ausente con su tablero en juego, lo que le queda antes de perder. */
  msLeft?: number;
}

export interface RaceView {
  level: SweeperLevel;
  phase: RacePhase;
  /**
   * Lo que falta para empezar EN EL INSTANTE DE MANDARLO, o `null` si no se esta contando. Como
   * en el reloj de ajedrez, no viaja una hora: las de las dos maquinas no tienen que coincidir.
   */
  startsInMs: number | null;
  you: RaceSideView;
  rival: RaceSideView | null;
  /** Los numeros que TU tablero ya permite deducir, para dibujarlos sin esperar (AC-521). */
  ahead: string;
  /**
   * El numero de tu ultima jugada atendida. Las posteriores siguen de camino: esta vista no las
   * cuenta todavia, y el cliente las vuelve a dibujar encima (AC-522).
   */
  ack: number;
  outcome: 'won' | 'lost' | 'draw' | null;
  reason: RaceEndReason | null;
  /** Tu tiempo en ms, desde el fin de la cuenta atras. Solo si ganaste limpiando tu tablero. */
  clearedMs: number | null;
}

/** Una jugada tal como viaja. `seq` la numera quien la manda. */
export interface RaceSweep {
  op: SweeperOp;
  cell: number;
  seq: number;
}

const SEATS = ['w', 'b'] as const;

/** Sin semilla: cada campo se reparte distinto (AC-506) y nadie puede predecirlo (AC-509). */
const newBoard = (level: SweeperLevel): SweeperState => createSweeper(sweeperSize(level, 'race'), null);

export const createRace = (code: string, level: SweeperLevel, now = Date.now()): RaceRoom => ({
  code,
  level,
  phase: 'lobby',
  startsAt: 0,
  seats: {},
  winner: null,
  endReason: null,
  createdAt: now,
  lastActivity: now,
});

/**
 * La fase en este instante. Que la cuenta atras termine se deduce de la hora y no de un
 * temporizador, asi que no hay ninguno que pueda llegar tarde, ni perderse si el objeto hiberna.
 */
export const racePhase = (room: RaceRoom, now = Date.now()): RacePhase =>
  room.phase === 'countdown' && now >= room.startsAt ? 'playing' : room.phase;

/** Vuelve a la espera, con los tableros sin tocar y nadie listo. */
function toLobby(room: RaceRoom): void {
  room.phase = 'lobby';
  room.winner = null;
  room.endReason = null;
  delete room.clearedMs;
  for (const color of SEATS) {
    const seat = room.seats[color];
    if (seat === undefined) continue;
    if (seat.left) {
      delete room.seats[color];
      continue;
    }
    seat.ready = false;
    seat.absenceSpentMs = 0;
    seat.board = newBoard(room.level);
  }
}

function finish(room: RaceRoom, winner: Color | null, reason: RaceEndReason): void {
  room.phase = 'over';
  room.winner = winner;
  room.endReason = reason;
  for (const color of SEATS) {
    const seat = room.seats[color];
    if (seat) seat.ready = false;
  }
  // Unico sitio donde termina una carrera, asi que aqui se cuentan todas (AC-525).
  const best = winner === null ? undefined : room.seats[winner];
  if (best) best.wins = (best.wins ?? 0) + 1;
}

export function takeRaceSeat(room: RaceRoom, now = Date.now()): RaceSeat | RoomError {
  const over = racePhase(room, now) === 'over';
  const color = SEATS.find((c) => !room.seats[c] || (over && room.seats[c]?.left));
  if (color === undefined) return { error: 'La sala ya esta completa', code: 'room-full' };
  // Llega alguien nuevo: el resultado que hubiera en pantalla era de otra carrera (AC-512).
  if (over) toLobby(room);

  const seat: RaceSeat = {
    color,
    token: crypto.randomUUID(),
    session: crypto.randomUUID(),
    connected: true,
    disconnectedAt: null,
    absenceSpentMs: 0,
    ready: false,
    left: false,
    ack: 0,
    wins: 0,
    board: newBoard(room.level),
  };
  // Con un rival nuevo la serie es otra, tambien para quien ya estaba (AC-525).
  const other = room.seats[opponentOf(color)];
  if (other) other.wins = 0;
  room.seats[color] = seat;
  room.lastActivity = now;
  return seat;
}

export function resumeRaceSeat(
  room: RaceRoom,
  token: string,
  now = Date.now(),
): RaceSeat | RoomError {
  const seat = SEATS.map((c) => room.seats[c]).find((s) => s?.token === token && !s.left);
  if (!seat) return { error: RESUME_REFUSED_MESSAGE, code: 'resume-refused' };
  if (seat.disconnectedAt !== null) seat.absenceSpentMs += now - seat.disconnectedAt;
  seat.disconnectedAt = null;
  seat.connected = true;
  seat.session = crypto.randomUUID();
  seat.ack = 0; // quien vuelve pudo recargar la pagina y numerar desde el principio
  room.lastActivity = now;
  return seat;
}

/**
 * Listo, o ya no. Con los dos listos arranca la cuenta atras, sea la primera carrera o la
 * revancha (AC-512). Devuelve si ha cambiado algo.
 */
export function setRaceReady(
  room: RaceRoom,
  color: Color,
  ready: boolean,
  now = Date.now(),
): boolean {
  const seat = room.seats[color];
  const phase = racePhase(room, now);
  if (!seat || (phase !== 'lobby' && phase !== 'over') || seat.ready === ready) return false;
  seat.ready = ready;
  room.lastActivity = now;

  if (SEATS.every((c) => room.seats[c]?.ready && room.seats[c]?.connected)) {
    toLobby(room); // tableros nuevos: los de la carrera anterior siguen a la vista hasta aqui
    for (const c of SEATS) room.seats[c]!.ready = true;
    room.phase = 'countdown';
    room.startsAt = now + RACE_COUNTDOWN_MS;
  }
  return true;
}

/** Unica puerta para tocar un tablero, y solo el de `color` (AC-505). Devuelve si cambio algo. */
export function playRace(
  room: RaceRoom,
  color: Color,
  op: SweeperOp,
  cell: number,
  now = Date.now(),
): boolean {
  const seat = room.seats[color];
  if (!seat || racePhase(room, now) !== 'playing') return false; // AC-502
  const board = playSweeper(seat.board, op, cell);
  if (board === seat.board) return false;
  seat.board = board;
  room.lastActivity = now;

  if (board.status === 'won') {
    room.clearedMs = now - room.startsAt;
    finish(room, color, 'cleared');
  } else if (board.status === 'lost' && room.seats[opponentOf(color)]?.board.status === 'lost') {
    finishExploded(room);
  }
  return true;
}

/**
 * Casillas sin mina destapadas. Los dos campos tienen las mismas, asi que compararlas es comparar
 * tanto por ciento.
 */
const openedSafe = (seat: RaceSeat): number => seat.board.revealed.filter(Boolean).length;

/** Quien destapo mas de los dos, o `null` si los mismos. */
function furthest(room: RaceRoom): Color | null {
  const { w, b } = room.seats;
  if (!w || !b || openedSafe(w) === openedSafe(b)) return null;
  return openedSafe(w) > openedSafe(b) ? 'w' : 'b';
}

/** AC-504: los dos explotaron. Quien se fue no gana (AC-510). */
function finishExploded(room: RaceRoom): void {
  const best = furthest(room);
  // Sin ganador porque se fue no es "lo mismo destapado": se cuenta como abandono.
  if (best !== null && room.seats[best]?.left) finish(room, null, 'abandoned');
  else finish(room, best, 'both-exploded');
}

/**
 * `playRace` para los transportes: apunta ademas que la jugada se atendio, cambiase algo o no. Hay
 * que contestar siempre a quien la mando, que ya la ha dibujado (AC-522).
 */
export function sweepRace(
  room: RaceRoom,
  color: Color,
  { op, cell, seq }: RaceSweep,
  now = Date.now(),
): boolean {
  const seat = room.seats[color];
  if (seat && Number.isSafeInteger(seq)) seat.ack = seq;
  return playRace(room, color, op, cell, now);
}

/**
 * Ceder con el tablero en juego: quien cede nunca gana. Contra un rival que ya exploto, este gana
 * solo si habia destapado mas (AC-510).
 */
function forfeit(room: RaceRoom, loser: Color): void {
  const stayed = opponentOf(loser);
  const rival = room.seats[stayed];
  const wins =
    rival !== undefined && (!isSweeperOver(rival.board) || (!rival.left && furthest(room) === stayed));
  finish(room, wins ? stayed : null, 'abandoned');
}

/** Salida voluntaria. */
export function leaveRace(room: RaceRoom, color: Color, now = Date.now()): void {
  const seat = room.seats[color];
  if (!seat) return;
  room.lastActivity = now;
  seat.left = true;
  seat.ready = false;
  seat.connected = false;

  const phase = racePhase(room, now);
  if (phase === 'lobby' || phase === 'countdown') toLobby(room); // AC-511: libera el asiento
  else if (phase === 'playing' && !isSweeperOver(seat.board)) forfeit(room, color);
}

/** Como `markDisconnected` de `room.ts`: solo cuenta si se va la conexion vigente. */
export function markRaceDisconnected(
  room: RaceRoom,
  color: Color,
  session: string,
  now = Date.now(),
): boolean {
  const seat = room.seats[color];
  if (!seat || seat.left || seat.session !== session) return false;
  const phase = racePhase(room, now);
  seat.connected = false;
  seat.disconnectedAt = now;
  seat.ready = false;
  room.lastActivity = now;
  if (phase === 'countdown') toLobby(room); // AC-511
  return true;
}

/** Lo que le queda a `color` antes de perder por ausencia, o `null` si no corre plazo. */
export function raceAbsenceMsLeft(
  room: RaceRoom,
  color: Color,
  now = Date.now(),
): number | null {
  const seat = room.seats[color];
  if (racePhase(room, now) !== 'playing') return null;
  if (!seat || seat.disconnectedAt === null || isSweeperOver(seat.board)) return null;
  return Math.max(0, ABSENCE_FORFEIT_MS - seat.absenceSpentMs - (now - seat.disconnectedAt));
}

/** Cobra las ausencias agotadas. Devuelve si la carrera ha terminado por eso. */
export function forfeitAbsentRace(room: RaceRoom, now = Date.now()): boolean {
  const absent = SEATS.find((c) => raceAbsenceMsLeft(room, c, now) === 0);
  if (absent === undefined) return false;
  forfeit(room, absent);
  room.lastActivity = now;
  return true;
}

export const isRaceStale = (room: RaceRoom, now = Date.now()): boolean => isStale(room, now);

/** AC-509: unica proyeccion que sale hacia un jugador. */
export function raceViewFor(room: RaceRoom, color: Color, now = Date.now()): RaceView {
  const phase = racePhase(room, now);
  const side = (c: Color): RaceSideView | null => {
    const seat = room.seats[c];
    if (!seat) return null;
    const msLeft = raceAbsenceMsLeft(room, c, now);
    return {
      board: sweeperView(seat.board),
      ready: seat.ready,
      connected: seat.connected,
      left: seat.left,
      wins: seat.wins ?? 0,
      ...(msLeft === null ? {} : { msLeft }),
    };
  };
  const you = side(color);
  const seat = room.seats[color];
  if (you === null || seat === undefined) throw new Error(`Nadie ocupa el asiento ${color}`);

  return {
    level: room.level,
    phase,
    startsInMs: phase === 'countdown' ? room.startsAt - now : null,
    you,
    rival: side(opponentOf(color)),
    ahead: phase === 'playing' ? foresee(seat.board) : '',
    ack: seat.ack,
    outcome:
      phase !== 'over'
        ? null
        : room.winner === null
          ? 'draw'
          : room.winner === color
            ? 'won'
            : 'lost',
    reason: room.endReason,
    clearedMs:
      room.endReason === 'cleared' && room.winner === color ? (room.clearedMs ?? null) : null,
  };
}
