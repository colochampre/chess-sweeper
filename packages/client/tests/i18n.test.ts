/**
 * El modulo de textos es puro: se prueba sin navegador. Que el ingles tenga las mismas claves
 * que el espanol lo garantiza el compilador (`Record<Key, string>`); aqui se comprueba lo que
 * el compilador no ve: que los dos idiomas usen los mismos marcadores y que plurales y
 * eleccion de idioma se comporten.
 */
import { describe, expect, it } from 'vitest';
import { drawButton } from '../src/online.js';
import { keysOf, rawTemplate, resolveLang, translate, type Key, type Lang } from '../src/i18n.js';

const placeholders = (lang: Lang, key: Key): string[] =>
  [...rawTemplate(lang, key).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('i18n', () => {
  it('los dos idiomas tienen las mismas claves y los mismos marcadores', () => {
    expect(keysOf('en').sort()).toEqual(keysOf('es').sort());
    for (const key of keysOf('es') as Key[]) {
      expect(placeholders('en', key), key).toEqual(placeholders('es', key));
      expect(rawTemplate('en', key).trim(), key).not.toBe('');
    }
  });

  it('interpola parametros y deja intacto el marcador que no recibe', () => {
    expect(translate('es', 'hud.waitingSecs', { secs: 7 })).toBe('Esperando al rival… 7s');
    expect(translate('en', 'hud.waitingSecs', { secs: 7 })).toBe('Waiting for the opponent… 7s');
    expect(translate('en', 'hud.waitingSecs')).toContain('{secs}');
  });

  it('pluraliza segun el idioma', () => {
    const wait = (lang: Lang, n: number) => translate(lang, { plural: 'draw.wait', n });
    expect(wait('es', 1)).toBe('Tablas en 1 jugada');
    expect(wait('es', 5)).toBe('Tablas en 5 jugadas');
    expect(wait('en', 1)).toBe('Draw in 1 move');
    expect(wait('en', 5)).toBe('Draw in 5 moves');
  });

  it('el texto crudo del servidor no se traduce', () => {
    expect(translate('en', { raw: 'La sala esta completa.' })).toBe('La sala esta completa.');
  });

  it('el boton de tablas cambia de idioma sin recalcular la decision', () => {
    const button = drawButton({
      mode: 'online',
      status: 'playing',
      mine: false,
      theirs: false,
      movesLeft: 3,
      yourTurn: false,
      armed: false,
    });
    if (button === null) throw new Error('se esperaba un boton');
    expect(translate('es', button.label)).toBe('Tablas en 3 jugadas');
    expect(translate('en', button.label)).toBe('Draw in 3 moves');
  });

  describe('resolveLang', () => {
    it('lo guardado manda sobre el navegador', () => {
      expect(resolveLang('en', 'es-AR')).toBe('en');
      expect(resolveLang('es', 'en-US')).toBe('es');
    });

    it('sin nada guardado, un navegador en espanol da espanol y el resto ingles', () => {
      expect(resolveLang(null, 'es-AR')).toBe('es');
      expect(resolveLang(null, 'ES')).toBe('es');
      expect(resolveLang(null, 'en-US')).toBe('en');
      expect(resolveLang(null, 'fr-FR')).toBe('en');
      expect(resolveLang(null, undefined)).toBe('en');
    });

    it('un valor guardado que no es un idioma se ignora', () => {
      expect(resolveLang('de', 'es-ES')).toBe('es');
      expect(resolveLang('', 'en-GB')).toBe('en');
    });
  });
});
