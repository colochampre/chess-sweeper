/**
 * Lo que la pantalla de la carrera decide, sin React: en que fase esta y que decir. Los tests del
 * cliente no montan componentes, asi que las decisiones viven aqui.
 */
import {
  predictSweeper,
  sweeperSize,
  type RacePhase,
  type RaceSideView,
  type RaceSweep,
  type RaceView,
} from '@cm/engine';
import type { PillNote } from './components/PresencePill.js';
import type { Key } from './i18n.js';
import type { CountdownCue } from './sfx.js';
import { loadRecords, openedSafe, recordTime, safePercent, type SweeperRecord } from './sweeperRecords.js';
import type { SweeperOutcome } from './sweeperStore.js';

export interface RaceInfo {
  view: RaceView;
  /** Instante LOCAL en que termina la cuenta atras, o `null` si no se esta contando. */
  startsAt: number | null;
}

/**
 * La carrera tal como la lleva el cliente: `view` es lo que conto el servidor con tus jugadas de
 * camino ya dibujadas encima, para no esperar la ida y vuelta en cada clic (AC-520 de 006).
 */
export interface LiveRace extends RaceInfo {
  /** Lo ultimo que conto el servidor, sin tocar. */
  told: RaceView;
  /** Las jugadas que todavia no ha contestado, por orden. */
  pending: RaceSweep[];
}

/** Siempre desde lo que dijo el servidor: asi un dibujo equivocado no sobrevive a su respuesta. */
function draw(told: RaceView, pending: RaceSweep[]): RaceView {
  const board = pending.reduce(
    (seen, { op, cell }) => predictSweeper(seen, told.ahead, op, cell),
    told.you.board,
  );
  return board === told.you.board ? told : { ...told, you: { ...told.you, board } };
}

/** Llega una vista del servidor. Lo que aun no ha atendido se vuelve a dibujar (AC-522). */
export function hearRace(before: LiveRace | null, told: RaceView, now: number): LiveRace {
  const pending =
    before === null || told.phase === 'over'
      ? []
      : before.pending.filter((sweep) => sweep.seq > told.ack);
  return {
    told,
    pending,
    view: draw(told, pending),
    startsAt: told.startsInMs === null ? null : now + told.startsInMs,
  };
}

/** Una jugada tuya, dibujada en el acto si ya se sabe en que queda. Devuelve la misma `view` si no. */
export function sweepAhead(race: LiveRace, sweep: RaceSweep): LiveRace {
  const { board } = race.view.you;
  const next = predictSweeper(board, race.told.ahead, sweep.op, sweep.cell);
  return {
    ...race,
    pending: [...race.pending, sweep],
    view: next === board ? race.view : { ...race.view, you: { ...race.view.you, board: next } },
  };
}

/**
 * Se cayo la conexion: lo que iba de camino pudo no llegar, asi que se vuelve a lo ultimo que conto
 * el servidor. Jugar sobre un dibujo que el no tiene haria lo contrario de lo que se ve: quitar una
 * bandera que nunca le llego se la pondria (AC-522).
 */
export const loseSent = (race: LiveRace): LiveRace => ({ ...race, pending: [], view: race.told });

/**
 * La fase ahora mismo. El servidor no avisa de que la cuenta termino: los dos la deducen de la
 * hora. Aqui se cuenta desde que llego el mensaje, asi que nunca se adelanta al servidor.
 */
export const phaseNow = (race: RaceInfo, now: number): RacePhase =>
  race.view.phase === 'countdown' && race.startsAt !== null && now >= race.startsAt
    ? 'playing'
    : race.view.phase;

/** El numero que se ensena: 3, 2, 1, y nada cuando ya se juega. */
export const countdownNumber = (race: RaceInfo, now: number): number | null =>
  phaseNow(race, now) === 'countdown' && race.startsAt !== null
    ? Math.ceil((race.startsAt - now) / 1000)
    : null;

/**
 * Que suena al pasar de `before` a `count` (AC-606). Si la cuenta se cancela no se llega a jugar, y
 * quien vuelve a una carrera empezada no la vio contar: ahi no suena nada.
 */
export function countdownCue(
  before: number | null,
  count: number | null,
  phase: RacePhase | null,
): CountdownCue | null {
  if (count !== null) return before === null || count < before ? 'tick' : null;
  return before !== null && phase === 'playing' ? 'go' : null;
}

/** Irse ahora cuesta la carrera: tu tablero sigue en juego y hay un rival. */
export const isRaceLive = (race: RaceInfo, now: number): boolean =>
  phaseNow(race, now) === 'playing' && race.view.you.board.status !== 'lost';

/** Tu tablero responde. */
export const canSweep = (race: RaceInfo, now: number): boolean => isRaceLive(race, now);

/**
 * En estrecho solo cabe un tablero. El del rival se puede consultar cuando el tuyo ya no se juega:
 * mientras corres, mirar otra cosa solo puede costarte la carrera (AC-514 de 006).
 */
export const canPeek = (view: RaceView, phase: RacePhase): boolean =>
  view.rival !== null &&
  (phase === 'over' || (phase === 'playing' && view.you.board.status === 'lost'));

/** La frase que cuenta como va la carrera. */
export function raceStatus(view: RaceView, phase: RacePhase): Key {
  switch (phase) {
    case 'lobby':
      if (view.rival === null) return 'race.noRival';
      return view.you.ready ? 'race.waitingReady' : 'race.bothReady';
    case 'countdown':
      return 'race.getReady';
    case 'playing':
      if (view.you.board.status === 'lost') return 'race.youExploded';
      return view.rival?.board.status === 'lost' ? 'race.rivalExploded' : 'race.go';
    case 'over': {
      const exploded = view.reason === 'both-exploded';
      const left = view.reason === 'abandoned';
      if (view.outcome === 'draw') return exploded ? 'race.draw' : 'race.drawAbandoned';
      if (view.outcome === 'won') {
        return exploded ? 'race.wonMore' : left ? 'race.wonAbandoned' : 'race.won';
      }
      return exploded ? 'race.lostMore' : left ? 'race.lostAbandoned' : 'race.lost';
    }
  }
}

/** El boton de Listo, o `null` cuando no toca. Terminada la carrera es la revancha (AC-512). */
export function readyLabel(view: RaceView, phase: RacePhase): Key | null {
  if (phase !== 'lobby' && phase !== 'over') return null;
  if (view.rival === null || view.rival.left) return null;
  if (view.you.ready) return 'race.unready';
  if (phase === 'lobby') return 'race.ready';
  return view.rival.ready ? 'over.rematchTheirs' : 'over.rematch';
}

/** Lo que se dice al lado del nombre de cada jugador, si hay algo que decir. */
export function sideNote(side: RaceSideView, phase: RacePhase): PillNote | 'race.side.exploded' | null {
  if (side.left) return 'side.left';
  if (!side.connected) return 'side.away';
  if (phase === 'lobby' || phase === 'over') return side.ready ? 'race.side.ready' : null;
  return side.board.status === 'lost' ? 'race.side.exploded' : null;
}

/** Casillas destapadas entre dos tableros seguidos. Un tablero nuevo tiene menos, y son cero. */
export const openedCells = (before: string, now: string): number =>
  Math.max(0, openedSafe({ cells: now }) - openedSafe({ cells: before }));

/** Lo que dice el cartel en la carrera (AC-523 de 006): lo del individual, y tres casos mas. */
export type RaceOutcome =
  | SweeperOutcome
  /**
   * Sin limpiar el tablero no hay tiempo, y no se guarda nada. `ahead` gano sin explotar, porque el
   * rival se fue; `further` exploto, pero habia destapado mas.
   */
  | { outcome: 'ahead' | 'further' | 'draw'; pct: number; best: SweeperRecord[] };

/**
 * La carrera acaba de terminar delante de ti. Una vista que ya llega terminada, como al recargar la
 * pagina, no cuenta: el cartel ya salio y el tiempo ya esta guardado.
 */
export const raceJustEnded = (before: LiveRace | null, told: RaceView): boolean =>
  before !== null && before.told.phase !== 'over' && told.phase === 'over';

/** El cartel de una carrera recien terminada. Ganando limpio, ademas guarda el tiempo: una vez. */
export function raceResult(told: RaceView, at: number): RaceOutcome {
  if (told.outcome === 'won' && told.clearedMs !== null) {
    return { outcome: 'won', ...recordTime(told.level, told.clearedMs, at) };
  }
  const { mineCount } = sweeperSize(told.level, 'race');
  const { cells, status } = told.you.board;
  const won = status === 'lost' ? 'further' : 'ahead';
  return {
    outcome: told.outcome === 'won' ? won : told.outcome === 'draw' ? 'draw' : 'lost',
    pct: safePercent({ cells, mineCount }),
    best: loadRecords()[told.level] ?? [],
  };
}

/**
 * La revancha desde el cartel, o `null` si ya no puede haberla (AC-524 de 006). Dice lo mismo que la
 * barra con menos palabras, para caber en una fila con el otro boton.
 */
export function rematchButton(view: RaceView): { label: Key; waiting: boolean } | null {
  if (readyLabel(view, 'over') === null) return null;
  if (view.you.ready) return { label: 'sweeper.rematchWaiting', waiting: true };
  return { label: view.rival?.ready ? 'sweeper.rematchAccept' : 'over.rematch', waiting: false };
}

/**
 * Lo que cuesta irse con tu tablero en juego (AC-510 de 006). Contra un rival que ya exploto es
 * empate, salvo que hubiera destapado mas que tu y siga ahi: entonces gana el.
 */
export function leaveWarning({ you, rival }: RaceView): Key {
  if (rival?.board.status !== 'lost') return 'leave.body';
  return !rival.left && openedSafe(rival.board) > openedSafe(you.board) ? 'leave.body' : 'leave.bodyDraw';
}
