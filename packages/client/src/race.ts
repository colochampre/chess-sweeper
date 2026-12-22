/**
 * Lo que la pantalla de la carrera decide, sin React: en que fase esta y que decir. Los tests del
 * cliente no montan componentes, asi que las decisiones viven aqui.
 */
import type { RacePhase, RaceSideView, RaceView } from '@cm/engine';
import type { Key } from './i18n.js';

export interface RaceInfo {
  view: RaceView;
  /** Instante LOCAL en que termina la cuenta atras, o `null` si no se esta contando. */
  startsAt: number | null;
}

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
      return view.you.ready ? 'race.waitingReady' : 'race.pressReady';
    case 'countdown':
      return 'race.getReady';
    case 'playing':
      if (view.you.board.status === 'lost') return 'race.youExploded';
      return view.rival?.board.status === 'lost' ? 'race.rivalExploded' : 'race.go';
    case 'over':
      if (view.outcome === 'draw') {
        return view.reason === 'both-exploded' ? 'race.draw' : 'race.drawAbandoned';
      }
      if (view.outcome === 'won') {
        return view.reason === 'abandoned' ? 'race.wonAbandoned' : 'race.won';
      }
      return view.reason === 'abandoned' ? 'race.lostAbandoned' : 'race.lost';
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
export function sideNote(side: RaceSideView, phase: RacePhase): Key | null {
  if (side.left) return 'race.side.left';
  if (!side.connected) return 'race.side.away';
  if (phase === 'lobby' || phase === 'over') return side.ready ? 'race.side.ready' : null;
  return side.board.status === 'lost' ? 'race.side.exploded' : null;
}

/** Casillas destapadas entre dos tableros seguidos. Un tablero nuevo tiene menos, y son cero. */
export const openedCells = (before: string, now: string): number =>
  Math.max(0, now.replace(/\D/g, '').length - before.replace(/\D/g, '').length);
