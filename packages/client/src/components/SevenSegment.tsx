import { litSegments, toDigits } from '../sevenSegment.js';

/** Cada segmento es un hexagono alargado, como en una pantalla de verdad. */
const SEGMENTS: Record<string, string> = {
  a: '3,1 17,1 14,4 6,4',
  b: '18,2 18,16 17,17 15,15 15,5',
  c: '18,20 18,34 15,31 15,21 17,19',
  d: '3,35 17,35 14,32 6,32',
  e: '2,20 2,34 5,31 5,21 3,19',
  f: '2,2 2,16 3,17 5,15 5,5',
  g: '4,18 6,16.4 14,16.4 16,18 14,19.6 6,19.6',
};

/** Contador de tres cifras de siete segmentos (AC-401 de 006). */
export function SevenSegment({ value, label }: { value: number; label: string }) {
  const digits = toDigits(value);
  return (
    <div className="seven" role="img" aria-label={`${label}: ${Number(digits)}`} title={label}>
      {[...digits].map((char, i) => (
        <svg key={i} viewBox="0 0 20 36" aria-hidden="true" focusable="false">
          {Object.entries(SEGMENTS).map(([name, points]) => (
            <polygon
              key={name}
              points={points}
              className={litSegments(char).includes(name) ? 'lit' : undefined}
            />
          ))}
        </svg>
      ))}
    </div>
  );
}
