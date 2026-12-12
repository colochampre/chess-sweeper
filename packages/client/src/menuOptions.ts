import type { Difficulty, TimeControl } from '@cm/engine';
import type { Key } from './i18n.js';

export type Mode = 'hotseat' | 'bot' | 'online';

/**
 * Las listas del menu y lo que viene marcado en cada una.
 *
 * El defecto es una constante con nombre y NO "el primero del array" (AC-402). Atados,
 * reordenar una lista —que es maquetado— cambiaba lo que se ofrece —que es producto— sin que
 * nada lo dijese. Es como el defecto del reloj se movio de "Sin reloj" a 10+5 sin que ningun
 * test se enterase.
 */
export interface Option<T> {
  value: T;
  /** Clave de texto: se traduce al pintar, para que la lista no dependa del idioma. */
  label: Key;
  hint?: Key;
}

/**
 * Las opciones de tiempo no se traducen a proposito: "5m" y "1h" se escriben igual en los dos
 * idiomas, asi que no hay clave que mantener.
 */
export interface LiteralOption<T> {
  value: T;
  label: string;
}

export const MODES: Option<Mode>[] = [
  { value: 'online', label: 'mode.online', hint: 'mode.online.hint' },
  { value: 'bot', label: 'mode.bot', hint: 'mode.bot.hint' },
  { value: 'hotseat', label: 'mode.hotseat', hint: 'mode.hotseat.hint' },
];

/**
 * De la mas corta a la mas larga. Jugar SIN reloj ya no es una de estas: es la casilla que
 * enciende o apaga el reloj entero (AC-401). Puesta entre los botones, elegirla borraba de
 * paso el control que tenias elegido; como casilla, apagar y volver a encender lo recuerda.
 *
 * Son controles SIN incremento a proposito. La etiqueta dice "10m" y tiene que ser cierta:
 * con 10+5 sumarias cinco segundos por jugada y una partida de "10m" duraria bastante mas
 * (AC-404). Abreviadas para que los cinco botones entren en una fila sin partirse. El que quiera incremento pide una sala por codigo; el conjunto del motor los
 * sigue teniendo todos.
 *
 * Que el menu proponga 10+0 no cambia lo que asume el servidor: un `create` sin control de
 * tiempo sigue creando una sala sin reloj (AC-403, y AC-1401 de 003).
 */
export const TIME_OPTIONS: LiteralOption<TimeControl>[] = [
  { value: '5+0', label: '5m' },
  { value: '10+0', label: '10m' },
  { value: '15+0', label: '15m' },
  { value: '30+0', label: '30m' },
  { value: '60+0', label: '1h' },
];

/**
 * Sin ayuda escrita: la densidad se ve en el tablero del menu, que se espesa al subirla
 * (AC-106). Un porcentaje al lado de eso dice dos veces lo mismo, y peor.
 */
export const DIFFICULTIES: Option<Difficulty>[] = [
  { value: 'easy', label: 'difficulty.easy' },
  { value: 'normal', label: 'difficulty.normal' },
  { value: 'hard', label: 'difficulty.hard' },
];

export const DEFAULT_MODE: Mode = 'online';
export const DEFAULT_TIME_CONTROL: TimeControl = '10+0';
/** Se juega con reloj salvo que se apague: es lo que propone el menu, no lo que asume el cable. */
export const DEFAULT_CLOCK_ON = true;
export const DEFAULT_DIFFICULTY: Difficulty = 'normal';
export const DEFAULT_BOT_LEVEL: Difficulty = 'normal';
/**
 * Al azar por defecto: en online el color se negocia con el rival, y elegir blancas de
 * entrada da la primera jugada a quien monta la sala sin que nadie lo haya acordado.
 */
export const DEFAULT_COLOR = 'random' as const;
