import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { useT } from '../lang.js';
import type { Key, Text } from '../i18n.js';

export interface PickerOption<T extends string> {
  value: T;
  /** `Text` si lleva parametros. */
  title: Key | Text;
  hint?: Key;
  icon?: ReactNode;
  /** Segunda linea ya pintada, para lo que no es un texto. */
  detail?: ReactNode;
}

export interface PickerProps<T extends string> {
  options: readonly PickerOption<T>[];
  value: T;
  onPick: (value: T) => void;
  /** El nombre accesible del boton, que no ensena texto. */
  label: string;
  className: string;
}

/**
 * Un boton que despliega opciones excluyentes: el juego y el tema, con el icono de lo elegido, y el
 * nivel en el cartel del buscaminas, solo con la flecha. Como en cualquier menu de este tipo:
 * flechas para moverse, Escape para cerrar y el foco de vuelta en el boton.
 */
export function Picker<T extends string>({ options, value, onPick, label, className }: PickerProps<T>) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const items = useRef<(HTMLButtonElement | null)[]>([]);
  const current = options.find((o) => o.value === value);

  useEffect(() => {
    if (!open) return;
    items.current[options.findIndex((o) => o.value === value)]?.focus();
    const onOutside = (e: PointerEvent): void => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onOutside);
    return () => document.removeEventListener('pointerdown', onOutside);
    // Solo al abrir: elegir otra opcion cierra el menu, no lo recoloca.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const close = (): void => {
    setOpen(false);
    button.current?.focus();
  };

  const onKeyDown = (e: KeyboardEvent): void => {
    if (!open) return;
    if (e.key === 'Escape') {
      // Dentro del cajon, Escape cierra primero el menu y no las dos cosas.
      e.stopPropagation();
      return close();
    }
    if (e.key === 'Tab') return setOpen(false);
    const at = items.current.findIndex((el) => el === document.activeElement);
    const next = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: options.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    items.current[(next + options.length) % options.length]?.focus();
  };

  return (
    <div className={`picker ${className}`} ref={root} onKeyDown={onKeyDown}>
      <button
        ref={button}
        type="button"
        className="picker-button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        title={label}
        onClick={() => setOpen(!open)}
      >
        {current?.icon}
        <span className="caret" aria-hidden="true" />
      </button>
      <div className={`picker-menu${open ? ' open' : ''}`} role="menu">
        {options.map((o, i) => (
          <button
            key={o.value}
            ref={(el) => {
              items.current[i] = el;
            }}
            type="button"
            role="menuitemradio"
            aria-checked={o.value === value}
            tabIndex={-1}
            className={o.value === value ? 'active' : undefined}
            onClick={() => {
              close();
              onPick(o.value);
            }}
          >
            {o.icon}
            <span>
              <strong>{t(o.title)}</strong>
              {o.hint !== undefined && <small>{t(o.hint)}</small>}
              {o.detail}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
