/** 006 FR-4 y FR-5 en la interfaz, sin navegador. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRace, raceViewFor, setRaceReady, takeRaceSeat, type RaceView } from '@cm/engine';
import { litSegments, toDigits } from '../src/sevenSegment.js';
import { formatClock } from '../src/online.js';
import { elapsedSeconds, useSweeper } from '../src/sweeperStore.js';
import { canPeek, canSweep, countdownNumber, isRaceLive, phaseNow, raceStatus, readyLabel } from '../src/race.js';

const T0 = 1_000_000;

describe('006 FR-4 individual', () => {
  beforeEach(() => useSweeper.getState().setLevel('beginner'));

  it('AC-401/AC-402: tres cifras siempre, con tope por los dos lados', () => {
    expect([7, 40, 999, 1000, 0, -5, -99, -150].map(toDigits)).toEqual([
      '007', '040', '999', '999', '000', '-05', '-99', '-99',
    ]);
    // Cada cifra enciende un dibujo distinto.
    expect(new Set([...'0123456789-'].map(litSegments)).size).toBe(11);
  });

  it('AC-402: el cronometro arranca con la primera casilla, no con una bandera', () => {
    useSweeper.getState().play('flag', 0);
    expect(useSweeper.getState().startedAt).toBeNull();
    useSweeper.getState().play('open', 40);
    expect(useSweeper.getState().startedAt).not.toBeNull();
    expect(useSweeper.getState().endedAt).toBeNull();
  });

  it('AC-402: se para al terminar', () => {
    useSweeper.getState().play('open', 40);
    useSweeper.getState().play('open', useSweeper.getState().board.mines!.indexOf(true));
    expect(useSweeper.getState().board.status).toBe('lost');
    expect(useSweeper.getState().endedAt).not.toBeNull();
    expect(elapsedSeconds(null, null, T0)).toBe(0);
    expect(elapsedSeconds(T0, null, T0 + 2500)).toBe(3);
    expect(elapsedSeconds(T0, T0 + 1000, T0 + 9000)).toBe(2);
  });

  it('AC-403: reiniciar deja el mismo nivel, otro campo y el cronometro a cero', () => {
    useSweeper.getState().setLevel('expert');
    useSweeper.getState().play('open', 0);
    const before = useSweeper.getState().board;
    useSweeper.getState().restart();
    const after = useSweeper.getState();
    expect(after).toMatchObject({ level: 'expert', startedAt: null, endedAt: null });
    expect(after.board).toMatchObject({ status: 'ready', mineCount: 99 });
    expect(after.board.seed).not.toBe(before.seed);
  });
});

describe('006 AC-404 en un telefono', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    useSweeper.getState().setLevel('beginner');
  });

  it('AC-404: la partida es la misma en cualquier pantalla: ponerla de pie es cosa del CSS', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    useSweeper.getState().setLevel('expert');
    expect(useSweeper.getState().board).toMatchObject({ files: 30, ranks: 16 });
  });
});

describe('004 AC-1203 el reloj de siete segmentos', () => {
  it('sabe dibujar todo lo que el reloj puede decir', () => {
    for (const ms of [3_600_000, 600_000, 62_000, 9_400, 0]) {
      for (const char of formatClock(ms)) expect(litSegments(char), char).not.toBe('');
    }
  });
});

describe('006 FR-5 la pantalla de la carrera', () => {
  const lobby = (): RaceView => {
    const room = createRace('AAAAAA', 'beginner', T0);
    takeRaceSeat(room, T0);
    takeRaceSeat(room, T0);
    return raceViewFor(room, 'w', T0);
  };
  const counting = () => {
    const room = createRace('AAAAAA', 'beginner', T0);
    takeRaceSeat(room, T0);
    takeRaceSeat(room, T0);
    setRaceReady(room, 'w', true, T0);
    setRaceReady(room, 'b', true, T0);
    return { view: raceViewFor(room, 'w', T0), startsAt: T0 + 3000 };
  };

  it('AC-501/AC-502: 3, 2, 1, y solo entonces responde el tablero', () => {
    const race = counting();
    expect([0, 1000, 2000, 2999, 3000].map((ms) => countdownNumber(race, T0 + ms))).toEqual([
      3, 2, 1, 1, null,
    ]);
    expect(canSweep(race, T0 + 2999)).toBe(false);
    expect(canSweep(race, T0 + 3000)).toBe(true);
    expect(phaseNow(race, T0 + 3000)).toBe('playing');
  });

  it('AC-504/AC-510: tras explotar no se toca nada, e irse ya no cuesta la carrera', () => {
    const race = counting();
    race.view.you.board = { ...race.view.you.board, status: 'lost' };
    expect(canSweep(race, T0 + 3000)).toBe(false);
    expect(isRaceLive(race, T0 + 3000)).toBe(false);
    expect(raceStatus(race.view, 'playing')).toBe('race.youExploded');
  });

  it('AC-514: el tablero del rival se consulta cuando el tuyo ya no se juega', () => {
    const race = counting();
    expect(canPeek(race.view, 'countdown')).toBe(false);
    expect(canPeek(race.view, 'playing')).toBe(false);
    expect(canPeek(race.view, 'over')).toBe(true);
    race.view.you.board = { ...race.view.you.board, status: 'lost' };
    expect(canPeek(race.view, 'playing')).toBe(true);
    expect(canPeek({ ...race.view, rival: null }, 'over')).toBe(false);
  });

  it('AC-515: antes de empezar se dice que hacen falta los dos, o que falta el otro', () => {
    const view = lobby();
    expect(raceStatus({ ...view, rival: null }, 'lobby')).toBe('race.noRival');
    expect(raceStatus(view, 'lobby')).toBe('race.bothReady');
    expect(raceStatus({ ...view, you: { ...view.you, ready: true } }, 'lobby')).toBe('race.waitingReady');
  });

  it('AC-512: el boton dice Listo antes de empezar y Revancha al terminar', () => {
    const view = lobby();
    expect(readyLabel(view, 'lobby')).toBe('race.ready');
    expect(readyLabel(view, 'playing')).toBeNull();
    expect(readyLabel(view, 'over')).toBe('over.rematch');
    expect(readyLabel({ ...view, rival: { ...view.rival!, ready: true } }, 'over')).toBe('over.rematchTheirs');
    expect(readyLabel({ ...view, rival: { ...view.rival!, left: true } }, 'over')).toBeNull();
    expect(readyLabel({ ...view, rival: null }, 'lobby')).toBeNull();
  });
});
