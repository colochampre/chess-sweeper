import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const read = (path: string): string => readFileSync(new URL(path, import.meta.url), 'utf8');

describe('004 FR-7 el tablero desde las negras', () => {
  it('AC-709: lo que se dibuja en una casilla se endereza al girar el tablero', () => {
    const css = read('../src/styles.css');
    const marks = [...read('../src/components/BoardView.tsx').matchAll(/<img className="(\w+)"/g)].map((m) => m[1]);
    expect(marks.sort()).toEqual(['flag', 'mine']);
    // El tablero gira entero: la que falte en esta regla se ve del reves.
    const upright = css.match(/((?:\.board\.flipped [^{},]+,\s*)+\.board\.flipped [^{},]+)\{\s*transform: rotate\(180deg\)/)?.[1] ?? '';
    for (const mark of marks) expect(upright).toContain(`.cell > .${mark}`);
  });
});
