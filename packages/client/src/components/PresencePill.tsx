import { useT } from '../lang.js';
import type { PresenceNote } from '../online.js';

/** Lo que se dice en una pildora: que el rival no esta o, en la carrera, que alguien esta listo o exploto. */
export type PillNote = PresenceNote | 'race.side.ready' | 'race.side.exploded';

const TONES: Record<PillNote, string> = {
  'side.left': 'gone',
  'side.away': 'away',
  'race.side.ready': 'ready',
  'race.side.exploded': 'exploded',
};

/**
 * La pildora junto a un nombre. Verde, todo en orden; ambar, en problemas pero todavia puede ganar;
 * roja, ya no (AC-1311 de 004).
 */
export function PresencePill({ note, secondsLeft = null }: { note: PillNote; secondsLeft?: number | null }) {
  const { t } = useT();
  return (
    <span className={`presence ${TONES[note]}`}>
      {secondsLeft === null ? t(note) : `${t(note)} (${secondsLeft}s)`}
    </span>
  );
}
