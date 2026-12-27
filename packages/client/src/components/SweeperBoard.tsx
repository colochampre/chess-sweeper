import { useEffect, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from 'react';
import type { SweeperOp, SweeperView } from '@cm/engine';
import { useT } from '../lang.js';
import { HOLD_MS, IDLE, isPressKey, litCells, mouse, moveCursor, pressKey, releaseKey, type Step } from '../sweeperInput.js';
import { FLAG_SRC, MINE_SRC, numberColor } from '../theme.js';
import { SevenSegment } from './SevenSegment.js';

type Mood = 'smile' | 'worried' | 'cool' | 'dead';

/** `laugh` y `hurt` son solo las del cartel: el boton del tablero no las pone. */
export function Face({ mood }: { mood: Mood | 'laugh' | 'hurt' }) {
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
      ) : mood === 'laugh' ? (
        <path d="M8.5 13.5q3-4.5 6 0M17.5 13.5q3-4.5 6 0" fill="none" stroke="#111" strokeWidth="1.9" strokeLinecap="round" />
      ) : mood === 'hurt' ? (
        <>
          <path d="M7.3 6.8h17.4l2.7 4.2H4.6z" fill="#fff" stroke="#111" strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M19 6.8l-3 4.2" stroke="#111" strokeWidth="1" />
          <path d="M8.5 15l5-2M23.5 15l-5-2" stroke="#111" strokeWidth="1.6" strokeLinecap="round" />
          <g fill="#111">
            <circle cx="11.5" cy="17" r="1.8" />
            <circle cx="20.5" cy="17" r="1.8" />
          </g>
        </>
      ) : (
        <g fill="#111">
          <circle cx="11.5" cy="12.5" r="1.9" />
          <circle cx="20.5" cy="12.5" r="1.9" />
        </g>
      )}
      {mood === 'laugh' ? (
        <path d="M8 17.5h16a8 8 0 0 1-16 0z" fill="#111" />
      ) : mood === 'worried' ? (
        <circle cx="16" cy="21.5" r="2.8" fill="none" stroke="#111" strokeWidth="1.9" />
      ) : (
        <path
          d={mood === 'dead' || mood === 'hurt' ? 'M10.5 23.5q5.5-5 11 0' : 'M9.5 19.5q6.5 6.5 13 0'}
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
  const active = onPlay !== undefined && view.status !== 'won' && view.status !== 'lost';
  const grid = useRef<HTMLDivElement>(null);
  const [pointer, setPointer] = useState(IDLE);
  /** La casilla resaltada con el teclado, o `null` mientras se usa el raton. */
  const [cursor, setCursor] = useState<number | null>(null);
  /** La casilla que pisa el dedo. */
  const [touched, setTouched] = useState<number | null>(null);
  // El estado de verdad del raton: entre dos eventos seguidos puede no haber habido un pintado.
  const state = useRef(IDLE);
  const lastCell = useRef<number | null>(null);
  const mouseAt = useRef('');
  /** Shift con Enter o Espacio sobre un numero, todavia sin soltar. */
  const keyHeld = useRef(false);
  const hold = useRef({ timer: 0, fired: false, touch: false });

  const apply = (step: Step): void => {
    state.current = step.state;
    setPointer(step.state);
    if (step.op !== null && active) onPlay(step.op, step.cell);
  };

  // Se puede soltar en cualquier sitio, tambien fuera del tablero. Y las flechas valen sin haber
  // pulsado antes en el, salvo que el foco este donde ya significan otra cosa.
  const onRelease = (e: globalThis.MouseEvent): void => {
    if (hold.current.touch || (!state.current.left && !state.current.right)) return;
    const button = e.button === 2 ? 'right' : e.button === 0 ? 'left' : null;
    if (button !== null) apply(mouse(state.current, { type: 'up', button }, view));
  };
  const onKey = (e: KeyboardEvent): void => {
    if (!active || e.ctrlKey || e.altKey || e.metaKey) return;
    const target = e.target as Element;
    if (target.closest('input:not([type=checkbox]), textarea, select, [role=menu], .game-over')) return;
    // De pie lo pone el CSS segun la pantalla, asi que se le pregunta a el.
    const turned = grid.current !== null && getComputedStyle(grid.current).gridAutoFlow.startsWith('column');
    const next = moveCursor(cursor ?? lastCell.current, e.key, view, turned);
    if (next !== null) {
      e.preventDefault();
      lastCell.current = next;
      setCursor(next);
      if (keyHeld.current) apply(mouse(state.current, { type: 'move', cell: next }, view));
      grid.current?.focus({ preventScroll: true });
      return;
    }
    // Enter y Espacio son de quien tenga el foco: solo cuentan en el tablero.
    if (!isPressKey(e.key) || target !== grid.current) return;
    // Tambien sin casilla activa: Espacio desplazaria la pagina.
    e.preventDefault();
    if (e.repeat || cursor === null) return;
    const step = pressKey(cursor, e.shiftKey, view);
    keyHeld.current = step.state.around;
    apply(step);
  };
  const onKeyUp = (e: KeyboardEvent): void => {
    if (!isPressKey(e.key) || !keyHeld.current) return;
    keyHeld.current = false;
    apply(releaseKey(state.current, view));
  };
  /** Sin foco no llegaria el aviso de que se solto la tecla. */
  const onBlur = (): void => {
    setCursor(null);
    if (!keyHeld.current) return;
    keyHeld.current = false;
    apply({ state: IDLE, op: null, cell: null });
  };
  const onHold = (cell: number): void => {
    if (active) onPlay('flag', cell);
  };
  const listeners = useRef({ onRelease, onKey, onKeyUp, onHold });
  useEffect(() => {
    listeners.current = { onRelease, onKey, onKeyUp, onHold };
  });
  useEffect(() => {
    const release = (e: globalThis.MouseEvent): void => listeners.current.onRelease(e);
    const key = (e: KeyboardEvent): void => listeners.current.onKey(e);
    const keyUp = (e: KeyboardEvent): void => listeners.current.onKeyUp(e);
    const lift = (): void => {
      window.clearTimeout(hold.current.timer);
      setTouched(null);
    };
    window.addEventListener('mouseup', release);
    window.addEventListener('keydown', key);
    window.addEventListener('keyup', keyUp);
    window.addEventListener('pointerup', lift);
    window.addEventListener('pointercancel', lift);
    return () => {
      lift();
      window.removeEventListener('mouseup', release);
      window.removeEventListener('keydown', key);
      window.removeEventListener('keyup', keyUp);
      window.removeEventListener('pointerup', lift);
      window.removeEventListener('pointercancel', lift);
    };
  }, []);

  const cellOf = (e: MouseEvent): number | null => {
    const el = (e.target as Element).closest<HTMLElement>('[data-cell]');
    return el === null ? null : Number(el.dataset.cell);
  };

  const onPointerDown = (e: PointerEvent): void => {
    window.clearTimeout(hold.current.timer);
    const touch = e.pointerType === 'touch';
    hold.current = { timer: 0, fired: false, touch };
    const cell = cellOf(e);
    if (!touch || cell === null || !active) return;
    setCursor(null);
    setTouched(cell);
    hold.current.timer = window.setTimeout(() => {
      hold.current.fired = true;
      setTouched(null);
      // Con la partida al dia: en carrera el tablero puede haber cambiado mientras tanto.
      listeners.current.onHold(cell);
    }, HOLD_MS);
  };

  /** Solo el dedo: el raton va por sus botones. */
  const onClick = (e: MouseEvent): void => {
    if (!hold.current.touch) return;
    const cell = cellOf(e);
    // El dedo que acaba de poner una bandera no destapa al levantarse.
    if (hold.current.fired) hold.current.fired = false;
    else if (cell !== null && active) onPlay(/\d/.test(view.cells[cell]) ? 'chord' : 'open', cell);
  };

  const onMouseDown = (e: MouseEvent): void => {
    const cell = cellOf(e);
    if (hold.current.touch || cell === null || !active) return;
    if (e.button !== 0 && e.button !== 2) return;
    setCursor(null);
    lastCell.current = cell;
    // En un Mac, Control y clic es el boton derecho, y no siempre avisa al soltarlo.
    if (e.button === 0 && e.ctrlKey) {
      if (!/\d/.test(view.cells[cell])) onPlay('flag', cell);
      return;
    }
    // `buttons` manda: si un boton se solto fuera de la ventana, aqui no se supo.
    const known = { ...state.current, left: state.current.left && (e.buttons & 1) !== 0, right: state.current.right && (e.buttons & 2) !== 0 };
    const button = e.button === 0 ? 'left' : 'right';
    apply(mouse(known, { type: 'down', button, cell }, view));
  };

  const onMouseMove = (e: MouseEvent): void => {
    if (hold.current.touch) return;
    // El navegador repite el evento cuando cambia lo que hay debajo, sin que nadie mueva nada.
    const at = `${e.clientX},${e.clientY}`;
    if (at === mouseAt.current) return;
    mouseAt.current = at;
    const cell = cellOf(e);
    if (cell !== null) lastCell.current = cell;
    if (cursor !== null) setCursor(null);
    const { left, right, cell: before } = state.current;
    if (!left && !right) return;
    if (e.buttons === 0) apply({ state: IDLE, op: null, cell: null });
    else if (cell !== before) apply(mouse(state.current, { type: 'move', cell }, view));
  };

  const onMouseLeave = (): void => {
    if (state.current.left || state.current.right) {
      apply(mouse(state.current, { type: 'move', cell: null }, view));
    }
  };

  const lit = active ? litCells(pointer, view) : new Set<number>();
  if (active && touched !== null) lit.add(touched);
  const pressing = active && (touched !== null || pointer.left);

  const mood: Mood =
    view.status === 'lost'
      ? 'dead'
      : view.status === 'won'
        ? 'cool'
        : pressing
          ? 'worried'
          : 'smile';

  return (
    <div
      className={`sweeper${view.files > view.ranks ? ' wide' : view.ranks > view.files ? ' tall' : ''}`}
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
        ref={grid}
        className={`sweeper-cells${active ? '' : ' static'}${cursor === null ? '' : ' keys'}`}
        tabIndex={onPlay ? 0 : undefined}
        role="group"
        aria-label={t('game.sweeper')}
        onPointerDown={onPointerDown}
        onClick={onClick}
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseLeave={onMouseLeave}
        onContextMenu={(e) => e.preventDefault()}
        onBlur={onBlur}
      >
        {[...view.cells].map((c, cell) => (
          <div
            key={cell}
            data-cell={cell}
            className={[
              'sw',
              c === '#' || c === 'F' ? 'covered' : '',
              c === '#' && lit.has(cell) ? 'pressed' : '',
              c === 'X' ? 'exploded' : '',
              active && cell === cursor ? 'cursor' : '',
            ]
              .filter(Boolean)
              .join(' ')}
            style={c >= '1' && c <= '8' ? { color: numberColor(c) } : undefined}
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
  );
}

/** La columna del tablero en el menu y en la espera. Lo que va debajo mide lo que el tablero. */
export function SweeperStage({
  children,
  overlay,
  ...board
}: SweeperBoardProps & { children?: ReactNode; overlay?: ReactNode }) {
  return (
    <div className="stage sweeper-stage">
      <div className="sweeper-table">
        <div className="sweeper-play">
          <SweeperBoard {...board} />
          {overlay}
        </div>
        <div className="stage-foot">{children}</div>
      </div>
    </div>
  );
}
