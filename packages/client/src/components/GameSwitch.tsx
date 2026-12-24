import { useT } from '../lang.js';
import { useGame } from '../store.js';
import { GAMES, gameOption } from '../games.js';
import { Picker } from './Picker.js';

const OPTIONS = GAMES.map((g) => ({ ...g, icon: <img src={g.icon} alt="" /> }));

/** El icono del titulo, que ademas elige el juego (AC-101 de 006). */
export function GameSwitch() {
  const { t } = useT();
  const game = useGame((s) => s.game);
  const chooseGame = useGame((s) => s.chooseGame);
  return (
    <Picker
      className="game-switch"
      options={OPTIONS}
      value={game}
      onPick={chooseGame}
      label={t('game.pick', { game: t(gameOption(game).title) })}
    />
  );
}
