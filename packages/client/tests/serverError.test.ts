/**
 * Los errores del servidor se traducen por su codigo; sin codigo (servidor viejo) o con uno
 * desconocido se muestra el texto escrito. Funcion pura: se prueba sin el store.
 */
import { describe, expect, it } from 'vitest';
import { ERROR_CODES } from '@cm/engine';
import { serverError } from '../src/serverError.js';
import { translate } from '../src/i18n.js';

describe('serverError', () => {
  it('traduce un codigo conocido a los dos idiomas', () => {
    const text = serverError('La sala ya esta completa', 'room-full');
    expect(translate('es', text)).toBe('La sala ya esta completa');
    expect(translate('en', text)).toBe('The room is already full');
  });

  it('pluraliza la espera de tablas con n', () => {
    expect(translate('es', serverError('x', 'draw-cooldown', 5))).toBe(
      'Faltan 5 jugadas para volver a ofrecer tablas',
    );
    expect(translate('en', serverError('x', 'draw-cooldown', 1))).toBe(
      '1 move left before you can offer a draw again',
    );
    expect(translate('en', serverError('x', 'draw-cooldown', 3))).toBe(
      '3 moves left before you can offer a draw again',
    );
  });

  it('sin codigo o con uno desconocido cae al texto del servidor', () => {
    expect(serverError('Texto viejo')).toEqual({ raw: 'Texto viejo' });
    expect(serverError('Texto', 'codigo-futuro')).toEqual({ raw: 'Texto' });
    expect(serverError('Faltan 3 jugadas', 'draw-cooldown')).toEqual({ raw: 'Faltan 3 jugadas' });
  });

  it('todos los codigos del protocolo tienen traduccion en es y en', () => {
    for (const code of ERROR_CODES) {
      for (const lang of ['es', 'en'] as const) {
        const out = translate(lang, serverError('raw', code, 2));
        expect(out).not.toBe('raw');
        expect(out).not.toMatch(/srv\./);
      }
    }
  });
});
