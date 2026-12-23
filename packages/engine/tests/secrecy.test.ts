import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  applyMove,
  createGame,
  createRace,
  createRoom,
  generateRoomCode,
  hypotheticalState,
  legalMoves,
  playMove,
  playRace,
  rematch,
  setRaceReady,
  takeRaceSeat,
  toView,
  viewFor,
  RACE_COUNTDOWN_MS,
  type RoomSettings,
} from '@cm/engine';

const SETTINGS: RoomSettings = { difficulty: 'hard', boardSize: 8, hostColor: 'w' };

afterEach(() => vi.restoreAllMocks());

describe('FR-9 la vista no permite deducir las minas', () => {
  it('AC-904: la vista no lleva la semilla, que alcanza para reconstruir el campo', () => {
    const view = toView(createGame({ seed: 987654, mineCount: 12 }), 'w');

    expect(view.config).not.toHaveProperty('seed');
    expect(JSON.stringify(view)).not.toContain('987654');
    expect(view.config).toMatchObject({ files: 8, ranks: 8, mineCount: 12 });
  });

  it('AC-905: solo lleva los numeros de las casillas reveladas, tambien despues de mover', () => {
    for (let seed = 0; seed < 20; seed++) {
      let state = createGame({ seed, mineCount: 12 });
      for (let ply = 0; ply < 12 && state.status === 'playing'; ply++) {
        const view = toView(state, 'w');
        view.revealed.forEach((seen, sq) =>
          expect(view.adjacency[sq]).toBe(seen ? state.adjacency[sq] : null),
        );
        const moves = legalMoves(state, state.turn);
        state = applyMove(state, moves[(seed * 31 + ply * 17) % moves.length]).state;
      }
    }
  });

  it('AC-905: tapar los numeros en la vista no toca el estado del servidor', () => {
    const state = createGame({ seed: 3, mineCount: 12 });
    toView(state, 'w');
    expect(state.adjacency).not.toContain(null);
    expect(state.config.seed).toBe(3);
  });

  it('el estado hipotetico del bot sigue siendo jugable sin la semilla', () => {
    const view = toView(createGame({ seed: 3, mineCount: 12 }), 'w');
    expect(legalMoves(hypotheticalState(view), 'w')).toHaveLength(20);
  });
});

describe('las minas online no salen de un azar predecible', () => {
  it('AC-205 de 003: ni la sala ni la revancha dependen de Math.random', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const fields = Array.from({ length: 5 }, () => {
      const room = createRoom('ABCDEF', SETTINGS);
      const first = room.game.mines.join();
      rematch(room);
      return [first, room.game.mines.join()];
    }).flat();

    expect(new Set(fields).size).toBeGreaterThan(1);
  });

  it('AC-205 de 003: el servidor no guarda una semilla con la que rehacer el campo', () => {
    for (let i = 0; i < 5; i++) {
      const { game } = createRoom('ABCDEF', SETTINGS);
      expect(game.mines.filter(Boolean)).toHaveLength(12);
      expect(viewFor({ ...createRoom('ABCDEF', SETTINGS), game }, 'w').config).not.toHaveProperty('seed');
      expect(game.config.seed).toBe(0);
    }
  });

  it('AC-509 de 006: los tableros de la carrera tampoco dependen de Math.random', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const fields = Array.from({ length: 5 }, () => {
      const race = createRace('ABCDEF', 'expert', 0);
      takeRaceSeat(race, 0);
      takeRaceSeat(race, 0);
      setRaceReady(race, 'w', true, 0);
      setRaceReady(race, 'b', true, 0);
      expect(playRace(race, 'w', 'open', 0, RACE_COUNTDOWN_MS)).toBe(true);
      const mines = race.seats.w!.board.mines!;
      expect(mines.filter(Boolean)).toHaveLength(99);
      return mines.join();
    });

    expect(new Set(fields).size).toBeGreaterThan(1);
  });
});

describe('lo que manda un cliente no llega tal cual al rival', () => {
  it('AC-105 de 003: el codigo de sala no depende de Math.random', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const codes = Array.from({ length: 5 }, () => generateRoomCode());
    expect(new Set(codes).size).toBeGreaterThan(1);
  });

  it('AC-206 de 003: de la jugada solo se guardan origen, destino y promocion', () => {
    const room = createRoom('ABCDEF', { ...SETTINGS, game: 'chess' });
    const [legal] = legalMoves(room.game, 'w');
    const forged = { ...legal, captured: 'q', detonatedAt: 5, castle: 'k', enPassant: true, nota: 'hola' };

    expect(playMove(room, 'w', forged as never)).toHaveProperty('events');

    const { id, type } = room.game.board[legal.to]!;
    const expected = [{ ...legal, pieceId: id, pieceType: type, color: 'w' }];
    expect(room.game.history).toEqual(expected);
    expect(viewFor(room, 'b').history).toEqual(expected);
  });

  it('AC-206 de 003: la promocion pedida se conserva', () => {
    const state = createGame({ seed: 1, mineCount: 0 });
    const pawn = state.board.find((p) => p?.type === 'p' && p.color === 'w')!;
    const kings = state.board.map((p) => (p?.type === 'k' ? p : null));
    kings[48] = pawn;
    const move = { from: 48, to: 56, promotion: 'n' as const };

    const { state: after } = applyMove({ ...state, board: kings }, move);

    expect(after.board[56]?.type).toBe('n');
    expect(after.history).toEqual([{ ...move, pieceId: pawn.id, pieceType: 'p', color: 'w' }]);
  });
});
