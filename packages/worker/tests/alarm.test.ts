/** 003 AC-1414 en el Worker: lo que decide la alarma tiene que sobrevivir a que la sala se duerma. */
import { describe, expect, it } from 'vitest';
import { createRoom, isRoomError, playMove, takeSeat, type RoomState } from '@cm/engine';
import { Room } from '../src/index.js';

/** Lo minimo de un Durable Object: el almacenamiento copia, como el de verdad, y no hay sockets. */
function fakeState(saved: Map<string, unknown>) {
  let loaded = Promise.resolve();
  return {
    /** El de verdad no atiende nada hasta que la sala termina de cargarse. */
    ready: () => loaded,
    blockConcurrencyWhile: (load: () => Promise<void>) => (loaded = load()),
    getWebSockets: () => [],
    storage: {
      get: async (key: string) => structuredClone(saved.get(key)),
      put: async (key: string, value: unknown) => void saved.set(key, structuredClone(value)),
      setAlarm: async () => {},
      deleteAll: async () => saved.clear(),
    },
  };
}

describe('003 AC-1414 el final que decide la alarma', () => {
  it('AC-1414/AC-1406: perder por tiempo queda guardado, no solo avisado', async () => {
    const longAgo = Date.now() - 6 * 60_000;
    const room = createRoom(
      'ABC234',
      { game: 'chess', difficulty: 'normal', boardSize: 8, hostColor: 'w', timeControl: '5+0' },
      longAgo,
    );
    takeSeat(room, longAgo);
    takeSeat(room, longAgo);
    // e2-e4: el reloj arranca, y las negras no contestan en sus cinco minutos.
    expect(isRoomError(playMove(room, 'w', { from: 12, to: 28 }, longAgo))).toBe(false);

    const saved = new Map<string, unknown>([['room', room]]);
    const state = fakeState(saved);
    const awake = new Room(state as never, {} as never);
    await state.ready();
    await awake.alarm();

    const { game, clock } = saved.get('room') as RoomState;
    expect(game).toMatchObject({ status: 'timeout', winner: 'w', endReason: 'timeout' });
    expect(clock).toMatchObject({ left: { b: 0 }, runningSince: null });
  });
});
