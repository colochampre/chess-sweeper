/** 003 AC-1010 en el Worker: abrir el mismo asiento en otra pestana cierra la conexion de la primera. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CLOSE_REFUSED, CLOSE_REPLACED, type ServerMessage } from '@cm/engine';
import { Room } from '../src/index.js';

class FakeSocket {
  closed: number | null = null;
  readonly sent: ServerMessage[] = [];
  private attachment: unknown = null;
  accept(): void {}
  serializeAttachment(value: unknown): void {
    this.attachment = structuredClone(value);
  }
  deserializeAttachment(): unknown {
    return this.attachment;
  }
  send(data: string): void {
    this.sent.push(JSON.parse(data) as ServerMessage);
  }
  close(code: number): void {
    this.closed ??= code;
  }
}

/** Los extremos del servidor, por orden de llegada. */
let sockets: FakeSocket[] = [];
beforeEach(() => {
  sockets = [];
  vi.stubGlobal('WebSocketPair', function () {
    const server = new FakeSocket();
    sockets.push(server);
    return { 0: new FakeSocket(), 1: server };
  });
  // La de Node no admite el 101 con que el Worker acepta un WebSocket.
  vi.stubGlobal('Response', class {
    constructor(_body: unknown, readonly init?: { status?: number }) {}
  });
});
afterEach(() => vi.unstubAllGlobals());

/** Una sala ya cargada. Como en la de verdad, un socket cerrado sigue en la lista un momento. */
async function awake() {
  let loaded = Promise.resolve();
  const accepted: FakeSocket[] = [];
  const room = new Room(
    {
      blockConcurrencyWhile: (load: () => Promise<void>) => (loaded = load()),
      acceptWebSocket: (ws: FakeSocket) => void accepted.push(ws),
      getWebSockets: () => accepted,
      storage: { get: async () => undefined, put: async () => {}, setAlarm: async () => {}, deleteAll: async () => {} },
    } as never,
    { MATCH_QUEUE: {} } as never,
  );
  await loaded;
  return (query: string) => room.fetch(new Request(`https://sala/ws?${query}`));
}

describe('003 AC-1010 el mismo asiento en otra pestana', () => {
  it.each([
    ['una carrera', 'game=race&level=beginner', 'race-seated'],
    ['una partida', 'game=chess&difficulty=normal&boardSize=8&hostColor=w', 'seated'],
  ] as const)('AC-1010: en %s la primera conexion se cierra, y solo esa', async (_name, settings, t) => {
    const connect = await awake();
    await connect(`a=create&code=ABC234&${settings}`);
    const seated = sockets[0]!.sent.find((m) => m.t === t);
    if (seated?.t !== 'race-seated' && seated?.t !== 'seated') throw new Error('No se sento');

    await connect(`a=resume&code=ABC234&token=${seated.token}`);
    expect(sockets.map((s) => s.closed)).toEqual([CLOSE_REPLACED, null]);
    await connect(`a=resume&code=ABC234&token=${seated.token}`);
    expect(sockets.map((s) => s.closed)).toEqual([CLOSE_REPLACED, CLOSE_REPLACED, null]);
  });

  it('AC-1001: un asiento que no existe se rechaza con el codigo que dice que no se insista', async () => {
    const connect = await awake();
    await connect(`a=resume&code=ABC234&token=${crypto.randomUUID()}`);
    expect(sockets[0]!.sent).toMatchObject([{ t: 'error', code: 'resume-refused' }]);
    expect(sockets[0]!.closed).toBe(CLOSE_REFUSED);
  });
});
