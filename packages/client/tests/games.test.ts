/** 006 FR-1 y FR-2 en la interfaz, sin navegador. */
import { beforeEach, describe, expect, it } from 'vitest';
import { createGame, classicConfig, parseSquare, toView, type Piece } from '@cm/engine';
import { GAMES, resolveGame } from '../src/games.js';
import { previewScene } from '../src/boardScene.js';
import { useGame } from '../src/store.js';

const initial = useGame.getState();
beforeEach(() => useGame.setState(initial, true));

const chessConfig = classicConfig();
const sq = (name: string) => parseSquare(name, chessConfig);
const local = { mode: 'hotseat', difficulty: 'hard', botLevel: 'easy', humanColor: 'w', boardSize: 8 } as const;

/** Un peon blanco a un paso de coronar, en una partida local. */
function almostPromoted(game: 'chess' | 'mined'): void {
  const engine = createGame(chessConfig);
  const put = (at: string, type: Piece['type'], color: Piece['color']): void => {
    engine.board[sq(at)] = { id: at, type, color, hasMoved: true };
  };
  engine.board.fill(null);
  put('a1', 'k', 'w');
  put('h1', 'k', 'b');
  put('c7', 'p', 'w');
  useGame.setState({ game, screen: 'game', mode: 'hotseat', engine, view: toView(engine, 'w') });
}

describe('006 FR-1 elegir juego', () => {
  it('AC-101: se ofrecen los tres, cada uno con su icono', () => {
    expect(GAMES.map((g) => g.value)).toEqual(['mined', 'chess', 'sweeper']);
    expect(new Set(GAMES.map((g) => g.icon)).size).toBe(3);
  });

  it('AC-102: lo guardado que no existe abre el combinado', () => {
    expect(resolveGame('sweeper')).toBe('sweeper');
    for (const saved of [null, '', 'damas']) expect(resolveGame(saved)).toBe('mined');
  });

  it('AC-103: desde el menu se cambia sin mas; en mitad de una online se pregunta antes', () => {
    useGame.getState().chooseGame('chess');
    expect(useGame.getState()).toMatchObject({ game: 'chess', screen: 'menu' });

    useGame.getState().startLocal(local);
    useGame.setState({ mode: 'online' });
    useGame.getState().chooseGame('sweeper');
    expect(useGame.getState()).toMatchObject({ game: 'chess', screen: 'game', confirmingLeave: true });

    useGame.getState().cancelLeave();
    expect(useGame.getState()).toMatchObject({ confirmingLeave: false, pendingGame: null });

    useGame.getState().chooseGame('sweeper');
    useGame.getState().backToMenu();
    expect(useGame.getState()).toMatchObject({ game: 'sweeper', screen: 'menu', view: null });
  });
});

describe('006 FR-2 ajedrez en la interfaz', () => {
  it('AC-201: el tablero del menu no tiene niebla, sea cual sea la dificultad', () => {
    expect(previewScene('hard', 'chess').revealed.every(Boolean)).toBe(true);
  });

  it('AC-201/AC-202: la partida local de ajedrez no tiene minas ni acepta otro tamano', () => {
    useGame.setState({ game: 'chess' });
    useGame.getState().startLocal({ ...local, boardSize: 12, overrides: { mineCount: 9 } });
    expect(useGame.getState().engine?.mines).toHaveLength(64);
    expect(useGame.getState().engine?.mines.some(Boolean)).toBe(false);
  });

  it('AC-203: en ajedrez se pregunta en que se convierte el peon', () => {
    almostPromoted('chess');
    useGame.getState().clickSquare(sq('c7'));
    useGame.getState().clickSquare(sq('c8'));
    expect(useGame.getState().promoting).toEqual({ from: sq('c7'), to: sq('c8') });
    expect(useGame.getState().engine?.board[sq('c8')]).toBeNull();

    useGame.getState().promote('n');
    expect(useGame.getState().engine?.board[sq('c8')]?.type).toBe('n');
    expect(useGame.getState().promoting).toBeNull();
  });

  it('AC-203: en el combinado sigue coronando dama sin preguntar', () => {
    almostPromoted('mined');
    useGame.getState().clickSquare(sq('c7'));
    useGame.getState().clickSquare(sq('c8'));
    expect(useGame.getState().promoting).toBeNull();
    expect(useGame.getState().engine?.board[sq('c8')]?.type).toBe('q');
  });
});
