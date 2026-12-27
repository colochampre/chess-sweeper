import type { SweeperWin } from '../sweeperStore.js';
import type { Key } from '../i18n.js';
import { useT } from '../lang.js';
import { formatScore } from '../sweeperRecords.js';
import { Face } from './SweeperBoard.js';

const PLACES: readonly Key[] = ['sweeper.place.1', 'sweeper.place.2', 'sweeper.place.3'];

export interface SweeperResultProps {
  result: SweeperWin;
  onClose: () => void;
  onNewGame: () => void;
}

/**
 * El cartel de haber ganado en el individual (AC-409 de 006), con el aspecto del fin de partida del
 * ajedrez. Ningun boton toma el foco solo: quien termina con el teclado lo pulsaria sin querer.
 */
export function SweeperResult({ result, onClose, onNewGame }: SweeperResultProps) {
  const { t, lang } = useT();
  const date = new Intl.DateTimeFormat(lang, { dateStyle: 'short' });

  return (
    <div className="game-over">
      <div className="card sweeper-result" role="dialog" aria-labelledby="sweeper-result-title">
        <div className="result-face">
          <Face mood="laugh" />
        </div>
        <h2 id="sweeper-result-title">
          {t(result.isRecord ? 'sweeper.newRecord' : 'sweeper.wellDone')}
        </h2>
        <p>{t('sweeper.score', { secs: formatScore(result.ms) })}</p>
        <ol className="best-times">
          {result.best.map((record, place) => (
            <li key={place} aria-current={place === result.place ? 'true' : undefined}>
              <span>{t(PLACES[place])}</span>
              <span>{formatScore(record.ms)}</span>
              <span>{date.format(record.at)}</span>
            </li>
          ))}
        </ol>
        <div className="row">
          <button type="button" onClick={onClose}>
            {t('sweeper.viewBoard')}
          </button>
          <button type="button" className="primary" onClick={onNewGame}>
            {t('hud.newGame')}
          </button>
        </div>
      </div>
    </div>
  );
}
