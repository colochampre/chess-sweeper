import type { Key } from './i18n.js';
import { FLAG_SRC, MINE_SRC, pieceSrc } from './theme.js';

/** A que se juega (006 FR-1): el combinado o uno de los dos juegos de los que sale. */
export type GameKind = 'mined' | 'chess' | 'sweeper';

export interface GameOption {
  value: GameKind;
  title: Key;
  hint: Key;
  icon: string;
}

export const GAMES: readonly GameOption[] = [
  { value: 'mined', title: 'app.title', hint: 'game.mined.hint', icon: MINE_SRC },
  { value: 'chess', title: 'game.chess', hint: 'game.chess.hint', icon: pieceSrc('n', 'w') },
  { value: 'sweeper', title: 'game.sweeper', hint: 'game.sweeper.hint', icon: FLAG_SRC },
];

export const DEFAULT_GAME: GameKind = 'mined';

export const gameOption = (game: GameKind): GameOption =>
  GAMES.find((g) => g.value === game) as GameOption;

/** Lo guardado pudo escribirlo otra version, o nadie: solo vale si es uno de los juegos. */
export const resolveGame = (saved: unknown): GameKind =>
  GAMES.find((g) => g.value === saved)?.value ?? DEFAULT_GAME;

const STORAGE_KEY = 'cm-game';

export const loadGame = (): GameKind => {
  try {
    return resolveGame(localStorage.getItem(STORAGE_KEY));
  } catch {
    return DEFAULT_GAME;
  }
};

export const saveGame = (game: GameKind): void => {
  try {
    localStorage.setItem(STORAGE_KEY, game);
  } catch {
    /* modo privado: la eleccion no sobrevive a la recarga */
  }
};
