import { useEffect, useState } from 'react';
import { SWEEPER_LEVELS, isSweeperOver, sweeperSize, sweeperView } from '@cm/engine';
import { useGame } from '../store.js';
import { elapsedSeconds, useSweeper } from '../sweeperStore.js';
import { useT } from '../lang.js';
import { SweeperBoard } from './SweeperBoard.js';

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

/** El buscaminas individual (006 FR-4). */
export function SweeperSolo() {
  const { t } = useT();
  const { board, level, setLevel, restart, play } = useSweeper();
  const { backToMenu, soundOn, setSoundOn } = useGame();
  const seconds = useSeconds();

  return (
    <div className="app-body">
      <div className="stage">
        <SweeperBoard
          view={sweeperView(board)}
          onPlay={play}
          onRestart={restart}
          seconds={seconds}
        />
        <p className="stage-caption" role="status">
          {isSweeperOver(board) ? (
            <strong>
              {board.status === 'won' ? t('sweeper.won', { secs: seconds }) : t('sweeper.lost')}
            </strong>
          ) : (
            t('sweeper.help')
          )}
        </p>
      </div>

      <div className="rail">
        <div className="hud">
          <div className="panel actions">
            <h3>{t('hud.game')}</h3>
            <div className="options row">
              {SWEEPER_LEVELS.map((value) => (
                <button
                  key={value}
                  className={`option${level === value ? ' active' : ''}`}
                  aria-pressed={level === value}
                  onClick={() => setLevel(value)}
                >
                  <strong>
                    {t('sweeper.mines', { count: sweeperSize(value, 'solo').mineCount })}
                  </strong>
                </button>
              ))}
            </div>
            <button onClick={restart}>{t('hud.newGame')}</button>
            <button className="ghost" onClick={backToMenu}>
              {t('hud.menu')}
            </button>
          </div>
          <div className="panel actions prefs">
            <h3>{t('hud.prefs')}</h3>
            <label className="check-row">
              <input
                type="checkbox"
                checked={soundOn}
                onChange={(e) => setSoundOn(e.target.checked)}
              />
              {t('hud.sound')}
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}
