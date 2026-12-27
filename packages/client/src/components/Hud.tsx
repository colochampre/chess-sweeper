import { useEffect, useState } from 'react';
import type { Color, EndReason, PlayerView } from '@cm/engine';
import type { Key } from '../i18n.js';
import { useT } from '../lang.js';
import { MINE_SRC } from '../theme.js';
import { useGame } from '../store.js';
import { drawButton } from '../online.js';
import { stallCounter } from '../counters.js';

/** Claves de texto, no texto: se traducen al pintar para que cambiar de idioma refresque. */
export const COLOR_NAME: Record<Color, Key> = { w: 'color.w', b: 'color.b' };
export const COLOR_LOWER: Record<Color, Key> = { w: 'colorLower.w', b: 'colorLower.b' };

export const END_TEXT: Record<EndReason, Key> = {
  checkmate: 'end.checkmate',
  stalemate: 'end.stalemate',
  'king-destroyed': 'end.king-destroyed',
  'both-kings-destroyed': 'end.both-kings-destroyed',
  'insufficient-material': 'end.insufficient-material',
  'fifty-move': 'end.fifty-move',
  threefold: 'end.threefold',
  abandoned: 'end.abandoned',
  'agreed-draw': 'end.agreed-draw',
  timeout: 'end.timeout',
};

/**
 * Cuenta atras hasta `deadline`, refrescada cada segundo. El store guarda el instante y no
 * los segundos que faltan, asi que solo late este componente y no todo el estado.
 */
export function useSecondsLeft(deadline: number | null): number | null {
  const [left, setLeft] = useState<number | null>(null);

  useEffect(() => {
    if (deadline === null) {
      setLeft(null);
      return;
    }
    const tick = (): void => setLeft(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [deadline]);

  return left;
}

/** Como esta la conexion de los dos, y cuanto le queda al rival ausente. */
function RivalStatus() {
  const online = useGame((s) => s.online);
  const over = useGame((s) => s.view !== null && s.view.status !== 'playing');
  const { t } = useT();
  const secondsLeft = useSecondsLeft(online.opponentDeadline);
  if (!online.connected) return t('hud.reconnecting');
  if (online.opponentConnected) return t('hud.opponentOn');
  if (online.opponentLeft) return t('hud.opponentLeft');
  if (secondsLeft !== null) return t('hud.waitingSecs', { secs: secondsLeft });
  // Terminada la partida no se espera a nadie.
  return t(over ? 'hud.opponentOffline' : 'hud.waiting');
}

function Turn({ view }: { view: PlayerView }) {
  const mode = useGame((s) => s.mode);
  const humanColor = useGame((s) => s.humanColor);
  const { t } = useT();
  return (
    <>
      <span className={`dot ${view.turn}`} />
      <strong>
        {mode === 'hotseat' || view.turn !== humanColor
          ? t(view.turn === 'w' ? 'hud.turn.w' : 'hud.turn.b')
          : t('hud.yourTurn')}
      </strong>
    </>
  );
}

function DrawOffer() {
  const s = useGame();
  const { t } = useT();
  const view = s.view;
  if (view === null) return null;

  const draw = drawButton({
    mode: s.mode,
    status: view.status,
    mine: s.online.drawMine,
    theirs: s.online.drawTheirs,
    movesLeft: s.online.drawMovesLeft,
    yourTurn: view.turn === s.humanColor,
    armed: s.online.drawArmed,
  });
  if (draw === null) return null;

  return (
    <div className="draw-offer">
      {/* Ofrecer y aceptar mandan lo mismo: el acuerdo lo cierran los dos. */}
      <button
        className={s.online.drawTheirs || s.online.drawArmed ? 'primary' : undefined}
        disabled={draw.disabled}
        onClick={() => {
          if (draw.action === 'arm') return s.armDrawOnline(true);
          if (draw.action === 'disarm') return s.armDrawOnline(false);
          s.offerDrawOnline();
        }}
      >
        {t(draw.label)}
      </button>
      {s.online.drawTheirs && (
        <button className="danger" onClick={s.declineDrawOnline}>
          {t('hud.decline')}
        </button>
      )}
    </div>
  );
}

/**
 * Lo que no puede quedar dentro del cajon mientras se juega en un telefono (AC-1105 de 004): de
 * quien es el turno, las minas que faltan, si el rival esta y la oferta que espera respuesta. En
 * escritorio no se ve, porque el riel ya lo dice.
 */
export function StatusLine() {
  const s = useGame();
  const { t } = useT();
  const view = s.view;
  if (view === null) return null;
  const absent = s.mode === 'online' && !(s.online.connected && s.online.opponentConnected);

  return (
    <div className="narrow-only status-line">
      <div className="turn">
        {view.status === 'playing' && <Turn view={view} />}
        {view.status === 'playing' && view.inCheck && (
          <span className="check">{t('hud.check')}</span>
        )}
        {s.game !== 'chess' && (
          <span className="mines" title={t('hud.minesTitle')}>
            <img src={MINE_SRC} alt={t('hud.minesAlt')} />
            {view.minesRemaining}
          </span>
        )}
      </div>
      {absent && (
        <div className="room">
          {/* Con el rival por llegar, el codigo es lo que hay que pasarle. */}
          <span>{t('hud.room')}</span> <code>{s.online.code ?? '—'}</code>{' '}
          <small>
            <RivalStatus />
          </small>
        </div>
      )}
      {s.online.drawTheirs && <DrawOffer />}
      {s.error && <div className="panel error">{t(s.error)}</div>}
    </div>
  );
}

/**
 * El riel de la partida. Los relojes y los cementerios ya no viven aqui: se fueron a las
 * tiras de cada jugador, a los lados del tablero (FR-7), que es donde se miran sin apartar
 * la vista de la posicion.
 */
export function Hud() {
  const s = useGame();
  const { t } = useT();
  const view = s.view;
  if (view === null) return null;

  const stall = stallCounter(view.halfmoveClock);

  return (
    <div className="hud">
      {s.mode === 'online' && (
        <div className="panel online-bar">
          <span className="label">{t('hud.room')}</span>
          <strong className="code">{s.online.code ?? '—'}</strong>
          <span className={`status ${s.online.opponentConnected ? 'on' : 'off'}`}>
            <RivalStatus />
          </span>
        </div>
      )}

      <div className="panel counters">
        {s.game !== 'chess' && (
          <div className="counter" title={t('hud.minesTitle')}>
            <img src={MINE_SRC} alt={t('hud.minesAlt')} />
            <span>{String(view.minesRemaining).padStart(2, '0')}</span>
          </div>
        )}
        <div className="counter" title={t('hud.move')}>
          <span className="label">{t('hud.move')}</span>
          <span>{view.fullmove}</span>
        </div>
        {/* Su propio contador y no un denominador de la jugada: `fullmove` no tiene techo,
            y esto vuelve a cero con cada peon, cada captura y cada detonacion (AC-707).
            Y no se ensena hasta que dice algo: que aparezca es el dato (AC-902). */}
        {stall.visible && (
          <div
            className={`counter stall${stall.close ? ' close' : ''}`}
            title={t(s.game === 'chess' ? 'hud.stallTitleChess' : 'hud.stallTitle')}
          >
            <span className="label">{t('hud.stallLabel')}</span>
            <span>
              {stall.moves}/{stall.limit}
            </span>
          </div>
        )}
      </div>

      <div className="panel turn">
        {view.status === 'playing' ? (
          <>
            <Turn view={view} />
            {view.inCheck && <span className="check">{t('hud.check')}</span>}
          </>
        ) : (
          <strong>
            {view.winner
              ? t('hud.endWins', {
                  reason: view.endReason ? t(END_TEXT[view.endReason]) : t('hud.end'),
                  color: t(COLOR_LOWER[view.winner]),
                })
              : view.endReason
                ? t(END_TEXT[view.endReason])
                : t('hud.end')}
          </strong>
        )}
      </div>

      <div className="panel actions">
        <h3>{t('hud.game')}</h3>
        {/* Las tablas van primero porque son lo unico de aqui que decide la partida, y
            porque hay que contestarlas cuando llegan. Vive en el HUD, jugando (AC-1313): es
            el sitio del que FR-12 quito el de revancha, porque aquel reiniciaba la partida
            del rival sin avisarle; este no hace nada sin el consentimiento del otro. */}
        <DrawOffer />
        {/* En online no van: la revancha se ofrece al final de la partida, y desde aqui se le
            reiniciaba la partida al rival en mitad del juego. */}
        {s.mode !== 'online' && (
          <>
            <button data-closes onClick={() => s.restart()}>{t('hud.newGame')}</button>
            {s.game !== 'chess' && (
              <button data-closes onClick={() => s.restart(undefined, s.seed)}>{t('hud.sameSeed')}</button>
            )}
          </>
        )}
        <button data-closes className="ghost" onClick={s.askLeave}>
          {t('hud.menu')}
        </button>
      </div>

      {/* Aparte de las acciones: nada de aqui toca la partida, solo como se la mira. Juntas,
          "Ofrecer tablas" quedaba entre "Girar tablero" y una casilla de sonido. */}
      <div className="panel actions prefs">
        <h3>{t('hud.prefs')}</h3>
        <button data-closes onClick={s.flipBoard}>{t('hud.flip')}</button>
        <label className="check-row">
          <input
            type="checkbox"
            checked={s.flipEachTurn}
            disabled={s.mode !== 'hotseat'}
            onChange={(e) => s.setFlipEachTurn(e.target.checked)}
          />
          {t('hud.flipEach')}
        </label>
        <label className="check-row">
          <input
            type="checkbox"
            checked={s.soundOn}
            onChange={(e) => s.setSoundOn(e.target.checked)}
          />
          {t('hud.sound')}
        </label>
        {s.mode !== 'online' && s.game !== 'chess' && (
          <button onClick={s.toggleBalancePanel}>
            {t(s.showBalance ? 'hud.balanceHide' : 'hud.balanceShow')}
          </button>
        )}
      </div>

      {s.error && <div className="panel error">{t(s.error)}</div>}
    </div>
  );
}
