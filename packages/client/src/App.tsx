import { useEffect } from 'react';
import { Table } from './components/Table.js';
import { Hud } from './components/Hud.js';
import { Menu } from './components/Menu.js';
import { Lobby } from './components/Lobby.js';
import { BalancePanel } from './components/BalancePanel.js';
import { LangToggle } from './components/LangToggle.js';
import { GameSwitch } from './components/GameSwitch.js';
import { SweeperMenu } from './components/SweeperMenu.js';
import { SweeperSolo } from './components/SweeperSolo.js';
import { SweeperRace } from './components/SweeperRace.js';
import { gameOption } from './games.js';
import { useT } from './lang.js';
import { useGame } from './store.js';

/**
 * El armazon que comparten las tres pantallas: la misma cabecera, la misma rejilla y el
 * mismo riel a la derecha. Antes cada una traia el suyo —el menu con su titulo, el lobby con
 * otro, la partida sin ninguno— y pasar de una a otra parecia cambiar de aplicacion.
 */
export function App() {
  const toggleBalancePanel = useGame((s) => s.toggleBalancePanel);
  const { t } = useT();
  const game = useGame((s) => s.game);
  const title = t(gameOption(game).title);

  // La pestana del navegador sigue al idioma, igual que la cabecera.
  useEffect(() => {
    document.title = title;
  }, [title]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const target = e.target as HTMLElement | null;
      if (target && /input|textarea/i.test(target.tagName)) return;
      if (e.key === 'b' || e.key === 'B') toggleBalancePanel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggleBalancePanel]);

  return (
    <div className="app">
      <header className="app-head">
        <h1>{title}</h1>
        <GameSwitch />
        <LangToggle />
      </header>
      <Screen />
    </div>
  );
}

function Screen() {
  const screen = useGame((s) => s.screen);
  const game = useGame((s) => s.game);
  switch (screen) {
    case 'menu':
      return game === 'sweeper' ? <SweeperMenu /> : <Menu />;
    case 'lobby':
      return <Lobby />;
    case 'game':
      return <Game />;
    case 'solo':
      return <SweeperSolo />;
    case 'race':
      return <SweeperRace />;
  }
}

function Game() {
  const { t } = useT();
  const mined = useGame((s) => s.game) !== 'chess';
  return (
    <div className="app-body">
      <div className="stage">
        <Table />
        {/* Mismo sitio que la ayuda del menu: lo que se cuenta del tablero va bajo el
            tablero. Estaba al final del HUD, que es la columna de al lado. */}
        {mined && <p className="stage-caption">{t('app.caption')}</p>}
      </div>
      <div className="rail">
        <Hud />
        {mined && <BalancePanel />}
      </div>
    </div>
  );
}
