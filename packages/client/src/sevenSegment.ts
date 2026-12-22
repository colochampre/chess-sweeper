/** Los numeros de siete segmentos del contador y el cronometro, sin React. */

/**
 * Segmentos encendidos de cada caracter, en el orden de siempre: a arriba, b y c a la derecha,
 * d abajo, e y f a la izquierda, g en medio.
 */
const LIT: Record<string, string> = {
  '0': 'abcdef',
  '1': 'bc',
  '2': 'abdeg',
  '3': 'abcdg',
  '4': 'bcfg',
  '5': 'acdfg',
  '6': 'acdefg',
  '7': 'abc',
  '8': 'abcdefg',
  '9': 'abcdfg',
  '-': 'g',
  // Los dos puntos y el punto del reloj: no son cifras y llevan su propio dibujo.
  ':': 'p',
  '.': 'p',
};

export const litSegments = (char: string): string => LIT[char] ?? '';

/** Tres cifras siempre, con el tope puesto en lo que cabe: de -99 a 999 (AC-402 de 006). */
export function toDigits(value: number): string {
  const n = Math.max(-99, Math.min(999, Math.trunc(value)));
  return n < 0 ? `-${String(-n).padStart(2, '0')}` : String(n).padStart(3, '0');
}
