import { useGame } from '../store.js';
import { useT } from '../lang.js';
import type { Key } from '../i18n.js';
import { COLOR_LOWER, END_TEXT } from './Hud.js';

export function GameOver() {
  const s = useGame();
  const { t } = useT();
  const view = s.view;
  if (view === null || view.status === 'playing' || s.animating) return null;

  const youWon = s.mode !== 'hotseat' && view.winner === s.humanColor;
  const youLost = s.mode !== 'hotseat' && view.winner !== null && view.winner !== s.humanColor;
  // En online el rival es una persona. Llamarlo "la maquina" solo tiene sentido contra el bot.
  const defeatKey: Key = s.mode === 'bot' ? 'over.lostBot' : 'over.lostOnline';

  // Con el rival fuera no hay con quien acordar la revancha; vuelve si se sienta otro (AC-1111).
  const rivalGone = s.mode === 'online' && s.online.opponentLeft;
  // La revancha se acuerda entre dos: el boton dice en que punto esta el acuerdo, porque un
  // boton que no responde no se distingue de uno roto.
  const rematchPending = s.mode === 'online' && s.online.rematchMine;
  const rematchLabel: Key =
    s.mode !== 'online'
      ? 'over.again'
      : s.online.rematchMine
        ? 'over.rematchWaiting'
        : s.online.rematchTheirs
          ? 'over.rematchTheirs'
          : 'over.rematch';

  return (
    <div className="game-over">
      <div className="card">
        <h2>{view.endReason ? t(END_TEXT[view.endReason]) : t('over.title')}</h2>
        <p>
          {view.winner === null
            ? t('over.draw')
            : youWon
              ? t('over.youWon')
              : youLost
                ? t(defeatKey)
                : t('over.winner', { color: t(COLOR_LOWER[view.winner]) })}
        </p>
        <div className="row">
          {!rivalGone && (
            <button className="primary" onClick={() => s.restart()} disabled={rematchPending}>
              {t(rematchLabel)}
            </button>
          )}
          {s.mode !== 'online' && s.game !== 'chess' && (
            <button onClick={() => s.restart(undefined, s.seed)}>{t('over.sameSeed')}</button>
          )}
          <button className="ghost" onClick={s.backToMenu}>
            {t('hud.menu')}
          </button>
        </div>
      </div>
    </div>
  );
}
