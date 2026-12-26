/** 006 FR-5 y FR-1: la carrera y el ajedrez por el servidor de verdad, con WebSockets. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import {
  PROTOCOL_VERSION,
  RACE_COUNTDOWN_MS,
  type ClientMessage,
  type RaceView,
  type ServerMessage,
} from '@cm/engine';
import { startServer, type RunningServer } from '../src/server.js';

let server: RunningServer;
beforeEach(async () => {
  server = await startServer({ port: 0, host: '127.0.0.1', clientDist: '/no-existe' });
});
afterEach(async () => {
  await server.close();
});

type Of<T extends ServerMessage['t']> = Extract<ServerMessage, { t: T }>;

function connect(query: string) {
  const socket = new WebSocket(`ws://127.0.0.1:${server.port}/ws?${query}&v=${PROTOCOL_VERSION}`);
  const messages: ServerMessage[] = [];
  const listeners = new Set<() => void>();
  socket.on('message', (raw) => {
    messages.push(JSON.parse(String(raw)) as ServerMessage);
    for (const listener of [...listeners]) listener();
  });
  const waitFor = <T extends ServerMessage['t']>(
    type: T,
    match: (m: Of<T>) => boolean = () => true,
  ): Promise<Of<T>> =>
    new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`no llego "${type}"`)), 5000);
      const look = (): void => {
        const found = messages.find((m): m is Of<T> => m.t === type && match(m as Of<T>));
        if (!found) return;
        clearTimeout(timer);
        listeners.delete(look);
        resolve(found);
      };
      listeners.add(look);
      look();
    });
  return {
    socket,
    messages,
    waitFor,
    race: async (match: (r: RaceView) => boolean) =>
      (await waitFor('race', (m) => match(m.race))).race,
    send: (message: ClientMessage) => socket.send(JSON.stringify(message)),
  };
}

const RACE = 'game=race&level=beginner';

async function pair() {
  const host = connect(`a=create&${RACE}`);
  const { code, token } = await host.waitFor('race-seated');
  const guest = connect(`a=join&code=${code}`);
  await guest.waitFor('race-seated');
  return { host, guest, code, token };
}

describe('006 FR-5 la carrera por el cable', () => {
  it('AC-501/AC-502/AC-505: listos, cuenta atras, y cada uno toca solo su tablero', async () => {
    const { host, guest } = await pair();
    host.send({ t: 'ready', ready: true });
    await guest.race((r) => r.rival?.ready === true);
    guest.send({ t: 'ready', ready: true });
    const counting = await host.race((r) => r.phase === 'countdown');
    expect(counting.startsInMs).toBeGreaterThan(RACE_COUNTDOWN_MS - 500);

    // Antes de tiempo: se ignora. Despues: abre el tablero propio y el rival lo ve.
    host.send({ t: 'sweep', op: 'open', cell: 40, seq: 1 });
    await new Promise((r) => setTimeout(r, RACE_COUNTDOWN_MS + 50));
    expect(host.messages.some((m) => m.t === 'race' && m.race.phase === 'playing')).toBe(false);

    // AC-522: aunque no hiciera nada, a quien la mando se le contesta. Al rival no le importa.
    expect((await host.race((r) => r.ack === 1)).you.board.cells).toBe('#'.repeat(81));
    const heard = guest.messages.length;

    host.send({ t: 'sweep', op: 'open', cell: 40, seq: 2 });
    const seen = await guest.race((r) => r.phase === 'playing');
    expect(guest.messages).toHaveLength(heard + 1);
    expect(seen.rival?.board.cells).toMatch(/\d/);
    expect(seen.you.board.cells).toBe('#'.repeat(81));
    expect(seen).toMatchObject({ ack: 0, ahead: '' });
    expect((await host.race((r) => r.ack === 2)).ahead).toHaveLength(81);

    host.send({ t: 'leave' });
    expect(await guest.race((r) => r.phase === 'over')).toMatchObject({
      outcome: 'won',
      reason: 'abandoned',
    });
  }, 10_000);

  it('AC-510: se recupera el asiento con la credencial, y no con otra', async () => {
    const { host, guest, code, token } = await pair();
    host.socket.terminate();
    await guest.race((r) => r.rival?.connected === false);
    const seen = guest.messages.length;
    const back = connect(`a=resume&code=${code}&token=${token}`);
    await back.waitFor('race-seated');
    await guest.waitFor('race', (m) => guest.messages.indexOf(m) >= seen && !!m.race.rival?.connected);

    const thief = connect(`a=resume&code=${code}&token=00000000-0000-0000-0000-000000000000`);
    expect((await thief.waitFor('error')).code).toBe('resume-refused');
  });

  it('AC-513: el emparejamiento sienta juntos a dos que piden las mismas minas', async () => {
    const a = connect(`a=match&${RACE}`);
    const first = await a.waitFor('race-seated');
    const other = connect('a=match&game=race&level=expert');
    expect((await other.waitFor('race-seated')).code).not.toBe(first.code);
    const b = connect(`a=match&${RACE}`);
    expect((await b.waitFor('race-seated')).code).toBe(first.code);
    expect((await a.race((r) => r.rival !== null)).rival?.connected).toBe(true);
  });

  it('un tercero no entra, y un mensaje de ajedrez no hace nada', async () => {
    const { host, code } = await pair();
    const third = connect(`a=join&code=${code}`);
    expect((await third.waitFor('error')).code).toBe('room-full');
    host.send({ t: 'move', move: { from: 12, to: 28 } });
    expect((await host.waitFor('error')).code).toBe('unknown-message');
  });
});

describe('006 FR-1 el juego viaja con la sala', () => {
  it('AC-104: quien entra por codigo sabe a que juego ha entrado', async () => {
    const host = connect('a=create&game=chess&difficulty=normal&boardSize=8&hostColor=w');
    const { code, view } = await host.waitFor('seated');
    expect(view.minesRemaining).toBe(0);
    const guest = connect(`a=join&code=${code}`);
    expect((await guest.waitFor('seated')).game).toBe('chess');
    const mined = connect('a=create&difficulty=normal&boardSize=8&hostColor=w');
    expect((await mined.waitFor('seated')).game).toBe('mined');
  });
});
