import { useEffect, useRef, useState } from 'react';
import {
  DEFAULT_CONFIG,
  type Color,
  type Difficulty,
  type RoomSettings,
  type TimeControl,
} from '@cm/engine';
import { pieceSrc } from '../theme.js';
import { useGame } from '../store.js';
import { useT } from '../lang.js';
import { loadSeat } from '../online.js';
import { reveal } from '../reveal.js';
import { previewScene } from '../boardScene.js';
import { BoardView } from './BoardView.js';
import { TableView, openingSides } from './Table.js';
import { JoinRow, ResumePanel } from './MenuParts.js';
import { Rail } from './Rail.js';
import {
  DEFAULT_BOT_LEVEL,
  DEFAULT_CLOCK_ON,
  DEFAULT_COLOR,
  DEFAULT_DIFFICULTY,
  DEFAULT_MODE,
  DEFAULT_TIME_CONTROL,
  DIFFICULTIES,
  MODES,
  TIME_OPTIONS,
} from '../menuOptions.js';

/** Las partidas normales se juegan en 8x8. Otros tamanos son del panel de balance (AC-303). */
const BOARD_SIZE = DEFAULT_CONFIG.files;

export function Menu() {
  const { t } = useT();
  const game = useGame((s) => (s.game === 'chess' ? 'chess' : 'mined'));
  const { startLocal, hostOnline, matchOnline, error } = useGame();
  const [difficulty, setDifficulty] = useState<Difficulty>(DEFAULT_DIFFICULTY);
  const [botLevel, setBotLevel] = useState<Difficulty>(DEFAULT_BOT_LEVEL);
  const [color, setColor] = useState<Color | 'random'>(DEFAULT_COLOR);
  const [timeControl, setTimeControl] = useState<TimeControl>(DEFAULT_TIME_CONTROL);
  const [tweaksOpen, setTweaksOpen] = useState(false);
  const [clockOn, setClockOn] = useState(DEFAULT_CLOCK_ON);
  const tweaks = useRef<HTMLDivElement>(null);

  // El riel tiene alto fijo: lo que se despliega por debajo del borde se trae a la vista al acabar.
  useEffect(() => {
    const body = tweaks.current;
    if (!tweaksOpen || body === null) return;
    void Promise.allSettled(body.getAnimations().map((a) => a.finished)).then(() => reveal(body));
  }, [tweaksOpen]);

  const savedSeat = loadSeat();
  const unfinished = savedSeat !== null && !savedSeat.over;
  // Al azar se dibuja con las blancas abajo: todavia no hay un lado que ensenar.
  const yourColor = color === 'random' ? 'w' : color;
  // El tablero del menu es el heroe y responde a lo que se elige: la dificultad espesa la
  // niebla (AC-106) y el color le da la vuelta (AC-708). La ayuda de las minas se lee de el,
  // para que no haya dos numeros que puedan discrepar.
  const scene = { ...previewScene(difficulty, game), flipped: yourColor === 'b' };
  // Las tiras estan tambien aqui, con el reloj elegido puesto: donde hay tablero, hay mesa.
  // Lo que se pide de verdad: el control elegido, o ninguno si el reloj esta apagado.
  const clock: TimeControl = clockOn ? timeControl : 'none';
  const sides = openingSides(clock, yourColor);

  const settings: RoomSettings = {
    game,
    difficulty,
    boardSize: BOARD_SIZE,
    hostColor: color,
    timeControl: clock,
  };

  const pickColor = (): Color =>
    color === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : color;

  const play = (mode: 'bot' | 'hotseat'): void =>
    startLocal({ mode, difficulty, botLevel, humanColor: pickColor(), boardSize: BOARD_SIZE });

  return (
    <div className="app-body with-table">
      <div className="stage">
        <TableView {...sides}>
          <BoardView scene={scene} />
        </TableView>
        {/* En un telefono el riel es un cajon cerrado: empezar no puede estar escondido. */}
        <div className="stage-foot">
          <div className="narrow-only dock">
            {error && <div className="panel error">{t(error)}</div>}
            {savedSeat && <ResumePanel seat={savedSeat} />}
            {!unfinished && (
              <button className="start" onClick={() => matchOnline(settings)}>
                {t('menu.start')}
              </button>
            )}
          </div>
          <p className="stage-caption">
            {game === 'mined' && (
              <>
                <strong>{t('menu.mineCount', { count: scene.config.mineCount })}</strong>{' '}
                {t('menu.mineHelp')}
              </>
            )}
          </p>
        </div>
      </div>

      <Rail>
        {error && <div className="panel error">{t(error)}</div>}

        {savedSeat && <ResumePanel seat={savedSeat} />}

        {/* Con una partida sin terminar, lo demas se apaga: volver a ella es lo unico que se
            puede hacer (AC-1007). Un `fieldset` deshabilitado apaga de una vez todo control
            que tenga dentro, asi que no hay una lista de botones que se pueda quedar corta
            el dia que se anada uno. */}
        <fieldset className="rest" disabled={unfinished}>
          {/* La casilla enciende el reloj entero y los botones eligen cual. "Sin reloj" era uno
              de los botones, y elegirlo borraba de paso el control que tenias puesto; asi,
              apagar y volver a encender lo recuerda (AC-401). */}
          <section className="field time">
            <label className="label toggle">
              <input
                type="checkbox"
                checked={clockOn}
                onChange={(e) => setClockOn(e.target.checked)}
              />
              {t('menu.clock')}
            </label>
            <div className="options">
              {TIME_OPTIONS.map((o) => (
                <button
                  key={o.value}
                  className={`option${clockOn && timeControl === o.value ? ' active' : ''}`}
                  disabled={!clockOn}
                  onClick={() => setTimeControl(o.value)}
                >
                  <strong>{o.label}</strong>
                </button>
              ))}
            </div>
          </section>

          {/* Una sola primaria (AC-301 de 004), y ahora dice lo que hace de verdad: hay un
              rival del otro lado. Esto CORRIGE AC-304, que prohibia prometerlo — tenia razon
              cuando la unica accion era crear una sala y esperar a que alguien apareciese con
              un codigo (AC-503 de 005). */}
          <button
            className="start"
            onClick={() => matchOnline(settings)}
          >
            {t('menu.start')}
          </button>
          <p className="hint start-hint">{t('menu.startHint')}</p>

          <div className="alt">
            <button
              className="alt-action"
              onClick={() => hostOnline(settings)}
            >
              <strong>{t('menu.friend')}</strong>
              <small>{t('menu.friendHint')}</small>
            </button>

            <JoinRow />

            {/* El boton ES el modo: no se elige uno y despues se pulsa otra cosa. */}
            {MODES.filter((m) => m.value !== DEFAULT_MODE).map((m) => (
              <button
                key={m.value}
                className="alt-action"
                onClick={() => play(m.value === 'bot' ? 'bot' : 'hotseat')}
              >
                <strong>{t(m.label)}</strong>
                {m.hint && <small>{t(m.hint)}</small>}
              </button>
            ))}
          </div>

          {/* AC-302: abren plegadas y con su valor puesto. Se puede jugar sin abrirlas. */}
          <div className={`tweaks${tweaksOpen ? ' open' : ''}`}>
            <button
              type="button"
              className="tweaks-toggle"
              aria-expanded={tweaksOpen}
              aria-controls="tweaks"
              onClick={() => setTweaksOpen(!tweaksOpen)}
            >
              {t('menu.options')}
            </button>
            {/* No es un <details>: su apertura solo se puede animar en algunos navegadores. */}
            <div ref={tweaks} className="tweaks-body" id="tweaks">
              <div>
                {game === 'mined' && (
                  <section>
                    <h2>{t('menu.mines')}</h2>
                    <div className="options row">
                      {DIFFICULTIES.map((d) => (
                        <button
                          key={d.value}
                          className={`option${difficulty === d.value ? ' active' : ''}`}
                          onClick={() => setDifficulty(d.value)}
                        >
                          <strong>{t(d.label)}</strong>
                        </button>
                      ))}
                    </div>
                  </section>
                )}

                <section>
                  <h2>{t('menu.color')}</h2>
                  <div className="options row">
                    {(['w', 'b', 'random'] as const).map((value) => (
                      <button
                        key={value}
                        className={`option${color === value ? ' active' : ''}`}
                        onClick={() => setColor(value)}
                      >
                        {value === 'random' ? (
                          <strong>{t('menu.colorRandom')}</strong>
                        ) : (
                          <img className="swatch" src={pieceSrc('k', value)} alt="" />
                        )}
                      </button>
                    ))}
                  </div>
                </section>

                <section>
                  <h2>{t('menu.botStrength')}</h2>
                  <div className="options row">
                    {DIFFICULTIES.map((d) => (
                      <button
                        key={d.value}
                        className={`option${botLevel === d.value ? ' active' : ''}`}
                        onClick={() => setBotLevel(d.value)}
                      >
                        <strong>{t(d.label)}</strong>
                      </button>
                    ))}
                  </div>
                </section>
              </div>
            </div>
          </div>
        </fieldset>
      </Rail>
    </div>
  );
}
