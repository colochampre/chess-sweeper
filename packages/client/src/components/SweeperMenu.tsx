import { useEffect, useState } from 'react';
import { SWEEPER_LEVELS, isSweeperOver, sweeperView } from '@cm/engine';
import { useGame } from '../store.js';
import { elapsedSeconds, soloSize, useSweeper } from '../sweeperStore.js';
import { useT } from '../lang.js';
import { loadSeat } from '../online.js';
import { SweeperBoard } from './SweeperBoard.js';
import { JoinRow, ResumePanel } from './MenuParts.js';
import { Rail } from './Rail.js';

/** Late mientras corre el cronometro, y solo entonces. */
function useSeconds(): number {
  const startedAt = useSweeper((s) => s.startedAt);
  const endedAt = useSweeper((s) => s.endedAt);
  const [, tick] = useState(0);
  const running = startedAt !== null && endedAt === null;
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => tick((n) => n + 1), 200);
    return () => window.clearInterval(id);
  }, [running]);
  return elapsedSeconds(startedAt, endedAt, Date.now());
}

/**
 * El buscaminas individual ES el menu (AC-405 de 006): el tablero se juega sin empezar nada, y al
 * lado quedan el nivel y las maneras de correr contra alguien.
 */
export function SweeperMenu() {
  const { t } = useT();
  const { matchOnline, hostOnline, error, soundOn, setSoundOn } = useGame();
  const { level, setLevel, restart, play, board } = useSweeper();
  const seconds = useSeconds();
  const savedSeat = loadSeat();
  const race = (): void => matchOnline({ game: 'race', level });

  // Irse a una carrera o a otro juego abandona la partida: el cronometro no sigue sin nadie.
  useEffect(() => () => useSweeper.getState().restart(), []);

  return (
    <div className="app-body">
      <div className="stage">
        <SweeperBoard
          view={sweeperView(board)}
          onPlay={play}
          onRestart={restart}
          seconds={seconds}
        />
        <div className="stage-foot">
          <div className="narrow-only dock">
            {error && <div className="panel error">{t(error)}</div>}
            {savedSeat ? (
              <ResumePanel seat={savedSeat} />
            ) : (
              <button className="start" onClick={race}>
                {t('sweeper.raceMatch')}
              </button>
            )}
          </div>
          <p className="stage-caption" role="status">
            {isSweeperOver(board) ? (
              <strong>
                {board.status === 'won' ? t('sweeper.won', { secs: seconds }) : t('sweeper.lost')}
              </strong>
            ) : (
              <>
                {t('sweeper.help')} <span className="wide-only">{t('sweeper.helpChord')}</span>
              </>
            )}
          </p>
        </div>
      </div>

      <Rail>
        {error && <div className="panel error">{t(error)}</div>}
        {savedSeat && <ResumePanel seat={savedSeat} />}

        <section className="field">
          <span className="label">{t('sweeper.level')}</span>
          <div className="options row">
            {SWEEPER_LEVELS.map((value) => {
              const size = soloSize(value);
              return (
                <button
                  key={value}
                  className={`option${level === value ? ' active' : ''}`}
                  aria-pressed={level === value}
                  data-closes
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

        <fieldset className="rest" disabled={savedSeat !== null}>
          <button className="start" onClick={race}>
            {t('sweeper.raceMatch')}
          </button>
          <p className="hint start-hint">{t('sweeper.raceMatchHint')}</p>

          <div className="alt">
            <button className="alt-action" onClick={() => hostOnline({ game: 'race', level })}>
              <strong>{t('sweeper.raceFriend')}</strong>
              <small>{t('menu.friendHint')}</small>
            </button>
            <JoinRow />
          </div>
        </fieldset>

        <label className="check-row">
          <input type="checkbox" checked={soundOn} onChange={(e) => setSoundOn(e.target.checked)} />
          {t('hud.sound')}
        </label>
      </Rail>
    </div>
  );
}
