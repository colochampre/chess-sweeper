import type { PieceType } from '@cm/engine';
import { useGame } from '../store.js';
import { useT } from '../lang.js';
import { pieceSrc } from '../theme.js';

const CHOICES: readonly PieceType[] = ['q', 'r', 'b', 'n'];

/** Elegir en que se convierte el peon (AC-203 de 006). Pulsar fuera deshace la jugada a medias. */
export function Promotion() {
  const s = useGame();
  const { t } = useT();
  if (s.promoting === null || s.view === null || s.view.status !== 'playing') return null;
  const color = s.view.turn;

  return (
    <div className="game-over" onClick={() => useGame.setState({ promoting: null })}>
      <div
        className="card promotion"
        role="group"
        aria-label={t('chess.promote')}
        onClick={(e) => e.stopPropagation()}
      >
        {CHOICES.map((type) => (
          <button
            key={type}
            onClick={() => s.promote(type)}
            aria-label={t(`piece.${type}`)}
            title={t(`piece.${type}`)}
          >
            <img src={pieceSrc(type, color)} alt="" />
          </button>
        ))}
      </div>
    </div>
  );
}
