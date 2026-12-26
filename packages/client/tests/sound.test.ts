/** 006 FR-6: que suena al destapar, sin navegador ni altavoces. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  applyMove,
  classicConfig,
  createGame,
  legalMoves,
  configFor,
  createSweeper,
  sweeperSize,
  type GameEvent,
} from '@cm/engine';

const sfx = vi.hoisted(() => ({
  playReveal: vi.fn(),
  playExplosion: vi.fn(),
  playOutcome: vi.fn(),
  playPath: vi.fn(),
  playHop: vi.fn(),
  playCapture: vi.fn(),
}));
vi.mock('../src/sfx.js', async (original) => ({ ...(await original<object>()), ...sfx }));

import { playEvents, type AnimApi } from '../src/anim/eventPlayer.js';
import { openedCells } from '../src/race.js';
import { revealGain } from '../src/sfx.js';
import { useSweeper } from '../src/sweeperStore.js';

beforeEach(() => Object.values(sfx).forEach((f) => f.mockClear()));
afterEach(() => vi.unstubAllGlobals());

describe('006 FR-6 sonido al destapar', () => {
  it('AC-601: cuantas mas casillas, mas fuerte, y con tope', () => {
    const [none, one, two, nine, forty, top, more] = [0, 1, 2, 9, 40, 64, 400].map(revealGain);
    expect(none).toBe(0);
    expect(one).toBeGreaterThan(0);
    expect(two).toBeGreaterThan(one);
    expect(nine).toBeGreaterThan(two);
    expect(forty).toBeGreaterThan(nine);
    expect(top).toBeGreaterThan(forty);
    expect(more).toBe(top);
  });

  it('AC-602: en el individual suena lo destapado, no una bandera ni un clic sin efecto', () => {
    const { setLevel, play } = useSweeper.getState();
    setLevel('expert');
    play('flag', 0);
    expect(sfx.playReveal).not.toHaveBeenCalled();
    play('open', 200);
    const opened = useSweeper.getState().board.revealed.filter(Boolean).length;
    expect(sfx.playReveal.mock.calls).toEqual([[opened]]);
    play('flag', 200);
    expect(sfx.playReveal).toHaveBeenCalledTimes(1);
  });

  it('AC-602: al pisar una mina solo suena la explosion, y al ganar solo la victoria', () => {
    const { setLevel, play } = useSweeper.getState();
    setLevel('beginner');
    play('open', 40);
    sfx.playReveal.mockClear();
    play('open', useSweeper.getState().board.mines!.indexOf(true));
    expect(sfx.playExplosion).toHaveBeenCalledTimes(1);
    expect(sfx.playReveal).not.toHaveBeenCalled();

    // Un campo de dos casillas: destapar la que no tiene mina ya es ganar.
    useSweeper.setState({
      board: { ...createSweeper(sweeperSize('beginner', 'solo')), files: 2, ranks: 1, mineCount: 1,
        mines: [true, false], adjacency: [0, 1], revealed: [false, false], flags: [false, false],
        status: 'playing' },
    });
    play('open', 1);
    expect(useSweeper.getState().board.status).toBe('won');
    expect(sfx.playOutcome.mock.calls).toEqual([['win']]);
    expect(sfx.playReveal).not.toHaveBeenCalled();
    setLevel('beginner');
  });

  it('AC-603: en la carrera cuenta lo recien destapado, y un tablero nuevo no suena', () => {
    expect(openedCells('####', '1F##')).toBe(1);
    expect(openedCells('1###', '1021')).toBe(3);
    expect(openedCells('1###', '1F##')).toBe(0);
    expect(openedCells('1021', '####')).toBe(0);
  });

  const api: AnimApi = {
    config: configFor('normal'),
    orientation: () => 'w',
    setPieceSquare: () => {},
    removePiece: () => {},
    markDying: () => {},
    promote: () => {},
    setBlasts: () => {},
    burnCells: () => {},
    reveal: () => {},
    gameEnd: () => {},
  };

  it('AC-604: en el ajedrez minado suena al destapar, salvo tras una explosion', async () => {
    const reveal: GameEvent = { type: 'reveal', cells: [20, 21, 22] };
    await playEvents([reveal], api);
    expect(sfx.playReveal.mock.calls).toEqual([[3]]);
    sfx.playReveal.mockClear();
    await playEvents([{ type: 'explosion', center: 20, cells: [20], victims: [] } as GameEvent, reveal], api);
    expect(sfx.playExplosion).toHaveBeenCalledTimes(1);
    expect(sfx.playReveal).not.toHaveBeenCalled();
  });

  it('AC-604: el ajedrez normal no destapa nada al mover', () => {
    const game = createGame({ ...classicConfig(), seed: 1 });
    for (const move of legalMoves(game)) {
      expect(applyMove(game, move).events.some((e) => e.type === 'reveal')).toBe(false);
    }
  });

  describe('AC-605: el audio se prepara con la primera pulsacion', () => {
    const create = vi.fn(() => ({ createGain: () => ({ connect: () => {}, gain: {} }), state: 'running' }));
    const loadPage = async () => {
      create.mockClear();
      vi.stubGlobal('window', { AudioContext: function () { return create(); } });
      vi.resetModules();
      const { prepareSound, setSoundEnabled } =
        await vi.importActual<typeof import('../src/sfx.js')>('../src/sfx.js');
      const page = new EventTarget();
      prepareSound(page);
      return { press: (type: string) => page.dispatchEvent(new Event(type)), setSoundEnabled };
    };

    it.each(['pointerdown', 'keydown'])('con %s, y una sola vez', async (type) => {
      const { press } = await loadPage();
      expect(create).not.toHaveBeenCalled();
      press(type);
      expect(create).toHaveBeenCalledTimes(1);
      ['pointerdown', 'keydown'].forEach(press);
      expect(create).toHaveBeenCalledTimes(1);
    });

    it('con el sonido apagado no se prepara', async () => {
      const { press, setSoundEnabled } = await loadPage();
      setSoundEnabled(false);
      press('pointerdown');
      expect(create).not.toHaveBeenCalled();
    });
  });
});
