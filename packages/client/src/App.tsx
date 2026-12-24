import { useEffect } from 'react';
import { Table } from './components/Table.js';
import { Hud, StatusLine } from './components/Hud.js';
import { Menu } from './components/Menu.js';
import { Lobby } from './components/Lobby.js';
import { BalancePanel } from './components/BalancePanel.js';
import { LangToggle } from './components/LangToggle.js';
import { GameSwitch } from './components/GameSwitch.js';
import { ThemeSwitch } from './components/ThemeSwitch.js';
import { SweeperMenu } from './components/SweeperMenu.js';
import { SweeperRace } from './components/SweeperRace.js';
import { Rail, RailToggle, hasDrawer } from './components/Rail.js';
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
  const drawer = useGame((s) => hasDrawer(s.screen));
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
    <div className="app" data-game={game}>
      {/* En un telefono el tema y el idioma estan en el cajon, donde lo hay (AC-1108 de 004). */}
      <header className={`app-head${drawer ? ' with-drawer' : ''}`}>
        <h1>{title}</h1>
        <GameSwitch />
        <ThemeSwitch />
        <LangToggle />
        <RailToggle />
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
    case 'race':
      return <SweeperRace />;
  }
}

function Game() {
  const { t } = useT();
  const mined = useGame((s) => s.game) !== 'chess';
  return (
    <div className="app-body with-table">
      <div className="stage">
        <Table />
        <div className="stage-foot">
          <StatusLine />
          {/* Mismo sitio que la ayuda del menu: lo que se cuenta del tablero va bajo el
              tablero. Estaba al final del HUD, que es la columna de al lado. */}
          <p className="stage-caption">
            {mined && (
              <>
                <span className="for-mouse">{t('app.caption')}</span>
                <span className="for-touch">{t('app.captionTouch')}</span>
              </>
            )}
          </p>
        </div>
      </div>
      <Rail>
        <Hud />
        {mined && <BalancePanel />}
      </Rail>
    </div>
  );
}
