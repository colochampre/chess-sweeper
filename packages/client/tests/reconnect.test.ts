/**
 * AC-510 de 006: una caida momentanea no puede costar la carrera. El cliente solo reintenta si
 * llego a sentarse, y la carrera sienta con otro mensaje: sin contarlo, un corte de red dejaba al
 * jugador fuera hasta perder por ausencia. Recargar no lo delataba, porque entra por `resume`.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CLOSE_REPLACED, type RoomSettings, type ServerMessage } from '@cm/engine';
import { OnlineClient, clearSeat, loadSeat, saveSeat } from '../src/online.js';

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

const storage = () => {
  const saved = new Map<string, string>();
  return {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => void saved.set(key, value),
    removeItem: (key: string) => void saved.delete(key),
  };
};
const seat = { code: 'ABC234', token: 'un-token' };

const chess: RoomSettings = { game: 'chess', difficulty: 'normal', boardSize: 8, hostColor: 'w' };

describe('reintentar tras una caida', () => {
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

    expect(onClose).toHaveBeenCalledWith(true, false, false);
    expect(FakeSocket.all).toHaveLength(2);
    expect(FakeSocket.all[1].url).toContain('a=resume');
  });

  const seated = (over: boolean) => {
    const onClose = vi.fn();
    const client = new OnlineClient({ onMessage: () => {}, onOpen: () => {}, onClose });
    client.connect({ a: 'create', settings: { game: 'race', level: 'beginner' } });
    saveSeat(seat, over);
    FakeSocket.all[0].receive({ t: 'race-seated' } as Partial<ServerMessage>);
    return onClose;
  };

  it('AC-1009: con la carrera terminada tambien vuelve solo', () => {
    const onClose = seated(true);
    FakeSocket.all[0].onclose?.({ code: 1006 });
    vi.advanceTimersByTime(1000);
    expect(onClose).toHaveBeenCalledWith(true, false, false);
    expect(FakeSocket.all[1].url).toContain('a=resume');
  });

  it.each([false, true])('AC-1010: si otra pestana ocupa el asiento no se lo vuelve a quitar (terminada: %s)', (over) => {
    const onClose = seated(over);
    FakeSocket.all[0].onclose?.({ code: CLOSE_REPLACED });
    vi.advanceTimersByTime(60_000);
    expect(onClose).toHaveBeenCalledWith(false, false, true);
    expect(FakeSocket.all).toHaveLength(1);
  });

  it('AC-1009: terminada la carrera el asiento es de la pestana, y al seguir vuelve al navegador', () => {
    saveSeat(seat);
    expect(loadSeat()).toEqual(seat);
    saveSeat(seat, true);
    expect(loadSeat()).toEqual({ ...seat, over: true });
    // Otra pestana, o esta misma al cerrarla y abrir otra.
    const own = globalThis.sessionStorage;
    vi.stubGlobal('sessionStorage', storage());
    expect(loadSeat()).toBeNull();
    vi.stubGlobal('sessionStorage', own);
    saveSeat(seat);
    expect(loadSeat()).toEqual(seat);
    saveSeat(seat, true);
    clearSeat();
    expect(loadSeat()).toBeNull();
  });

  it('AC-1010: el cierre tardio de una conexion anterior no toca la nueva', () => {
    const onClose = vi.fn();
    const client = new OnlineClient({ onMessage: () => {}, onOpen: () => {}, onClose });
    saveSeat(seat);
    client.connect({ a: 'join', code: seat.code });
    client.connect({ a: 'resume', ...seat });
    FakeSocket.all[0].onclose?.({ code: 1008 });
    vi.advanceTimersByTime(60_000);
    expect(onClose).not.toHaveBeenCalled();
    expect(FakeSocket.all).toHaveLength(2);
  });

  it('AC-1010: volver a guardar el asiento no lo deja vacio ni un momento', () => {
    saveSeat(seat);
    // Otra pestana puede estar leyendo: entre borrar y escribir veria que no hay partida.
    const remove = vi.spyOn(globalThis.localStorage, 'removeItem');
    saveSeat(seat);
    expect(remove).not.toHaveBeenCalled();
    expect(loadSeat()).toEqual(seat);
  });
});
