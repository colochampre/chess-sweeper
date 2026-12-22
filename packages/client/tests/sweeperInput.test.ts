/** 006 FR-7: los controles del buscaminas, sin navegador. */
import { describe, expect, it } from 'vitest';
import type { SweeperOp } from '@cm/engine';
import {
  DOUBLE_MS,
  HOLD_MS,
  IDLE,
  litCells,
  mouse,
  moveCursor,
  pressKey,
  releaseKey,
  type MouseInput,
  type Pointer,
} from '../src/sweeperInput.js';

// 3x3: la esquina 0 y la 8 estan tapadas, la 2 lleva bandera, el centro es un 1.
const view = { files: 3, ranks: 3, cells: '#1F111#1#' };

const run = (inputs: MouseInput[], from: Pointer = IDLE) => {
  let state = from;
  const ops: [SweeperOp, number][] = [];
  for (const input of inputs) {
    const step = mouse(state, input, view);
    state = step.state;
    if (step.op) ops.push([step.op, step.cell]);
  }
  return { state, ops };
};
const down = (button: 'left' | 'right', cell: number, at = 0): MouseInput => ({ type: 'down', button, cell, at });
const up = (button: 'left' | 'right', at = 0): MouseInput => ({ type: 'up', button, at });
const move = (cell: number | null): MouseInput => ({ type: 'move', cell });

describe('006 FR-7 controles', () => {
  it('AC-701: la bandera con el dedo pide menos de lo que dura un toque largo del sistema', () => {
    expect(HOLD_MS).toBeGreaterThanOrEqual(200);
    expect(HOLD_MS).toBeLessThanOrEqual(250);
  });

  it('AC-702: el izquierdo destapa al soltar, donde se suelte', () => {
    expect(run([down('left', 0)]).ops).toEqual([]);
    expect(run([down('left', 0), up('left')]).ops).toEqual([['open', 0]]);
    expect(run([down('left', 0), move(8), up('left')]).ops).toEqual([['open', 8]]);
    expect(run([down('left', 0), move(null), up('left')]).ops).toEqual([]);
    expect(run([down('left', 2), up('left')]).ops).toEqual([]);
  });

  it('AC-702: el derecho pone o quita la bandera al pulsar, y no en un numero', () => {
    expect(run([down('right', 0), up('right')]).ops).toEqual([['flag', 0]]);
    expect(run([down('right', 2), up('right')]).ops).toEqual([['flag', 2]]);
    expect(run([down('right', 4), up('right')]).ops).toEqual([]);
  });

  it('AC-703: un clic en un numero no destapa nada; dos seguidos en el mismo, si', () => {
    const click = (cell: number, at: number) => [down('left', cell, at), up('left', at + 50)];
    expect(run(click(4, 0)).ops).toEqual([]);
    expect(run([...click(4, 0), ...click(4, 200)]).ops).toEqual([['chord', 4]]);
    expect(run([...click(4, 0), ...click(4, DOUBLE_MS + 60)]).ops).toEqual([]);
    expect(run([...click(4, 0), ...click(3, 200)]).ops).toEqual([]);
    // El tercero no es otro doble clic.
    expect(run([...click(4, 0), ...click(4, 200), ...click(4, 400)]).ops).toEqual([['chord', 4]]);
  });

  it('AC-703: los dos botones a la vez destapan alrededor al soltar el primero, una vez', () => {
    for (const [a, b] of [['left', 'right'], ['right', 'left']] as const) {
      expect(run([down(a, 4), down(b, 4), up(a), up(b)]).ops).toEqual([['chord', 4]]);
      expect(run([down(a, 4), down(b, 4), up(b), up(a)]).ops).toEqual([['chord', 4]]);
    }
    // Izquierdo ya pulsado sobre una tapada: el derecho no pone bandera, y soltar no la destapa.
    expect(run([down('left', 0), down('right', 0), up('right'), up('left')]).ops).toEqual([]);
  });

  it('AC-704: se iluminan las tapadas de alrededor, sin las que llevan bandera', () => {
    expect([...litCells(run([down('left', 0)]).state, view)]).toEqual([0]);
    expect([...litCells(run([down('left', 4)]).state, view)]).toEqual([]);
    const both = run([down('left', 4), down('right', 4)]);
    expect([...litCells(both.state, view)].sort()).toEqual([0, 6, 8]);
    expect([...litCells(run([move(0)], both.state).state, view)]).toEqual([0]);
    expect(litCells(run([up('left')], both.state).state, view).size).toBe(0);
  });

  it('AC-705: las flechas recorren el tablero y se paran en el borde', () => {
    expect(['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].map((k) => moveCursor(4, k, view))).toEqual([5, 7, 3, 1]);
    expect(['ArrowRight', 'ArrowDown'].map((k) => moveCursor(8, k, view))).toEqual([8, 8]);
    expect(['ArrowLeft', 'ArrowUp'].map((k) => moveCursor(0, k, view))).toEqual([0, 0]);
    // Sin casilla de partida, o con una que ya no existe, se empieza por el centro.
    expect(moveCursor(null, 'ArrowUp', view)).toBe(4);
    expect(moveCursor(99, 'ArrowUp', view)).toBe(4);
    expect(moveCursor(4, 'a', view)).toBeNull();
  });

  it('AC-705: Enter destapa y Shift+Enter marca', () => {
    expect(pressKey(0, false, view)).toMatchObject({ op: 'open', cell: 0 });
    expect(pressKey(0, true, view)).toMatchObject({ op: 'flag', cell: 0 });
    expect(pressKey(2, true, view)).toMatchObject({ op: 'flag', cell: 2 });
    // Ni una bandera ni un numero responden a Enter solo.
    expect(pressKey(2, false, view).op).toBeNull();
    expect(pressKey(4, false, view)).toEqual({ state: IDLE, op: null, cell: 4 });
  });

  it('AC-706: Shift+Enter en un numero ilumina alrededor, y al soltar lo destapa', () => {
    const held = pressKey(4, true, view);
    expect(held.op).toBeNull();
    expect([...litCells(held.state, view)].sort()).toEqual([0, 6, 8]);
    expect(releaseKey(held.state, view)).toEqual({ state: IDLE, op: 'chord', cell: 4 });
  });
});
