import { useMemo } from 'react';
import { create } from 'zustand';
import { resolveLang, translate, type Key, type Lang, type Params, type Text } from './i18n.js';

const STORAGE_KEY = 'cm-lang';

/**
 * Store aparte del de la partida: el idioma es una preferencia del navegador, no parte de lo
 * que se juega. Cambiarlo no toca la partida en curso: solo vuelve a pintar los textos.
 */
interface LangState {
  lang: Lang;
  setLang: (lang: Lang) => void;
  toggleLang: () => void;
}

const initialLang = (): Lang => {
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(STORAGE_KEY);
  } catch {
    /* modo privado: se usa el idioma del navegador */
  }
  const nav = typeof navigator === 'undefined' ? undefined : navigator.language;
  return resolveLang(saved, nav);
};

/** Lo lee la accesibilidad (lectores de pantalla, traductor del navegador). */
const applyToDocument = (lang: Lang): void => {
  if (typeof document !== 'undefined') document.documentElement.lang = lang;
};

export const useLang = create<LangState>((set, get) => {
  const lang = initialLang();
  applyToDocument(lang);

  const setLang = (next: Lang): void => {
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* modo privado: el ajuste no sobrevive a la recarga, no es grave */
    }
    applyToDocument(next);
    set({ lang: next });
  };

  return {
    lang,
    setLang,
    toggleLang: () => setLang(get().lang === 'es' ? 'en' : 'es'),
  };
});

export type Translator = (input: Key | Text, params?: Params) => string;

/**
 * El traductor del idioma activo. Suscribe al componente al idioma: al cambiarlo, vuelve a
 * pintar. Cualquier componente que muestre texto lo usa, no importa si el texto viene de una
 * clave propia o de un `Text` devuelto por un modulo sin React.
 */
export function useT(): { t: Translator; lang: Lang } {
  const lang = useLang((s) => s.lang);
  return useMemo(() => ({ t: (input, params) => translate(lang, input, params), lang }), [lang]);
}
