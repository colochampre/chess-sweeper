import { useGame } from '../store.js';
import { useT } from '../lang.js';
import { previewScene } from '../boardScene.js';
import { createSweeper, sweeperSize, sweeperView } from '@cm/engine';
import { useSweeper } from '../sweeperStore.js';
import { SweeperStage } from './SweeperBoard.js';
import { BoardView } from './BoardView.js';
import { TableView, openingSides } from './Table.js';

/**
 * Espera mientras se crea la sala o llega el rival. Comparte el armazon del menu y de la
 * partida: mismo tablero a la izquierda, mismo riel a la derecha. Lo unico que cambia es lo
 * que dice el riel, que es lo unico que de verdad cambia.
 */
export function Lobby() {
  const s = useGame();
  const { t } = useT();
  const level = useSweeper((g) => g.level);
  const sides = openingSides(s.timeControl, s.humanColor);

  return (
    <div className={`app-body${s.game === 'sweeper' ? '' : ' with-table'}`}>
      {s.game === 'sweeper' ? (
        <SweeperStage view={sweeperView(createSweeper(sweeperSize(level, 'solo')))} />
      ) : (
        <div className="stage">
          <TableView {...sides}>
            <BoardView scene={previewScene(s.difficulty, s.game)} />
          </TableView>
          <div className="stage-foot">
            <p className="stage-caption">{s.game === 'mined' && t('lobby.caption')}</p>
          </div>
        </div>
      )}

      <div className="rail always">
        {s.error ? (
          <>
            <div className="panel error">{t(s.error)}</div>
            <button className="primary" onClick={s.backToMenu}>
              {t('lobby.backToMenu')}
            </button>
          </>
        ) : (
          <>
            {/* Buscando rival no se ensena codigo (AC-501 de 005): nadie tiene que copiar
                nada, y ensenarlo invitaria a compartirlo, que es la otra manera de jugar. */}
            {s.online.searching ? (
              <div className="panel room-code searching">
                <span className="label">{t('lobby.searching')}</span>
                <strong>···</strong>
                <small>{t('lobby.searchingHint')}</small>
              </div>
            ) : (
              <div className="panel room-code">
                <span className="label">{t('lobby.roomCode')}</span>
                <strong>{s.online.code ?? '······'}</strong>
                <small>
                  {s.online.code
                    ? t('lobby.shareHint')
                    : s.online.connected
                      ? t('lobby.requesting')
                      : t('lobby.connecting')}
                </small>
              </div>
            )}
            {/* Cancelar vuelve al menu y quita la entrada de la cola en el mismo momento,
                no cuando caduque nada (AC-301 y AC-502 de 005). */}
            <button className="ghost" onClick={s.backToMenu}>
              {t(s.online.searching ? 'lobby.stopSearching' : 'lobby.cancel')}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
