import { useT } from '../lang.js';
import type { PresenceNote } from '../online.js';

/** La pildora junto al nombre del rival que no esta: roja si se fue, ambar si esta sin conexion. */
export function PresencePill({ note, secondsLeft = null }: { note: PresenceNote; secondsLeft?: number | null }) {
  const { t } = useT();
  return (
    <span className={`presence ${note === 'side.left' ? 'gone' : 'away'}`}>
      {secondsLeft === null ? t(note) : `${t(note)} (${secondsLeft}s)`}
    </span>
  );
}
