/**
 * El store del idioma se crea al importar el modulo y lee `localStorage`, `navigator` y
 * `document` en ese momento. Por eso cada prueba prepara esos globales y vuelve a importar el
 * modulo desde cero: asi se prueba el arranque real, no un estado que dejo la prueba anterior.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

let storage: Map<string, string>;
let docEl: { lang: string };

const stubBrowser = (navLang: string, saved?: string): void => {
  storage = new Map(saved ? [['cm-lang', saved]] : []);
  docEl = { lang: '' };
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => storage.get(k) ?? null,
    setItem: (k: string, v: string) => void storage.set(k, v),
  });
  vi.stubGlobal('navigator', { language: navLang });
  vi.stubGlobal('document', { documentElement: docEl });
};

const loadStore = async () => {
  vi.resetModules();
  return (await import('../src/lang.js')).useLang;
};

describe('useLang', () => {
  beforeEach(() => stubBrowser('en-US'));
  afterEach(() => vi.unstubAllGlobals());

  it('sin nada guardado toma el idioma del navegador y lo marca en el documento', async () => {
    stubBrowser('es-AR');
    const useLang = await loadStore();
    expect(useLang.getState().lang).toBe('es');
    expect(docEl.lang).toBe('es');
  });

  it('lo guardado manda sobre el idioma del navegador', async () => {
    stubBrowser('es-AR', 'en');
    const useLang = await loadStore();
    expect(useLang.getState().lang).toBe('en');
    expect(docEl.lang).toBe('en');
  });

  it('alternar cambia el idioma, lo guarda y actualiza el documento', async () => {
    const useLang = await loadStore();
    expect(useLang.getState().lang).toBe('en');

    useLang.getState().toggleLang();
    expect(useLang.getState().lang).toBe('es');
    expect(storage.get('cm-lang')).toBe('es');
    expect(docEl.lang).toBe('es');

    useLang.getState().toggleLang();
    expect(useLang.getState().lang).toBe('en');
    expect(storage.get('cm-lang')).toBe('en');
  });

  it('si el almacenamiento falla, el cambio de idioma igual se aplica', async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('denied');
      },
    });
    const useLang = await loadStore();
    expect(useLang.getState().lang).toBe('en');
    useLang.getState().setLang('es');
    expect(useLang.getState().lang).toBe('es');
    expect(docEl.lang).toBe('es');
  });
});
