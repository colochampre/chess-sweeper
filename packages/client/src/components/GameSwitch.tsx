import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useT } from '../lang.js';
import { useGame } from '../store.js';
import { GAMES, gameOption } from '../games.js';

/**
 * El icono del titulo, que ademas elige el juego (AC-101 de 006). Dibuja el del juego puesto y
 * despliega los tres. El patron es el de un menu de opciones excluyentes: flechas para moverse,
 * Escape para cerrar y el foco de vuelta en el boton.
 */
export function GameSwitch() {
  const { t } = useT();
  const game = useGame((s) => s.game);
  const chooseGame = useGame((s) => s.chooseGame);
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const items = useRef<(HTMLButtonElement | null)[]>([]);
  const current = gameOption(game);
  const label = t('game.pick', { game: t(current.title) });

  useEffect(() => {
    if (!open) return;
    items.current[GAMES.findIndex((g) => g.value === game)]?.focus();
    const onOutside = (e: PointerEvent): void => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onOutside);
    return () => document.removeEventListener('pointerdown', onOutside);
    // Solo al abrir: elegir otro juego cierra el menu, no lo recoloca.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const close = (): void => {
    setOpen(false);
    button.current?.focus();
  };

  const onKeyDown = (e: KeyboardEvent): void => {
    if (!open) return;
    if (e.key === 'Escape') return close();
    if (e.key === 'Tab') return setOpen(false);
    const at = items.current.findIndex((el) => el === document.activeElement);
    const next = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: GAMES.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    items.current[(next + GAMES.length) % GAMES.length]?.focus();
  };

  return (
    <div className="game-switch" ref={root} onKeyDown={onKeyDown}>
      <button
        ref={button}
        type="button"
        className="game-switch-button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        title={label}
        onClick={() => setOpen(!open)}
      >
        <img src={current.icon} alt="" />
        <span className="caret" aria-hidden="true" />
      </button>
      {open && (
        <div className="game-switch-menu" role="menu">
          {GAMES.map((g, i) => (
            <button
              key={g.value}
              ref={(el) => {
                items.current[i] = el;
              }}
              type="button"
              role="menuitemradio"
              aria-checked={g.value === game}
              tabIndex={-1}
              className={g.value === game ? 'active' : undefined}
              onClick={() => {
                close();
                chooseGame(g.value);
              }}
            >
              <img src={g.icon} alt="" />
              <span>
                <strong>{t(g.title)}</strong>
                <small>{t(g.hint)}</small>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
