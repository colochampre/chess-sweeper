/** 006 FR-2: la maquina jugando al ajedrez sin minas. */
import { describe, expect, it } from 'vitest';
import { applyMove, classicConfig, createGame, legalMoves, toView } from '@cm/engine';
import { CLASSIC_VARIETY, chooseMove } from '@cm/ai';

const opening = () => toView(createGame(classicConfig()), 'w');

describe('006 FR-2 la maquina en ajedrez', () => {
  it('AC-204: con semillas distintas no abre siempre igual', () => {
    const openings = new Set(
      Array.from({ length: 12 }, (_, seed) => {
        const move = chooseMove(opening(), { level: 'normal', seed: seed * 7919, variety: CLASSIC_VARIETY });
        return `${move?.from}-${move?.to}`;
      }),
    );
    expect(openings.size).toBeGreaterThan(1);
    // Dos jugadas pueden intercambiarse si difieren en menos de dos veces la variedad.
    expect(2 * CLASSIC_VARIETY).toBeLessThan(50);
  });

  it('AC-204: la variedad no le hace dejar pasar un mate en una', () => {
    let game = createGame(classicConfig());
    for (const [from, to] of [[13, 21], [52, 36], [14, 30]]) game = applyMove(game, { from, to }).state;
    for (let seed = 0; seed < 5; seed++) {
      const move = chooseMove(toView(game, 'b'), { level: 'normal', seed, variety: CLASSIC_VARIETY });
      expect(move).toMatchObject({ from: 59, to: 31 }); // Dh4 mate
    }
  });

  it('AC-201: elige jugadas legales en los tres niveles', () => {
    const game = createGame(classicConfig());
    for (const level of ['easy', 'normal', 'hard'] as const) {
      const move = chooseMove(toView(game, 'w'), { level, variety: CLASSIC_VARIETY });
      expect(legalMoves(game).some((m) => m.from === move?.from && m.to === move?.to)).toBe(true);
    }
  });
});
