/**
 * Traduce un error del servidor a un `Text`. Pura, para poder probarla sin el store.
 *
 * El codigo manda; `message` (siempre en espanol) solo se muestra si no hay codigo o no lo
 * conocemos: un servidor viejo no lo manda, y uno mas nuevo puede mandar uno que este
 * cliente aun no tiene.
 */
import { isErrorCode, type ErrorCode } from '@cm/engine';
import type { Text } from './i18n.js';

/** Codigos con un unico texto; `draw-cooldown` es plural y se trata aparte. */
type PlainCode = Exclude<ErrorCode, 'draw-cooldown'>;

export function serverError(message: string, code?: unknown, n?: unknown): Text {
  if (!isErrorCode(code)) return { raw: message };
  if (code === 'draw-cooldown') {
    return typeof n === 'number' ? { plural: 'srv.draw-cooldown', n } : { raw: message };
  }
  // Si falta la traduccion de un codigo, esta asignacion deja de compilar.
  const key: `srv.${PlainCode}` = `srv.${code}`;
  return { key };
}
