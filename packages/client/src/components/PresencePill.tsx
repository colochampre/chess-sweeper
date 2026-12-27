import { useT } from '../lang.js';
import type { PresenceNote } from '../online.js';

/** Lo que se dice en una pildora: que el rival no esta o, en la carrera, que alguien esta listo. */
export type PillNote = PresenceNote | 'race.side.ready';

const TONES: Record<PillNote, string> = {
  'side.left': 'gone',
  'side.away': 'away',
  'race.side.ready': 'ready',
};

/** La pildora junto a un nombre: roja si se fue, ambar si esta sin conexion, verde si esta listo. */
export function PresencePill({ note, secondsLeft = null }: { note: PillNote; secondsLeft?: number | null }) {
  const { t } = useT();
  return (
    <span className={`presence ${TONES[note]}`}>
      {secondsLeft === null ? t(note) : `${t(note)} (${secondsLeft}s)`}
    </span>
  );
}
