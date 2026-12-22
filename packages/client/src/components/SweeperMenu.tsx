import { SWEEPER_LEVELS, sweeperSize, sweeperView } from '@cm/engine';
import { useGame } from '../store.js';
import { useSweeper } from '../sweeperStore.js';
import { useT } from '../lang.js';
import { loadSeat } from '../online.js';
import { SweeperBoard } from './SweeperBoard.js';
import { JoinRow, ResumePanel } from './MenuParts.js';

/** El menu del buscaminas. Mismo armazon que el del ajedrez: el tablero responde a lo elegido. */
export function SweeperMenu() {
  const { t } = useT();
  const { startSolo, matchOnline, hostOnline, error } = useGame();
  const { level, setLevel, restart, board } = useSweeper();
  const savedSeat = loadSeat();

  return (
    <div className="app-body">
      <div className="stage">
        <SweeperBoard view={sweeperView(board)} seconds={0} />
        <p className="stage-caption">{t('sweeper.help')}</p>
      </div>

      <div className="rail">
        {error && <div className="panel error">{t(error)}</div>}
        {savedSeat && <ResumePanel seat={savedSeat} />}

        <fieldset className="rest" disabled={savedSeat !== null}>
          <section className="field">
            <span className="label">{t('sweeper.level')}</span>
            <div className="options row">
              {SWEEPER_LEVELS.map((value) => {
                const size = sweeperSize(value, 'solo');
                return (
                  <button
                    key={value}
                    className={`option${level === value ? ' active' : ''}`}
                    aria-pressed={level === value}
                    onClick={() => setLevel(value)}
                  >
                    <strong>{t('sweeper.mines', { count: size.mineCount })}</strong>
                    <small>
                      {size.ranks}x{size.files}
                    </small>
                  </button>
                );
              })}
            </div>
          </section>

          <button
            className="start"
            onClick={() => {
              restart();
              startSolo();
            }}
          >
            {t('sweeper.solo')}
          </button>
          <p className="hint start-hint">{t('sweeper.soloHint')}</p>

          <div className="alt">
            <button className="alt-action" onClick={() => matchOnline({ game: 'race', level })}>
              <strong>{t('sweeper.raceMatch')}</strong>
              <small>{t('sweeper.raceMatchHint')}</small>
            </button>
            <button className="alt-action" onClick={() => hostOnline({ game: 'race', level })}>
              <strong>{t('sweeper.raceFriend')}</strong>
              <small>{t('menu.friendHint')}</small>
            </button>
            <JoinRow />
          </div>
        </fieldset>
      </div>
    </div>
  );
}
