import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react';
import type { SweeperOp, SweeperView } from '@cm/engine';
import { useT } from '../lang.js';
import { FLAG_SRC, MINE_SRC, NUMBER_COLORS } from '../theme.js';
import { SevenSegment } from './SevenSegment.js';

type Mood = 'smile' | 'worried' | 'cool' | 'dead';

/** Cuanto hay que mantener el dedo para que cuente como bandera. */
const HOLD_MS = 380;

function Face({ mood }: { mood: Mood }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <circle cx="16" cy="16" r="13" fill="#ffd93b" stroke="#111" strokeWidth="1.8" />
      {mood === 'dead' ? (
        <path d="M9 10l4 4M13 10l-4 4M19 10l4 4M23 10l-4 4" stroke="#111" strokeWidth="2" strokeLinecap="round" />
      ) : mood === 'cool' ? (
        <>
          <path d="M4 11.5h24" stroke="#111" strokeWidth="1.8" />
          <path d="M7.5 11.5h7.5c0 4-1.4 5.5-3.7 5.5s-3.8-1.5-3.8-5.5zM17 11.5h7.5c0 4-1.4 5.5-3.7 5.5S17 15.5 17 11.5z" fill="#111" />
        </>
      ) : (
        <g fill="#111">
          <circle cx="11.5" cy="12.5" r="1.9" />
          <circle cx="20.5" cy="12.5" r="1.9" />
        </g>
      )}
      {mood === 'worried' ? (
        <circle cx="16" cy="21.5" r="2.8" fill="none" stroke="#111" strokeWidth="1.9" />
      ) : (
        <path
          d={mood === 'dead' ? 'M10.5 23.5q5.5-5 11 0' : 'M9.5 19.5q6.5 6.5 13 0'}
          fill="none"
          stroke="#111"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

export interface SweeperBoardProps {
  view: SweeperView;
  /** Sin esto el tablero se mira pero no se toca: el del rival, o el del menu. */
  onPlay?: (op: SweeperOp, cell: number) => void;
  /** Reiniciar con la cara. Sin esto la cara solo informa y se ve hundida (AC-508). */
  onRestart?: () => void;
  /** El cronometro. En carrera no lo hay. */
  seconds?: number;
}

/**
 * Un buscaminas entero: marcador y casillas. No sabe si lo mueve el navegador o el servidor.
 *
 * Los gestos se escuchan en la rejilla y no en cada casilla: el tablero grande tiene 480.
 */
export function SweeperBoard({ view, onPlay, onRestart, seconds }: SweeperBoardProps) {
  const { t } = useT();
  const [pressed, setPressed] = useState<number | null>(null);
  const hold = useRef<{ timer: number; fired: boolean; touch: boolean }>({
    timer: 0,
    fired: false,
    touch: false,
  });

  // Se puede soltar en cualquier sitio, tambien fuera del tablero.
  useEffect(() => {
    if (pressed === null) return;
    const release = (): void => {
      window.clearTimeout(hold.current.timer);
      setPressed(null);
    };
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    return () => {
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
    };
  }, [pressed]);
  useEffect(() => () => window.clearTimeout(hold.current.timer), []);

  const cellOf = (e: MouseEvent): number | null => {
    const el = (e.target as Element).closest<HTMLElement>('[data-cell]');
    return el === null ? null : Number(el.dataset.cell);
  };

  const onPointerDown = (e: PointerEvent): void => {
    window.clearTimeout(hold.current.timer);
    const touch = e.pointerType === 'touch';
    hold.current = { timer: 0, fired: false, touch };
    const cell = cellOf(e);
    if (cell === null || !onPlay || e.button !== 0) return;
    if (touch) {
      hold.current.timer = window.setTimeout(() => {
        hold.current.fired = true;
        setPressed(null);
        onPlay('flag', cell);
      }, HOLD_MS);
    }
    setPressed(cell);
  };

  const onClick = (e: MouseEvent): void => {
    const cell = cellOf(e);
    if (cell === null || !onPlay) return;
    // El dedo que acaba de poner una bandera no destapa al levantarse.
    if (hold.current.fired) {
      hold.current.fired = false;
      return;
    }
    onPlay(/\d/.test(view.cells[cell]) ? 'chord' : 'open', cell);
  };

  const onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
    const cell = cellOf(e);
    // En tactil el navegador tambien lo lanza al mantener pulsado: de eso ya se ocupa `hold`.
    if (cell !== null && onPlay && !(hold.current.touch && pressed !== null) && !hold.current.fired) {
      onPlay('flag', cell);
    }
  };

  const over = view.status === 'won' || view.status === 'lost';
  const mood: Mood =
    view.status === 'lost'
      ? 'dead'
      : view.status === 'won'
        ? 'cool'
        : pressed !== null
          ? 'worried'
          : 'smile';

  return (
    <div className="sweeper-fit">
      <div
        className="sweeper"
        style={{ ['--files' as string]: view.files, ['--ranks' as string]: view.ranks }}
      >
        <div className="sweeper-head">
          <SevenSegment value={view.minesLeft} label={t('sweeper.minesLeft')} />
          {onRestart ? (
            <button
              type="button"
              className="face"
              onClick={onRestart}
              aria-label={t('sweeper.restart')}
              title={t('sweeper.restart')}
            >
              <Face mood={mood} />
            </button>
          ) : (
            <span className="face fixed" role="img" aria-label={t(`face.${mood}`)}>
              <Face mood={mood} />
            </span>
          )}
          {seconds !== undefined && <SevenSegment value={seconds} label={t('sweeper.time')} />}
        </div>
        <div
          className={`sweeper-cells${onPlay && !over ? '' : ' static'}`}
          onPointerDown={onPointerDown}
          onClick={onClick}
          onContextMenu={onContextMenu}
        >
          {[...view.cells].map((c, cell) => (
            <div
              key={cell}
              data-cell={cell}
              className={
                c === '#' || c === 'F'
                  ? `sw covered${pressed === cell && c === '#' ? ' pressed' : ''}`
                  : c === 'X'
                    ? 'sw exploded'
                    : 'sw'
              }
              style={c >= '1' && c <= '8' ? { color: NUMBER_COLORS[Number(c)] } : undefined}
            >
              {c >= '1' && c <= '8' && c}
              {(c === '*' || c === 'X' || c === 'x') && (
                <img src={MINE_SRC} alt={t('board.mine')} draggable={false} />
              )}
              {c === 'F' && <img src={FLAG_SRC} alt={t('board.flag')} draggable={false} />}
              {c === 'x' && <span className="wrong" aria-hidden="true" />}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
