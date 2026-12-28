import { SWEEPER_LEVELS, sweeperSize, type SweeperLevel } from '@cm/engine';
import type { SweeperOutcome } from '../sweeperStore.js';
import type { Key } from '../i18n.js';
import { useT } from '../lang.js';
import { formatScore } from '../sweeperRecords.js';
import { BoardSize } from './BoardSize.js';
import { Picker, type PickerOption } from './Picker.js';
import { Face } from './SweeperBoard.js';

const PLACES: readonly Key[] = ['sweeper.place.1', 'sweeper.place.2', 'sweeper.place.3'];

const LEVELS: readonly PickerOption<SweeperLevel>[] = SWEEPER_LEVELS.map((value) => {
  const size = sweeperSize(value, 'solo');
  return {
    value,
    title: { key: 'sweeper.mines', params: { count: size.mineCount } },
    detail: <BoardSize size={size} />,
  };
});

export interface SweeperResultProps {
  result: SweeperOutcome;
  level: SweeperLevel;
  onClose: () => void;
  onNewGame: () => void;
  onPickLevel: (level: SweeperLevel) => void;
}

/**
 * El cartel del final de partida en el individual (AC-409 de 006), con el aspecto del del ajedrez.
 * Ningun boton toma el foco solo: quien termina con el teclado lo pulsaria sin querer.
 */
export function SweeperResult({ result, level, onClose, onNewGame, onPickLevel }: SweeperResultProps) {
  const { t, lang } = useT();
  const date = new Intl.DateTimeFormat(lang, { dateStyle: 'short' });
  const won = result.outcome === 'won';

  return (
    <div className="game-over">
      <div
        className={`card sweeper-result ${result.outcome}`}
        role="dialog"
        aria-labelledby="sweeper-result-title"
      >
        <div className="result-face">
          <Face mood={won ? 'laugh' : 'hurt'} />
        </div>
        <h2 id="sweeper-result-title">
          {t(!won ? 'sweeper.lostTitle' : result.isRecord ? 'sweeper.newRecord' : 'sweeper.wellDone')}
        </h2>
        <p>
          {won
            ? t('sweeper.score', { secs: formatScore(result.ms) })
            : t('sweeper.completed', { pct: result.pct.toFixed(2) })}
        </p>
        {result.best.length > 0 && (
          <ol className="best-times">
            {result.best.map((record, place) => (
              <li key={place} aria-current={won && place === result.place ? 'true' : undefined}>
                <span>{t(PLACES[place])}</span>
                <span>{formatScore(record.ms)}</span>
                <span>{date.format(record.at)}</span>
              </li>
            ))}
          </ol>
        )}
        <div className="row">
          <button type="button" onClick={onClose}>
            {t('sweeper.viewBoard')}
          </button>
          <div className="split">
            <button type="button" className="primary" onClick={onNewGame}>
              {t('hud.newGame')}
            </button>
            <Picker
              className="level-switch"
              label={t('sweeper.pickLevel')}
              options={LEVELS}
              value={level}
              onPick={onPickLevel}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
