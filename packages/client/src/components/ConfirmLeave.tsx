import { useGame } from '../store.js';
import { useT } from '../lang.js';
import { leaveWarning } from '../race.js';

/**
 * Salir de una partida online en curso la cede: el rival gana por abandono. Es una accion
 * irreversible a un clic de distancia del tablero, asi que se pregunta antes.
 */
export function ConfirmLeave() {
  const s = useGame();
  const { t } = useT();
  if (!s.confirmingLeave) return null;

  // En carrera, irse contra un rival que ya exploto puede ser empate (AC-510 de 006).
  const warning = s.race === null ? 'leave.body' : leaveWarning(s.race.view);

  return (
    <div className="game-over">
      <div className="card">
        <h2>{t('leave.title')}</h2>
        <p>{t(warning)}</p>
        <div className="row">
          <button className="primary" onClick={s.cancelLeave}>
            {t('leave.stay')}
          </button>
          <button className="ghost" onClick={s.backToMenu}>
            {t('leave.confirm')}
          </button>
        </div>
      </div>
    </div>
  );
}
