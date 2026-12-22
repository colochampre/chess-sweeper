/**
 * AC-510 de 006: una caida momentanea no puede costar la carrera. El cliente solo reintenta si
 * llego a sentarse, y la carrera sienta con otro mensaje: sin contarlo, un corte de red dejaba al
 * jugador fuera hasta perder por ausencia. Recargar no lo delataba, porque entra por `resume`.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RoomSettings, ServerMessage } from '@cm/engine';
import { OnlineClient, saveSeat } from '../src/online.js';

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
  receive(message: Partial<ServerMessage>): void {
    this.onmessage?.({ data: JSON.stringify(message) });
  }
}

const chess: RoomSettings = { game: 'chess', difficulty: 'normal', boardSize: 8, hostColor: 'w' };

describe('reintentar tras una caida', () => {
  beforeEach(() => {
    const saved = new Map<string, string>();
    FakeSocket.all = [];
    vi.useFakeTimers();
    vi.stubGlobal('window', globalThis);
    vi.stubGlobal('WebSocket', FakeSocket);
    vi.stubGlobal('location', { protocol: 'http:', hostname: 'localhost', port: '8787' });
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => saved.get(key) ?? null,
      setItem: (key: string, value: string) => void saved.set(key, value),
      removeItem: (key: string) => void saved.delete(key),
    });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it.each([
    ['AC-510: quien se sento en una carrera', 'race-seated', { game: 'race', level: 'beginner' }],
    ['AC-305: quien se sento en una partida', 'seated', chess],
  ] as const)('%s vuelve solo a su asiento', (_name, t, settings) => {
    const onClose = vi.fn();
    const client = new OnlineClient({ onMessage: () => {}, onOpen: () => {}, onClose });
    client.connect({ a: 'create', settings });
    saveSeat({ code: 'ABC234', token: 'un-token' });
    FakeSocket.all[0].receive({ t } as Partial<ServerMessage>);
    FakeSocket.all[0].onclose?.({ code: 1006 });
    vi.advanceTimersByTime(1000);

    expect(onClose).toHaveBeenCalledWith(true, false);
    expect(FakeSocket.all).toHaveLength(2);
    expect(FakeSocket.all[1].url).toContain('a=resume');
  });
});
