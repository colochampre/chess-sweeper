import type { RaceView } from '@cm/engine';
import { useT } from '../lang.js';
import { rematchButton, type RaceOutcome } from '../race.js';
import { SweeperResult } from './SweeperResult.js';

/** El cartel en la carrera: el del individual, con la revancha en vez de la partida nueva. */
export function RaceResult({
  view,
  result,
  onClose,
  onRematch,
}: {
  view: RaceView;
  result: RaceOutcome;
  onClose: () => void;
  onRematch: () => void;
}) {
  const { t } = useT();
  const rematch = rematchButton(view);
  return (
    <SweeperResult
      result={result}
      onClose={onClose}
      action={
        rematch && (
          <button type="button" className="primary" onClick={onRematch} disabled={rematch.waiting}>
            {t(rematch.label)}
          </button>
        )
      }
    />
  );
}
