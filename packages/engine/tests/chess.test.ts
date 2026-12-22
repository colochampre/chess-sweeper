/** 006 FR-2: ajedrez sin minas sobre el mismo motor. */
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CONFIG,
  applyMove,
  classicConfig,
  createGame,
  createRoom,
  intentToQuery,
  legalMoves,
  matchKey,
  parseIntent,
  parseSquare,
  type RoomSettings,
} from '@cm/engine';

const sq = (name: string) => parseSquare(name, DEFAULT_CONFIG);
const CHESS: RoomSettings = { game: 'chess', difficulty: 'normal', boardSize: 8, hostColor: 'w' };

describe('006 FR-2 ajedrez', () => {
  it('AC-201: sin minas, sin niebla y sin numeros', () => {
    const game = createGame(classicConfig());
    expect(game.mines.some(Boolean)).toBe(false);
    expect(game.revealed.every(Boolean)).toBe(true);
    expect(game.adjacency.every((n) => n === 0)).toBe(true);
    expect(legalMoves(game)).toHaveLength(20);
  });

  it('AC-201: una partida normal llega al mate sin explosiones', () => {
    let game = createGame(classicConfig());
    for (const [from, to] of [['f2', 'f3'], ['e7', 'e5'], ['g2', 'g4'], ['d8', 'h4']]) {
      const out = applyMove(game, { from: sq(from), to: sq(to) });
      expect(out.events.some((e) => e.type === 'explosion')).toBe(false);
      game = out.state;
    }
    expect(game.status).toBe('checkmate');
    expect(game.winner).toBe('b');
  });

  it('AC-201: la sala de ajedrez se crea sin minas, y la combinada sigue teniendolas', () => {
    expect(createRoom('AAAAAA', CHESS).game.mines.some(Boolean)).toBe(false);
    expect(createRoom('AAAAAA', { ...CHESS, game: undefined }).game.mines.some(Boolean)).toBe(true);
  });

  it('AC-202: el servidor ignora un tamano distinto de 8x8', () => {
    const params = new URLSearchParams(intentToQuery({ a: 'create', ...CHESS, boardSize: 16 }));
    expect(parseIntent(params)).toMatchObject({ a: 'create', game: 'chess', boardSize: 8 });
  });

  it('AC-202: un juego desconocido se rechaza', () => {
    const params = new URLSearchParams(intentToQuery({ a: 'create', ...CHESS }));
    params.set('game', 'damas');
    expect(parseIntent(params)).toBeNull();
  });

  it('AC-205: no se empareja ajedrez con el combinado, y la dificultad no cuenta', () => {
    expect(matchKey(CHESS)).not.toBe(matchKey({ ...CHESS, game: undefined }));
    expect(matchKey(CHESS)).toBe(matchKey({ ...CHESS, difficulty: 'hard' }));
    expect(matchKey(CHESS)).not.toBe(matchKey({ ...CHESS, timeControl: '5+0' }));
  });
});
