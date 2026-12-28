/** 006 AC-516 y AC-525: la barra de la carrera y su marcador, sin navegador. */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createRace,
  raceViewFor,
  takeRaceSeat,
  type Color,
  type RaceRoom,
  type ServerMessage,
} from '@cm/engine';
import { SweeperRace } from '../src/components/SweeperRace.js';
import { translate, type Key } from '../src/i18n.js';
import { useLang } from '../src/lang.js';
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

/** La pantalla tal como la ve ese asiento. Al pintar en el servidor, zustand lee el estado inicial. */
const screenOf = (room: RaceRoom, color: Color): string => {
  useGame.getState().hostOnline({ game: 'race', level: 'beginner' });
  FakeSocket.last.onopen?.();
  FakeSocket.last.receive({ t: 'race-seated', code: 'ABC234', token: 'un-token' });
  FakeSocket.last.receive({ t: 'race', race: raceViewFor(room, color) });
  Object.assign(useGame.getInitialState(), useGame.getState());
  return renderToStaticMarkup(createElement(SweeperRace));
};

/** El texto de un trozo de HTML, con un espacio donde habia etiquetas. */
const textOf = (html: string) => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
/** Lo que dice el marcador de la barra: esta entre salir y la frase. */
const scoreIn = (html: string) =>
  textOf(/<div class="race-score"[^>]*>(.*?)<\/div><strong class="race-status"/.exec(html)?.[1] ?? '');
const tabsIn = (html: string) =>
  [...(/<div class="race-tabs"[^>]*>(.*?)<\/div>/.exec(html)?.[1] ?? '').matchAll(/<button[^>]*>(.*?)<\/button>/g)].map(
    ([, inside]) => textOf(inside),
  );

const seated = (): RaceRoom => {
  const room = createRace('ABC234', 'beginner');
  takeRaceSeat(room);
  takeRaceSeat(room);
  room.seats.w!.wins = 2;
  room.seats.b!.wins = 1;
  return room;
};

describe('006 AC-525 el marcador en la pantalla', () => {
  it.each([
    ['w', 2, 1],
    ['b', 1, 2],
  ] as const)('AC-525: en la barra va tu numero primero, jugando con %s', (color, mine, theirs) => {
    const html = screenOf(seated(), color);
    expect(scoreIn(html)).toBe(`${say('side.you')} ${mine} – ${theirs} ${say('side.rival')}`);
    expect(html).toContain(`class="race-score" role="group" aria-label="${say('race.score')}"`);
  });

  it('AC-525: en las pestanas cada uno lleva el suyo', () => {
    expect(tabsIn(screenOf(seated(), 'b'))).toEqual([`${say('side.you')} 1`, `${say('side.rival')} 2`]);
  });

  it('AC-525: antes de que llegue el rival no hay marcador', () => {
    const room = createRace('ABC234', 'beginner');
    takeRaceSeat(room);
    const html = screenOf(room, 'w');
    expect(html).not.toContain('race-score');
    expect(html).not.toContain('race-wins');
    expect(html).toContain(say('race.noRival'));
  });
});

describe('006 AC-516 el orden de la barra', () => {
  it('AC-516: salir, marcador con su frase y Listo, y salir lleva un icono que no se lee', () => {
    const html = screenOf(seated(), 'w');
    const at = ['race-menu', 'race-score', 'race-status', 'race-ready'].map((name) => html.indexOf(name));
    expect(at).toEqual([...at].sort((a, b) => a - b));
    expect(at[0]).toBeGreaterThan(-1);
    expect(html).toMatch(/<button class="race-menu"><svg[^>]*aria-hidden="true"/);
  });
});
