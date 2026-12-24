import { create } from 'zustand';
import type { Key } from './i18n.js';

interface ColorThemeOption {
  value: string;
  title: Key;
  icon: string;
}

/**
 * Los temas que se pueden elegir (FR-12 de 004). Cada uno es una entrada aqui y un bloque en
 * `themes.css` con el mismo nombre; el desplegable y lo guardado salen de esta lista.
 */
export const COLOR_THEMES = [
  { value: 'dark', title: 'theme.dark', icon: '/assets/icons/moon.svg' },
  { value: 'light', title: 'theme.light', icon: '/assets/icons/sun.svg' },
] as const satisfies readonly ColorThemeOption[];

export type ColorTheme = (typeof COLOR_THEMES)[number]['value'];

export const DEFAULT_COLOR_THEME: ColorTheme = 'dark';

/** Lo guardado pudo escribirlo otra version, con un tema que ya no esta. */
export const resolveColorTheme = (saved: unknown): ColorTheme =>
  COLOR_THEMES.find((o) => o.value === saved)?.value ?? DEFAULT_COLOR_THEME;

/** La misma clave que lee `index.html` antes del primer pintado (AC-1303). */
const STORAGE_KEY = 'cm-theme';

const loadColorTheme = (): ColorTheme => {
  try {
    return resolveColorTheme(localStorage.getItem(STORAGE_KEY));
  } catch {
    return DEFAULT_COLOR_THEME;
  }
};

const applyToDocument = (theme: ColorTheme): void => {
  if (typeof document !== 'undefined') document.documentElement.dataset.theme = theme;
};

interface ColorThemeState {
  theme: ColorTheme;
  setTheme: (theme: ColorTheme) => void;
}

/** Aparte del store de la partida, como el idioma: es una preferencia del navegador. */
export const useColorTheme = create<ColorThemeState>((set) => {
  const theme = loadColorTheme();
  applyToDocument(theme);

  return {
    theme,
    setTheme: (next) => {
      try {
        localStorage.setItem(STORAGE_KEY, next);
      } catch {
        /* modo privado: la eleccion no sobrevive a la recarga */
      }
      applyToDocument(next);
      set({ theme: next });
    },
  };
});
