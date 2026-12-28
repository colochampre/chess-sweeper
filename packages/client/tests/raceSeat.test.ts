/** 003 AC-1009: el asiento de una carrera terminada, desde el store y en los menus. */
import { createElement, type FunctionComponent } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CLOSE_REFUSED,
  CLOSE_REPLACED,
  createRace,
  leaveRace,
  raceViewFor,
  setRaceReady,
  takeRaceSeat,
  type RaceRoom,
  type ServerMessage,
} from '@cm/engine';
import { Menu } from '../src/components/Menu.js';
import { SweeperMenu } from '../src/components/SweeperMenu.js';
import { translate, type Key } from '../src/i18n.js';
import { useLang } from '../src/lang.js';
import { loadSeat, saveSeat } from '../src/online.js';
import { useGame } from '../src/store.js';

class FakeSocket {
  static readonly OPEN = 1;
  static all: FakeSocket[] = [];
  readyState = FakeSocket.OPEN;
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: string }) => void) | null = null;
  onclose: ((event: { code: number }) => void) | null = null;
  constructor(readonly url: string) {
    FakeSocket.all.push(this);
  }
  send(): void {}
  close(): void {}
}
const receive = (message: ServerMessage): void =>
  FakeSocket.all.at(-1)!.onmessage?.({ data: JSON.stringify(message) });

const storage = () => {
  const saved = new Map<string, string>();
  return {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => void saved.set(key, value),
    removeItem: (key: string) => void saved.delete(key),
  };
};
beforeEach(() => {
  FakeSocket.all = [];
  vi.useFakeTimers();
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('WebSocket', FakeSocket);
  vi.stubGlobal('location', { protocol: 'http:', hostname: 'localhost', port: '8787' });
  vi.stubGlobal('localStorage', storage());
  vi.stubGlobal('sessionStorage', storage());
});
afterEach(() => {
  useGame.getState().backToMenu();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const seat = { code: 'ABC234', token: 'un-token' };
const over = { ...seat, over: true };
const arrive = (room: RaceRoom): void => receive({ t: 'race', race: raceViewFor(room, 'w') });
const sit = (): void => receive({ t: 'race-seated', ...seat });

/** Una carrera de las blancas que acaba de terminar porque el rival se fue. */
const finished = (): RaceRoom => {
  const room = createRace(seat.code, 'beginner');
  takeRaceSeat(room);
  takeRaceSeat(room);
  useGame.getState().hostOnline({ game: 'race', level: 'beginner' });
  FakeSocket.all.at(-1)!.onopen?.();
  sit();
  arrive(room);
  expect(loadSeat()).toEqual(seat);
  setRaceReady(room, 'w', true);
  setRaceReady(room, 'b', true);
  vi.advanceTimersByTime(3000);
  arrive(room);
  leaveRace(room, 'b');
  arrive(room);
  return room;
};

describe('003 AC-1009 el asiento entre carreras', () => {
  it('AC-1009: al terminar se conserva, y con la carrera siguiente vuelve a ser una partida sin terminar', () => {
    const room = finished();
    expect(loadSeat()).toEqual(over);
    takeRaceSeat(room);
    arrive(room);
    expect(loadSeat()).toEqual(seat);
  });

  it('AC-1009: volver tras un corte no lo convierte en una partida sin terminar', () => {
    const room = finished();
    FakeSocket.all.at(-1)!.onclose?.({ code: 1006 });
    vi.advanceTimersByTime(1000);
    expect(FakeSocket.all.at(-1)!.url).toContain('a=resume');
    FakeSocket.all.at(-1)!.onopen?.();
    sit();
    arrive(room);
    expect(loadSeat()).toEqual(over);
    expect(useGame.getState().online.connected).toBe(true);
  });

  it('AC-1009: salir al menu lo suelta', () => {
    finished();
    useGame.getState().backToMenu();
    expect(loadSeat()).toBeNull();
  });

  it('AC-1009: si la sala ya no existe deja de ofrecerse', () => {
    saveSeat(seat, true);
    useGame.getState().resumeOnline();
    receive({ t: 'error', message: 'La sala no existe', code: 'resume-refused' });
    FakeSocket.all.at(-1)!.onclose?.({ code: CLOSE_REFUSED });
    vi.advanceTimersByTime(60_000);
    expect(loadSeat()).toBeNull();
    expect(FakeSocket.all).toHaveLength(1);
    expect(useGame.getState().error).toEqual({ key: 'srv.resume-refused' });
  });
});

describe('003 AC-1010 el mismo asiento en otra pestana', () => {
  it('AC-1010: esta vuelve al menu y lo explica, sin soltar el asiento que usa la otra', () => {
    useGame.getState().hostOnline({ game: 'race', level: 'beginner' });
    FakeSocket.all.at(-1)!.onopen?.();
    sit();
    const room = createRace(seat.code, 'beginner');
    takeRaceSeat(room);
    arrive(room);
    FakeSocket.all.at(-1)!.onclose?.({ code: CLOSE_REPLACED });
    expect(useGame.getState()).toMatchObject({ screen: 'menu', race: null, error: { key: 'err.replaced' } });
    expect(loadSeat()).toEqual(seat);
    // Y elegir algo en ese menu tampoco lo suelta.
    useGame.getState().backToMenu();
    expect(loadSeat()).toEqual(seat);
  });
});

describe('003 AC-1009 y AC-1007 el menu con un asiento guardado', () => {
  const say = (key: Key) => translate(useLang.getState().lang, key);
  const draw = (menu: FunctionComponent) => renderToStaticMarkup(createElement(menu));

  it.each([
    ['el buscaminas', SweeperMenu, 'sweeper.raceMatch'],
    ['el ajedrez', Menu, 'menu.start'],
  ] as const)('en %s, la sala se ofrece sin bloquear, y la partida sin terminar bloquea', (_name, menu, start) => {
    expect(draw(menu)).not.toContain('panel resume');
    const buttons = (html: string) => html.split(`>${say(start)}</button>`).length - 1;
    const free = buttons(draw(menu));

    saveSeat(seat, true);
    const room = draw(menu);
    expect(room).toContain(say('menu.room.button'));
    expect(room).not.toContain('<fieldset class="rest" disabled');
    expect(buttons(room)).toBe(free);

    saveSeat(seat);
    const game = draw(menu);
    expect(game).toContain(say('menu.resume.button'));
    expect(game).toContain('<fieldset class="rest" disabled');
    expect(buttons(game)).toBe(free - 1);
  });
});
