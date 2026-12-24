import { useEffect, useRef, type MouseEvent, type ReactNode } from 'react';
import { create } from 'zustand';
import { useT } from '../lang.js';
import { useGame, type Screen } from '../store.js';
import { LangToggle } from './LangToggle.js';
import { ThemeSwitch } from './ThemeSwitch.js';

/** El cajon del riel en un telefono. En escritorio el riel esta siempre a la vista. */
const useDrawer = create<{ open: boolean; setOpen: (open: boolean) => void }>((set) => ({
  open: false,
  setOpen: (open) => set({ open }),
}));

/** La sala de espera y la carrera no tienen cajon que abrir. */
export const hasDrawer = (screen: Screen): boolean => screen === 'menu' || screen === 'game';

/** La hamburguesa de la cabecera. */
export function RailToggle() {
  const { t } = useT();
  const { open, setOpen } = useDrawer();
  const screen = useGame((s) => s.screen);
  if (!hasDrawer(screen)) return null;
  return (
    <button
      type="button"
      className="rail-toggle"
      aria-label={t('rail.open')}
      aria-expanded={open}
      aria-controls="rail"
      onClick={() => setOpen(true)}
    >
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <path d="M2 5h16M2 10h16M2 15h16" stroke="currentColor" strokeWidth="2" />
      </svg>
    </button>
  );
}

/**
 * La columna de la derecha. En estrecho es un cajon que entra desde ese mismo lado (AC-1102 de
 * 004). Lo que lleva `data-closes` cierra el cajon al pulsarlo: su efecto se ve en el tablero.
 */
export function Rail({ children }: { children: ReactNode }) {
  const { t } = useT();
  const { open, setOpen } = useDrawer();
  const closeButton = useRef<HTMLButtonElement>(null);

  // Cambiar de pantalla cierra el cajon.
  useEffect(() => () => setOpen(false), [setOpen]);

  useEffect(() => {
    if (!open) return;
    closeButton.current?.focus();
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.querySelector<HTMLElement>('.rail-toggle')?.focus();
    };
  }, [open, setOpen]);

  const onClick = (e: MouseEvent): void => {
    if ((e.target as Element).closest('[data-closes]')) setOpen(false);
  };

  return (
    <>
      <div className={`rail-backdrop${open ? ' open' : ''}`} onClick={() => setOpen(false)} />
      <aside id="rail" className={`rail${open ? ' open' : ''}`} onClick={onClick}>
        <div className="rail-head">
          <ThemeSwitch />
          <LangToggle />
          <button ref={closeButton} type="button" className="rail-close" data-closes aria-label={t('rail.close')}>
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d="M4 4l12 12M16 4L4 16" stroke="currentColor" strokeWidth="2" />
            </svg>
          </button>
        </div>
        {children}
      </aside>
    </>
  );
}
