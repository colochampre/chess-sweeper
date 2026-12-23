/** 001 AC-905 en la interfaz: los numeros llegan con la vista nueva, no antes. */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { legalMoves } from '@cm/engine';
import { useGame } from '../src/store.js';

const initial = useGame.getState();
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('window', globalThis);
  useGame.setState(initial, true);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('AC-905: durante la animacion toda casilla que se destapa ya muestra su numero', async () => {
  let uncovered = 0;
  for (let seed = 1; seed <= 6; seed++) {
    useGame.getState().startLocal({
      mode: 'hotseat', difficulty: 'hard', botLevel: 'easy', humanColor: 'w', boardSize: 8, seed,
    });
    const start = useGame.getState().revealed.filter(Boolean).length;
    const stop = useGame.subscribe((s) => {
      s.revealed.forEach((seen, sq) => {
        if (seen) expect(s.adjacency[sq], `casilla ${sq}`).not.toBeNull();
      });
    });

    for (let ply = 0; ply < 8; ply++) {
      const { engine } = useGame.getState();
      if (engine === null || engine.status !== 'playing') break;
      const moves = legalMoves(engine, engine.turn);
      const move = moves[(seed * 31 + ply * 17) % moves.length];
      useGame.getState().clickSquare(move.from);
      useGame.getState().clickSquare(move.to);
      await vi.advanceTimersByTimeAsync(10_000);
      expect(useGame.getState().animating).toBe(false);
    }
    stop();
    uncovered += useGame.getState().revealed.filter(Boolean).length - start;
  }
  expect(uncovered).toBeGreaterThan(0); // si no se destapo nada, no se probo nada
});
