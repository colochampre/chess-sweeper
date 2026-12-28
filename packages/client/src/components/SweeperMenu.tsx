import { useEffect, useState } from 'react';
import { SWEEPER_LEVELS, isSweeperOver, sweeperSize, sweeperView } from '@cm/engine';
import { useGame } from '../store.js';
import { elapsedSeconds, useSweeper } from '../sweeperStore.js';
import { formatScore } from '../sweeperRecords.js';
import { useT } from '../lang.js';
import { loadSeat } from '../online.js';
import { SweeperStage } from './SweeperBoard.js';
import { NewGameButton, SweeperResult } from './SweeperResult.js';
import { JoinRow, ResumePanel } from './MenuParts.js';
import { BoardSize } from './BoardSize.js';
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
  const { level, setLevel, restart, play, board, startedAt, endedAt, result, closeResult } =
    useSweeper();
  const seconds = useSeconds();
  const savedSeat = loadSeat();
  // Solo una partida a medias apaga lo demas (AC-1007).
  const unfinished = savedSeat !== null && !savedSeat.over;
  const race = (): void => matchOnline({ game: 'race', level });

  // Irse a una carrera o a otro juego abandona la partida: el cronometro no sigue sin nadie.
  useEffect(() => () => useSweeper.getState().restart(), []);

  return (
    <div className="app-body">
      <SweeperStage
        view={sweeperView(board)}
        onPlay={play}
        onRestart={restart}
        seconds={seconds}
        overlay={
          result && (
            <SweeperResult
              result={result}
              onClose={closeResult}
              action={<NewGameButton level={level} onNewGame={restart} onPickLevel={setLevel} />}
            />
          )
        }
      >
        <div className="narrow-only dock">
          {error && <div className="panel error">{t(error)}</div>}
          {savedSeat && <ResumePanel seat={savedSeat} />}
          {!unfinished && (
            <button className="start" onClick={race}>
              {t('sweeper.raceMatch')}
            </button>
          )}
        </div>
        <p className="stage-caption" role="status">
          {isSweeperOver(board) ? (
            <strong>
              {board.status === 'won'
                ? // El mismo tiempo que el cartel, no el del reloj de segundos enteros.
                  t('sweeper.won', { secs: formatScore((endedAt ?? 0) - (startedAt ?? 0)) })
                : t('sweeper.lost')}
            </strong>
          ) : (
            <>
              <span className="for-mouse">{t('sweeper.help')}</span>
              <span className="for-touch">{t('sweeper.helpTouch')}</span>
            </>
          )}
        </p>
      </SweeperStage>

      <Rail>
        {error && <div className="panel error">{t(error)}</div>}
        {savedSeat && <ResumePanel seat={savedSeat} />}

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
                  data-closes
                  onClick={() => setLevel(value)}
                >
                  <strong>{t('sweeper.mines', { count: size.mineCount })}</strong>
                  <BoardSize size={size} />
                </button>
              );
            })}
          </div>
        </section>

        <fieldset className="rest" disabled={unfinished}>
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
