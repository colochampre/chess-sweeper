import type { ReactNode } from 'react';
import { SWEEPER_LEVELS, sweeperSize, type SweeperLevel } from '@cm/engine';
import type { RaceOutcome } from '../race.js';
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

/** La cara, el titulo y el color de cada final. Ganar limpiando puede ademas ser record. */
const LOOKS = {
  won: { mood: 'laugh', title: 'sweeper.wellDone', tone: 'won' },
  ahead: { mood: 'laugh', title: 'sweeper.wellDone', tone: 'won' },
  further: { mood: 'laugh', title: 'sweeper.furtherTitle', tone: 'won' },
  lost: { mood: 'hurt', title: 'sweeper.lostTitle', tone: 'lost' },
  draw: { mood: 'smile', title: 'sweeper.drawTitle', tone: 'draw' },
} as const;

export interface SweeperResultProps {
  result: RaceOutcome;
  onClose: () => void;
  /** El boton de seguir jugando, junto al de ver el tablero: partida nueva o revancha. */
  action?: ReactNode;
}

/**
 * El cartel del final de partida del buscaminas, en el individual y en la carrera (AC-409 y AC-523
 * de 006), con el aspecto del del ajedrez. Ningun boton toma el foco solo: quien termina con el
 * teclado lo pulsaria sin querer.
 */
export function SweeperResult({ result, onClose, action }: SweeperResultProps) {
  const { t, lang } = useT();
  const date = new Intl.DateTimeFormat(lang, { dateStyle: 'short' });
  const look = LOOKS[result.outcome];
  const record = result.outcome === 'won' && result.isRecord;

  return (
    <div className="game-over">
      <div
        className={`card sweeper-result ${look.tone}`}
        role="dialog"
        aria-labelledby="sweeper-result-title"
      >
        <div className="result-face">
          <Face mood={look.mood} />
        </div>
        <h2 id="sweeper-result-title">{t(record ? 'sweeper.newRecord' : look.title)}</h2>
        <p>
          {result.outcome === 'won'
            ? t('sweeper.score', { secs: formatScore(result.ms) })
            : t('sweeper.completed', { pct: result.pct.toFixed(2) })}
        </p>
        {result.best.length > 0 && (
          <ol className="best-times">
            {result.best.map((time, place) => (
              <li
                key={place}
                aria-current={result.outcome === 'won' && place === result.place ? 'true' : undefined}
              >
                <span>{t(PLACES[place])}</span>
                <span>{formatScore(time.ms)}</span>
                <span>{date.format(time.at)}</span>
              </li>
            ))}
          </ol>
        )}
        <div className="row">
          <button type="button" onClick={onClose}>
            {t('sweeper.viewBoard')}
          </button>
          {action}
        </div>
      </div>
    </div>
  );
}

/** Partida nueva del mismo nivel, con la flecha de los niveles pegada (AC-411 de 006). */
export function NewGameButton({
  level,
  onNewGame,
  onPickLevel,
}: {
  level: SweeperLevel;
  onNewGame: () => void;
  onPickLevel: (level: SweeperLevel) => void;
}) {
  const { t } = useT();
  return (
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
  );
}
