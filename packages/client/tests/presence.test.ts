/** 003 AC-1111 y 004 AC-1311: que se dice del rival, sin navegador. */
import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createRace,
  createRoom,
  leaveRace,
  raceViewFor,
  setRaceReady,
  takeRaceSeat,
  takeSeat,
  viewFor,
  type ServerMessage,
} from '@cm/engine';
import { GameOver } from '../src/components/GameOver.js';
import { Hud } from '../src/components/Hud.js';
import { SweeperRace } from '../src/components/SweeperRace.js';
import { Table, TableView, openingSides } from '../src/components/Table.js';
import { translate, type Key } from '../src/i18n.js';
import { useLang } from '../src/lang.js';
import { rivalPresence } from '../src/online.js';
import { useGame } from '../src/store.js';

class FakeSocket {
  static readonly OPEN = 1;
  static last: FakeSocket;
  readyState = FakeSocket.OPEN;
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: string }) => void) | null = null;
  onclose: ((event: { code: number }) => void) | null = null;
  constructor() {
    FakeSocket.last = this;
  }
  send(): void {}
  close(): void {}
  receive(message: ServerMessage): void {
    this.onmessage?.({ data: JSON.stringify(message) });
  }
}

beforeEach(() => {
  const saved = new Map<string, string>();
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('WebSocket', FakeSocket);
  vi.stubGlobal('location', { protocol: 'http:', hostname: 'localhost', port: '8787' });
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => void saved.set(key, value),
    removeItem: (key: string) => void saved.delete(key),
  });
});
const initial = { ...useGame.getInitialState() };
afterEach(() => {
  useGame.getState().backToMenu();
  Object.assign(useGame.getInitialState(), initial);
  vi.unstubAllGlobals();
});

const say = (key: Key) => translate(useLang.getState().lang, key);
const socket = () => FakeSocket.last;

/** Al pintar en el servidor, zustand lee el estado inicial: se le copia el de ahora. */
const draw = (element: ReactElement): string => {
  Object.assign(useGame.getInitialState(), useGame.getState());
  return renderToStaticMarkup(element);
};

/** Sentado con blancas, conectado y con el rival delante. */
const seatedInChess = (status: 'playing' | 'draw' = 'playing'): void => {
  const room = createRoom('ABC234', { difficulty: 'normal', boardSize: 8, hostColor: 'w', timeControl: '5+2' });
  takeSeat(room);
  takeSeat(room);
  room.game.status = status;
  useGame.getState().hostOnline({ difficulty: 'normal', boardSize: 8, hostColor: 'w' });
  socket().onopen?.();
  socket().receive({ t: 'seated', code: 'ABC234', color: 'w', token: 'un-token', game: 'mined', view: viewFor(room, 'w') });
  socket().receive({ t: 'opponent', connected: true });
  socket().receive({ t: 'clock', left: { w: 1000, b: 1000 }, running: null });
};

describe('003 AC-1111 que se dice del rival', () => {
  const base = { connected: true, opponentConnected: false, opponentLeft: false, deadline: null, over: false };

  it.each<[string, Partial<Parameters<typeof rivalPresence>[0]>, ReturnType<typeof rivalPresence>]>([
    ['conectado, nada', { opponentConnected: true }, null],
    ['se fue', { opponentLeft: true, over: true }, 'side.left'],
    ['ausente con plazo, sin conexion', { deadline: 5000 }, 'side.away'],
    ['ausente con la partida terminada, sin conexion', { over: true }, 'side.away'],
    ['que todavia no ha llegado, nada', {}, null],
    ['sin conexion propia no se sabe', { connected: false, opponentLeft: true, over: true }, null],
  ])('AC-1111: %s', (_when, patch, expected) => {
    expect(rivalPresence({ ...base, ...patch })).toBe(expected);
  });
});

describe('004 AC-1311 la pildora en la tira', () => {
  it.each([
    ['side.left', 'gone'],
    ['side.away', 'away'],
  ] as const)('AC-1311: %s va junto al nombre, con su color', (presence, tone) => {
    const sides = openingSides('none', 'w');
    const html = renderToStaticMarkup(
      createElement(TableView, { top: { ...sides.top, presence }, bottom: sides.bottom, children: null }),
    );
    expect(html).toContain(`<span class="presence ${tone}">${say(presence)}</span>`);
    expect(html.match(/class="presence /g)).toHaveLength(1);
  });

  it('AC-1111: en la partida sale en la tira del rival, sin segundos', () => {
    seatedInChess();
    expect(draw(createElement(Table))).not.toContain('class="presence');

    socket().receive({ t: 'opponent', connected: false, msLeft: 90_000 });
    const html = draw(createElement(Table));
    expect(html).toContain(`<span class="presence away">${say('side.away')}</span>`);
    // La del rival es la de arriba: antes del tablero.
    expect(html.indexOf('class="presence')).toBeLessThan(html.indexOf('board-area'));
    expect(html).toContain(say('table.clockPaused'));
  });

  it('AC-1414: con la partida terminada no se habla de reloj en pausa', () => {
    seatedInChess('draw');
    expect(draw(createElement(Table))).not.toContain(say('table.clockPaused'));
  });

  it('AC-1111: el riel dice si se fue, o si esta sin conexion una vez terminada', () => {
    seatedInChess('draw');
    socket().receive({ t: 'opponent', connected: false });
    expect(draw(createElement(Hud))).toContain(say('hud.opponentOffline'));
    socket().receive({ t: 'opponent', connected: false, left: true });
    expect(draw(createElement(Hud))).toContain(say('hud.opponentLeft'));
  });
});

describe('003 AC-1111 el final sin rival', () => {
  it('AC-1111: si se fue no hay revancha, y vuelve si se sienta otro', () => {
    seatedInChess('draw');
    expect(draw(createElement(GameOver))).toContain(say('over.rematch'));

    socket().receive({ t: 'opponent', connected: false, left: true });
    const gone = draw(createElement(GameOver));
    expect(gone.match(/<button/g)).toHaveLength(1);
    expect(gone).toContain(say('hud.menu'));

    socket().receive({ t: 'opponent', connected: true });
    expect(draw(createElement(GameOver))).toContain(say('over.rematch'));
  });

  it('AC-1111: caido no es ido: la revancha sigue', () => {
    seatedInChess('draw');
    socket().receive({ t: 'opponent', connected: false });
    expect(draw(createElement(GameOver))).toContain(say('over.rematch'));
  });
});

describe('004 AC-1311 la pildora en la carrera', () => {
  it('AC-1311: quien se fue lleva la pildora junto a su nombre y en su pestana', () => {
    const room = createRace('ABC234', 'beginner');
    takeRaceSeat(room);
    takeRaceSeat(room);
    useGame.getState().hostOnline({ game: 'race', level: 'beginner' });
    socket().onopen?.();
    socket().receive({ t: 'race-seated', code: 'ABC234', token: 'un-token' });
    // Antes de empezar, y contando, irse solo suelta el asiento: la carrera empezo hace un minuto.
    const before = Date.now() - 60_000;
    setRaceReady(room, 'w', true, before);
    setRaceReady(room, 'b', true, before);
    leaveRace(room, 'b');
    socket().receive({ t: 'race', race: raceViewFor(room, 'w') });

    const html = draw(createElement(SweeperRace));
    expect(html.match(new RegExp(`<span class="presence gone">${say('side.left')}</span>`, 'g'))).toHaveLength(2);
    expect(useGame.getState().online.opponentLeft).toBe(true);
  });

  it('AC-1311: quien esta listo la lleva verde, vos o tu rival, y deja de llevarla al cancelar', () => {
    const room = createRace('ABC234', 'beginner');
    takeRaceSeat(room);
    takeRaceSeat(room);
    useGame.getState().hostOnline({ game: 'race', level: 'beginner' });
    socket().onopen?.();
    socket().receive({ t: 'race-seated', code: 'ABC234', token: 'un-token' });
    const pills = () => {
      socket().receive({ t: 'race', race: raceViewFor(room, 'w') });
      const html = draw(createElement(SweeperRace));
      return html.match(new RegExp(`<span class="presence ready">${say('race.side.ready')}</span>`, 'g'))?.length ?? 0;
    };
    expect(pills()).toBe(0);
    // Dos veces cada uno: junto al nombre y en la pestana del telefono.
    for (const color of ['w', 'b'] as const) {
      setRaceReady(room, color, true);
      expect(pills(), color).toBe(2);
      setRaceReady(room, color, false);
      expect(pills(), color).toBe(0);
    }
  });

  it.each(['w', 'b'] as const)('AC-1311: si explota %s con la carrera en juego la lleva ambar, junto al nombre y en la pestana', (color) => {
    const start = Date.now() - 60_000;
    const room = createRace('ABC234', 'beginner', start);
    takeRaceSeat(room, start);
    takeRaceSeat(room, start);
    setRaceReady(room, 'w', true, start);
    setRaceReady(room, 'b', true, start);
    room.seats[color]!.board.status = 'lost';
    useGame.getState().hostOnline({ game: 'race', level: 'beginner' });
    socket().onopen?.();
    socket().receive({ t: 'race-seated', code: 'ABC234', token: 'un-token' });
    socket().receive({ t: 'race', race: raceViewFor(room, 'w') });
    const html = draw(createElement(SweeperRace));
    expect(html.match(new RegExp(`<span class="presence exploded">${say('race.side.exploded')}</span>`, 'g'))).toHaveLength(2);
  });
});
