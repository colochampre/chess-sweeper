/**
 * Tests de integracion del servidor de LAN: levantan el servidor de verdad y hablan con el
 * por WebSocket.
 *
 * Existen porque los 83 tests de logica no cubrian ni una linea del pegamento de transporte,
 * y por ahi se colo que `wss.handleUpgrade` con `noServer: true` no emite 'connection': el
 * servidor sentaba al jugador y despues descartaba todos sus mensajes en silencio. Compilaba
 * y los tests pasaban.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import WebSocket, { type ClientOptions } from 'ws';
import {
  ABSENCE_FORFEIT_MS,
  PROTOCOL_VERSION,
  RESUME_REFUSED_MESSAGE,
  type ServerMessage,
} from '@cm/engine';
import { startServer, type RunningServer } from '../src/server.js';

let server: RunningServer;

beforeEach(async () => {
  // Puerto 0: el sistema elige uno libre, asi los tests no chocan con nada.
  server = await startServer({ port: 0, host: '127.0.0.1', clientDist: '/no-existe' });
});
afterEach(async () => {
  await server.close();
});

interface Client {
  socket: WebSocket;
  messages: ServerMessage[];
  /** Espera un mensaje de ese tipo; con `match` se puede exigir ademas una condicion. */
  waitFor: (
    type: ServerMessage['t'],
    match?: (m: ServerMessage) => boolean,
    ms?: number,
  ) => Promise<ServerMessage>;
  opened: Promise<boolean>;
  closeCode: () => number | null;
  send: (message: unknown) => void;
  bye: () => void;
}

function connect(query: string, options: ClientOptions = {}): Client {
  // Representa a un cliente al dia: manda la version del protocolo salvo que el test quiera
  // probar justamente otra. Asi los tests hablan del caso que les interesa y no del cable.
  const full = new URLSearchParams(query);
  if (!full.has('v')) full.set('v', String(PROTOCOL_VERSION));
  const socket = new WebSocket(`ws://127.0.0.1:${server.port}/ws?${full}`, options);
  const messages: ServerMessage[] = [];
  const waiters: {
    type: string;
    match: (m: ServerMessage) => boolean;
    resolve: (m: ServerMessage) => void;
  }[] = [];
  let closeCode: number | null = null;

  socket.on('message', (raw) => {
    const message = JSON.parse(String(raw)) as ServerMessage;
    messages.push(message);
    for (let i = waiters.length - 1; i >= 0; i--) {
      if (waiters[i].type === message.t && waiters[i].match(message)) {
        waiters.splice(i, 1)[0].resolve(message);
      }
    }
  });
  socket.on('close', (code) => {
    closeCode = code;
  });
  socket.on('error', () => undefined);

  const opened = new Promise<boolean>((resolve) => {
    socket.on('open', () => resolve(true));
    socket.on('error', () => resolve(false));
    socket.on('unexpected-response', () => resolve(false));
  });

  return {
    socket,
    messages,
    opened,
    closeCode: () => closeCode,
    send: (message) => socket.send(JSON.stringify(message)),
    bye: () => socket.terminate(),
    waitFor: (type, match = () => true, ms = 3000) =>
      new Promise<ServerMessage>((resolve, reject) => {
        const found = messages.find((m) => m.t === type && match(m));
        if (found) return resolve(found);
        waiters.push({ type, match, resolve });
        setTimeout(() => reject(new Error(`no llego ningun mensaje "${type}" en ${ms}ms`)), ms);
      }),
  };
}

const CREATE = 'a=create&difficulty=normal&boardSize=8&hostColor=w';

/** Comprueba que NO llega un mensaje de ese tipo en la ventana dada. */
const notReceived = async (client: Client, type: ServerMessage['t'], ms = 600): Promise<boolean> => {
  await new Promise((r) => setTimeout(r, ms));
  return !client.messages.some((m) => m.t === type);
};

describe('FR-8 el servidor de LAN atiende de verdad', () => {
  it('AC-801: un movimiento legal produce `moved` (regresion: el emit de connection)', async () => {
    const host = connect(CREATE);
    expect(await host.opened).toBe(true);
    await host.waitFor('seated');

    // Peon e2-e4: casillas 12 -> 28.
    host.send({ t: 'move', move: { from: 12, to: 28 } });
    const moved = await host.waitFor('moved');

    expect(moved.t).toBe('moved');
    if (moved.t !== 'moved') return;
    expect(moved.events.some((e) => e.type === 'hop')).toBe(true);
    expect(moved.view.turn).toBe('b');
    host.bye();
  });

  it('AC-801: un movimiento ilegal responde error y resincroniza', async () => {
    const host = connect(CREATE);
    await host.waitFor('seated');
    host.send({ t: 'move', move: { from: 0, to: 40 } });

    expect((await host.waitFor('error')).t).toBe('error');
    expect((await host.waitFor('sync')).t).toBe('sync');
    host.bye();
  });

  it('AC-801: un mensaje ilegible no tumba la conexion', async () => {
    const host = connect(CREATE);
    await host.waitFor('seated');
    host.socket.send('{ esto no es json');

    await host.waitFor('error');
    expect(host.socket.readyState).toBe(WebSocket.OPEN);
    host.bye();
  });

  it('AC-802: dos jugadores se ven y el movimiento le llega al rival', async () => {
    const host = connect(CREATE);
    const seated = await host.waitFor('seated');
    if (seated.t !== 'seated') return;

    const guest = connect(`a=join&code=${seated.code}`);
    const guestSeated = await guest.waitFor('seated');
    if (guestSeated.t !== 'seated') return;
    expect(guestSeated.color).toBe('b');

    // Cada uno recibe que el rival esta presente.
    const presence = await guest.waitFor('opponent', (m) => m.t === 'opponent' && m.connected);
    expect(presence.t === 'opponent' && presence.connected).toBe(true);

    host.send({ t: 'move', move: { from: 12, to: 28 } });
    const relayed = await guest.waitFor('moved');
    expect(relayed.t === 'moved' && relayed.view.turn).toBe('b');

    host.bye();
    guest.bye();
  });

  it('AC-803: al irse un jugador, el rival se entera', async () => {
    const host = connect(CREATE);
    const seated = await host.waitFor('seated');
    if (seated.t !== 'seated') return;

    const guest = connect(`a=join&code=${seated.code}`);
    await guest.waitFor('seated');
    // Hay que esperar al aviso de presencia concreto, no a uno cualquiera: el primero que
    // recibe el anfitrion dice que esta solo, y llegaria antes de que entre el invitado.
    await host.waitFor('opponent', (m) => m.t === 'opponent' && m.connected);

    guest.bye();
    const presence = await host.waitFor('opponent', (m) => m.t === 'opponent' && !m.connected);
    expect(presence.t === 'opponent' && presence.connected).toBe(false);
    host.bye();
  });
});

describe('FR-9 los rechazos se explican', () => {
  it('AC-901: un codigo inexistente abre el socket y dice por que se rechaza', async () => {
    const client = connect('a=join&code=ZZZZZZ');
    expect(await client.opened).toBe(true);

    const error = await client.waitFor('error');
    expect(error.t === 'error' && error.message).toMatch(/No existe/i);
    expect(error.t === 'error' && error.code).toBe('room-not-found');
    // Y cierra: el cliente no debe quedarse reintentando contra una sala que no esta.
    await new Promise((r) => setTimeout(r, 300));
    expect(client.closeCode()).toBe(4002);
  });

  it('AC-902: un origen ajeno se rechaza con 403, no cortando la conexion a secas', async () => {
    const client = connect(CREATE, { origin: 'https://evil.example.com' });
    expect(await client.opened).toBe(false);
    expect(await notReceived(client, 'seated')).toBe(true);
  });

  it('AC-903: el circuito de desarrollo (Vite en otro puerto) SI se acepta', async () => {
    const client = connect(CREATE, { origin: `http://127.0.0.1:5173` });
    expect(await client.opened).toBe(true);
    expect((await client.waitFor('seated')).t).toBe('seated');
    client.bye();
  });

  it('AC-904: parametros invalidos se rechazan antes del apreton de manos', async () => {
    const client = connect('a=borrar-todo&code=ABC234');
    expect(await client.opened).toBe(false);
  });

  it('AC-906: resume no distingue sala inexistente de token equivocado', async () => {
    const someUuid = '2f1c9a7e-3b4d-4c5e-8f90-1a2b3c4d5e6f';

    // Razon 1: la sala no existe.
    const missingRoom = connect(`a=resume&code=ZZZZZZ&token=${someUuid}`);
    const missingRoomError = await missingRoom.waitFor('error');

    // Razon 2: la sala existe, pero el token no es el de ningun asiento suyo.
    const host = connect(CREATE);
    const seated = await host.waitFor('seated');
    if (seated.t !== 'seated') return;
    const wrongToken = connect(`a=resume&code=${seated.code}&token=${someUuid}`);
    const wrongTokenError = await wrongToken.waitFor('error');

    // Las dos razones contestan el mismo mensaje, y es el que exporta el motor: no uno que
    // cada transporte redacte por su cuenta y pueda ir divergiendo.
    expect(missingRoomError.t === 'error' && missingRoomError.message).toBe(
      RESUME_REFUSED_MESSAGE,
    );
    expect(wrongTokenError.t === 'error' && wrongTokenError.message).toBe(RESUME_REFUSED_MESSAGE);

    host.bye();
  });

  it('AC-901/AC-103: join si distingue sala inexistente de sala llena', async () => {
    const missingRoom = connect('a=join&code=ZZZZZZ');
    const missingRoomError = await missingRoom.waitFor('error');

    const host = connect(CREATE);
    const seated = await host.waitFor('seated');
    if (seated.t !== 'seated') return;
    const guest = connect(`a=join&code=${seated.code}`);
    await guest.waitFor('seated');
    // Con los dos asientos ocupados, un tercero se encuentra la sala llena.
    const thirdWheel = connect(`a=join&code=${seated.code}`);
    const fullRoomError = await thirdWheel.waitFor('error');

    expect(missingRoomError.t === 'error' && missingRoomError.message).toMatch(/No existe/i);
    expect(fullRoomError.t === 'error' && fullRoomError.message).toMatch(/completa/i);
    expect(missingRoomError.t === 'error' && missingRoomError.message).not.toBe(
      fullRoomError.t === 'error' ? fullRoomError.message : undefined,
    );

    host.bye();
    guest.bye();
  });
});

describe('FR-11 abandonar una partida', () => {
  it('AC-1102/AC-1107: al abandonar, el rival recibe el final por el mismo evento `end`', async () => {
    const host = connect(CREATE);
    const seated = await host.waitFor('seated');
    if (seated.t !== 'seated') return;

    const guest = connect(`a=join&code=${seated.code}`);
    const guestSeated = await guest.waitFor('seated');
    if (guestSeated.t !== 'seated') return;
    await host.waitFor('opponent', (m) => m.t === 'opponent' && m.connected);

    host.send({ t: 'leave' });

    const ended = await guest.waitFor('moved');
    if (ended.t !== 'moved') return;
    expect(ended.events).toEqual([
      { type: 'end', status: 'abandoned', winner: guestSeated.color, reason: 'abandoned' },
    ]);
    // Y la vista que acompana al evento ya viene con la partida terminada.
    expect(ended.view.status).toBe('abandoned');
    expect(ended.view.winner).toBe(guestSeated.color);

    host.bye();
    guest.bye();
  });

  it('AC-1103: caerse no termina la partida, solo marca ausencia', async () => {
    const host = connect(CREATE);
    const seated = await host.waitFor('seated');
    if (seated.t !== 'seated') return;

    const guest = connect(`a=join&code=${seated.code}`);
    await guest.waitFor('seated');
    await host.waitFor('opponent', (m) => m.t === 'opponent' && m.connected);

    // Se corta sin avisar: el rival se entera de la ausencia, pero nadie gana todavia.
    guest.bye();
    await host.waitFor('opponent', (m) => m.t === 'opponent' && !m.connected);
    expect(await notReceived(host, 'moved')).toBe(true);

    host.bye();
  });

  it('AC-1109: al ausentarse el rival, el que espera recibe cuanto le queda', async () => {
    const host = connect(CREATE);
    const seated = await host.waitFor('seated');
    if (seated.t !== 'seated') return;

    const guest = connect(`a=join&code=${seated.code}`);
    await guest.waitFor('seated');
    await host.waitFor('opponent', (m) => m.t === 'opponent' && m.connected);

    guest.bye();
    // Hay que exigir el plazo en el propio criterio: el anfitrion ya recibio un aviso de
    // ausencia cuando estaba solo en la sala, y ese no lleva plazo porque entonces no habia
    // rival a quien dar la victoria.
    const away = await host.waitFor(
      'opponent',
      (m) => m.t === 'opponent' && !m.connected && m.msLeft !== undefined,
    );
    if (away.t !== 'opponent') return;

    // El plazo llega y es el que corresponde: recien empieza a correr.
    expect(away.msLeft).toBeGreaterThan(ABSENCE_FORFEIT_MS - 5_000);
    expect(away.msLeft).toBeLessThanOrEqual(ABSENCE_FORFEIT_MS);

    host.bye();
  });

  it('AC-1108: quien abandona libera su asiento y puede volver a entrar por el codigo', async () => {
    const host = connect(CREATE);
    const seated = await host.waitFor('seated');
    if (seated.t !== 'seated') return;

    const guest = connect(`a=join&code=${seated.code}`);
    await guest.waitFor('seated');
    await host.waitFor('opponent', (m) => m.t === 'opponent' && m.connected);

    host.send({ t: 'leave' });
    await guest.waitFor('moved');
    host.bye();

    // El asiento quedo libre: entrar con el codigo ya no responde "la sala esta completa".
    const again = connect(`a=join&code=${seated.code}`);
    const backSeated = await again.waitFor('seated');
    expect(backSeated.t).toBe('seated');

    guest.bye();
    again.bye();
  });

  it('AC-1105: irse antes de que llegue el rival deja el asiento libre', async () => {
    const host = connect(CREATE);
    const seated = await host.waitFor('seated');
    if (seated.t !== 'seated') return;

    host.send({ t: 'leave' });
    await new Promise((r) => setTimeout(r, 200));

    // La sala sigue admitiendo a alguien: no quedo un asiento fantasma ocupandola.
    const other = connect(`a=join&code=${seated.code}`);
    const otherSeated = await other.waitFor('seated');
    expect(otherSeated.t).toBe('seated');

    host.bye();
    other.bye();
  });
});

describe('FR-11 se sabe que el rival se fue, y el reloj para', () => {
  const seatTwo = async (query = CREATE): Promise<{ host: Client; guest: Client }> => {
    const host = connect(query);
    const seated = await host.waitFor('seated');
    if (seated.t !== 'seated') throw new Error('el anfitrion no se sento');
    const guest = connect(`a=join&code=${seated.code}`);
    await guest.waitFor('seated');
    await host.waitFor('opponent', (m) => m.t === 'opponent' && m.connected);
    return { host, guest };
  };

  const agreeDraw = async (host: Client, guest: Client): Promise<void> => {
    host.send({ t: 'draw' });
    await guest.waitFor('draw', (m) => m.t === 'draw' && m.theirs);
    guest.send({ t: 'draw' });
    await host.waitFor('moved', (m) => m.t === 'moved' && m.view.status === 'draw');
    await guest.waitFor('moved', (m) => m.t === 'moved' && m.view.status === 'draw');
  };

  const gone = (m: ServerMessage): boolean => m.t === 'opponent' && m.left === true;

  it('AC-1414: acordadas las tablas, a los dos les llega el reloj parado y cobrado', async () => {
    const { host, guest } = await seatTwo(`${CREATE}&timeControl=5%2B2`);
    host.send({ t: 'move', move: { from: 1, to: 16 } });
    await guest.waitFor('clock', (m) => m.t === 'clock' && m.running === 'b');
    await new Promise((r) => setTimeout(r, 50));

    await agreeDraw(host, guest);

    for (const client of [host, guest]) {
      const clock = await client.waitFor(
        'clock',
        (m) => m.t === 'clock' && m.running === null && m.left.b < 300_000,
      );
      expect(clock.t).toBe('clock');
    }

    host.bye();
    guest.bye();
  });

  it('AC-1110: irse en mitad de la partida avisa de que se fue y para el reloj', async () => {
    const { host, guest } = await seatTwo(`${CREATE}&timeControl=5%2B2`);
    host.send({ t: 'move', move: { from: 1, to: 16 } });
    await guest.waitFor('clock', (m) => m.t === 'clock' && m.running === 'b');
    guest.messages.length = 0;

    host.send({ t: 'leave' });

    expect(await guest.waitFor('opponent', gone)).toMatchObject({ connected: false, left: true });
    await guest.waitFor('clock', (m) => m.t === 'clock' && m.running === null);

    host.bye();
    guest.bye();
  });

  it('AC-1110: irse con la partida terminada tambien avisa, y olvida la revancha', async () => {
    const { host, guest } = await seatTwo();
    await agreeDraw(host, guest);
    guest.send({ t: 'rematch' });
    await host.waitFor('rematch', (m) => m.t === 'rematch' && m.theirs);
    guest.messages.length = 0;

    host.send({ t: 'leave' });

    expect(await guest.waitFor('opponent', gone)).toMatchObject({ connected: false, left: true });
    await guest.waitFor('rematch', (m) => m.t === 'rematch' && !m.mine && !m.theirs);
    // El resultado ya estaba: no se vuelve a mandar ningun final.
    expect(guest.messages.some((m) => m.t === 'moved')).toBe(false);

    host.bye();
    guest.bye();
  });

  it('AC-1111: caerse con la partida terminada no es irse, y retira su revancha', async () => {
    const { host, guest } = await seatTwo();
    await agreeDraw(host, guest);
    guest.send({ t: 'rematch' });
    await host.waitFor('rematch', (m) => m.t === 'rematch' && m.theirs);
    host.messages.length = 0;

    guest.bye();

    const away = await host.waitFor('opponent', (m) => m.t === 'opponent' && !m.connected);
    expect(away).not.toHaveProperty('left');
    await host.waitFor('rematch', (m) => m.t === 'rematch' && !m.theirs);

    host.bye();
  });
});

describe('FR-12 la revancha se acuerda', () => {
  it('AC-1203: pedir revancha en plena partida se rechaza con su motivo', async () => {
    const host = connect(CREATE);
    const seated = await host.waitFor('seated');
    if (seated.t !== 'seated') return;

    const guest = connect(`a=join&code=${seated.code}`);
    await guest.waitFor('seated');
    await host.waitFor('opponent', (m) => m.t === 'opponent' && m.connected);

    host.send({ t: 'rematch' });

    const refused = await host.waitFor('error');
    expect(refused.t === 'error' && refused.message).toMatch(/no ha terminado/i);
    // Y nadie ha reiniciado nada: el rival no recibe un asiento nuevo.
    expect(await notReceived(guest, 'rematch')).toBe(true);

    host.bye();
    guest.bye();
  });

  it('AC-1204: tras un abandono, la revancha no deja al que se queda solo en la sala', async () => {
    const host = connect(CREATE);
    const seated = await host.waitFor('seated');
    if (seated.t !== 'seated') return;

    const guest = connect(`a=join&code=${seated.code}`);
    await guest.waitFor('seated');
    await host.waitFor('opponent', (m) => m.t === 'opponent' && m.connected);

    host.send({ t: 'leave' });
    await guest.waitFor('moved');
    host.bye();

    // El rival se fue: no hay con quien acordar, asi que se dice en vez de arrancar solo.
    guest.send({ t: 'rematch' });
    const refused = await guest.waitFor('error');
    expect(refused.t === 'error' && refused.message).toMatch(/rival/i);

    guest.bye();
  });
});

describe('FR-13 ofrecer tablas', () => {
  /** Deja la sala con los dos sentados y la partida en curso. */
  const bothSeated = async (): Promise<{ host: Client; guest: Client }> => {
    const host = connect(CREATE);
    const seated = await host.waitFor('seated');
    if (seated.t !== 'seated') throw new Error('el anfitrion no se sento');

    const guest = connect(`a=join&code=${seated.code}`);
    await guest.waitFor('seated');
    await host.waitFor('opponent', (m) => m.t === 'opponent' && m.connected);
    return { host, guest };
  };

  it('AC-1301: una sola oferta llega al rival y no termina la partida', async () => {
    const { host, guest } = await bothSeated();

    host.send({ t: 'draw' });

    // Al rival le llega que se la han ofrecido; a quien ofrece, que esta esperando.
    const theirs = await guest.waitFor('draw');
    expect(theirs).toMatchObject({ t: 'draw', mine: false, theirs: true });
    const mine = await host.waitFor('draw');
    expect(mine).toMatchObject({ t: 'draw', mine: true, theirs: false });

    // Y la partida sigue: nadie ha recibido un final.
    expect(await notReceived(guest, 'moved')).toBe(true);

    host.bye();
    guest.bye();
  });

  it('AC-1310: aceptada, el final por acuerdo llega a los dos', async () => {
    const { host, guest } = await bothSeated();

    host.send({ t: 'draw' });
    await guest.waitFor('draw');
    guest.send({ t: 'draw' });

    // Mismo evento `end` que cualquier otro final, y le llega a los dos asientos.
    for (const client of [host, guest]) {
      const ended = await client.waitFor('moved');
      expect(ended.t === 'moved' && ended.events).toContainEqual({
        type: 'end',
        status: 'draw',
        winner: null,
        reason: 'agreed-draw',
      });
      expect(ended.t === 'moved' && ended.view.status).toBe('draw');
      expect(ended.t === 'moved' && ended.view.winner).toBeNull();
    }

    host.bye();
    guest.bye();
  });
  it('AC-1305: el rechazo llega a quien ofrecio, no se queda en silencio', async () => {
    const { host, guest } = await bothSeated();

    host.send({ t: 'draw' });
    await guest.waitFor('draw', (m) => m.t === 'draw' && m.theirs);

    guest.send({ t: 'draw-decline' });

    // Quien ofrecio se entera de que ya no hay oferta en pie.
    const cleared = await host.waitFor('draw', (m) => m.t === 'draw' && !m.mine);
    expect(cleared).toMatchObject({ t: 'draw', mine: false, theirs: false });
    // Y la partida sigue: rechazar no termina nada.
    expect(await notReceived(host, 'moved')).toBe(true);

    host.bye();
    guest.bye();
  });
  it('AC-1306: al mover el rival, la oferta se retira TAMBIEN en el HUD de los dos', async () => {
    const { host, guest } = await bothSeated();

    host.send({ t: 'draw' });
    await guest.waitFor('draw', (m) => m.t === 'draw' && m.theirs);

    // Caballos de esquinas opuestas (b1-a3 y g8-h6): con peones centrales, la explosion de
    // una mina bajo el primero puede dejar un crater justo donde iba el segundo, y entonces
    // el test se cuelga esperando una jugada que el servidor rechaza con razon.
    host.send({ t: 'move', move: { from: 1, to: 16 } });
    await guest.waitFor('moved');
    guest.send({ t: 'move', move: { from: 62, to: 47 } });

    // Sin esto los botones de aceptar y rechazar se quedan puestos, y pulsar "aceptar"
    // despues de mover vuelve a ofrecer tablas sin que el jugador lo pida.
    const gone = await guest.waitFor('draw', (m) => m.t === 'draw' && !m.theirs);
    expect(gone).toMatchObject({ t: 'draw', mine: false, theirs: false });
    const cleared = await host.waitFor('draw', (m) => m.t === 'draw' && !m.mine);
    expect(cleared.t === 'draw' && cleared.movesLeft).toBeGreaterThan(0); // tiene que esperar

    host.bye();
    guest.bye();
  });
});

describe('FR-9 la version del protocolo se comprueba', () => {
  it('AC-905: una version vieja recibe el motivo y un cierre que no se reintenta', async () => {
    const stale = connect(`${CREATE}&v=${PROTOCOL_VERSION - 1}`);

    // El socket SI se abre: es la unica forma de que al jugador le llegue el motivo.
    expect(await stale.opened).toBe(true);
    const refused = await stale.waitFor('error');
    expect(refused.t === 'error' && refused.message).toMatch(/recarga/i);
    // Y no se sienta a nadie con un cable que no se entiende.
    expect(await notReceived(stale, 'seated')).toBe(true);

    stale.bye();
  });

  it('AC-905: un cliente que no manda version tampoco entra', async () => {
    // Anterior a que el campo existiera, que es exactamente un cliente viejo.
    const ancient = connect(`${CREATE}&v=`);

    const refused = await ancient.waitFor('error');
    expect(refused.t === 'error' && refused.message).toMatch(/recarga/i);
    expect(await notReceived(ancient, 'seated')).toBe(true);

    ancient.bye();
  });

  it('AC-503: con la version al dia se entra con normalidad', async () => {
    const current = connect(CREATE);

    expect(await current.opened).toBe(true);
    expect((await current.waitFor('seated')).t).toBe('seated');

    current.bye();
  });
});

describe('FR-14 el reloj por el cable', () => {
  const TIMED = `${CREATE}&timeControl=5%2B2`;

  it('AC-1403: al sentarse los dos el reloj llega, pero parado hasta la primera jugada', async () => {
    const host = connect(TIMED);
    const seated = await host.waitFor('seated');
    if (seated.t !== 'seated') return;

    const guest = connect(`a=join&code=${seated.code}`);
    await guest.waitFor('seated');

    // Llega entero y sin correr: acomodarse no puede costar tiempo.
    for (const client of [host, guest]) {
      const clock = await client.waitFor('clock', (m) => m.t === 'clock' && m.running === null);
      expect(clock).toMatchObject({ t: 'clock', left: { w: 300_000, b: 300_000 } });
    }

    host.bye();
    guest.bye();
  });

  it('AC-1403: la primera jugada de las blancas lo pone en marcha', async () => {
    const host = connect(TIMED);
    const seated = await host.waitFor('seated');
    if (seated.t !== 'seated') return;
    const guest = connect(`a=join&code=${seated.code}`);
    await guest.waitFor('seated');
    await host.waitFor('clock');

    host.send({ t: 'move', move: { from: 1, to: 16 } });

    const running = await guest.waitFor('clock', (m) => m.t === 'clock' && m.running === 'b');
    // Esa jugada arranca el reloj: no se cobra ni suma incremento.
    expect(running.t === 'clock' && running.left.w).toBe(300_000);

    host.bye();
    guest.bye();
  });

  it('AC-1404: tras mover, el reloj que llega ya trae el descuento y el incremento', async () => {
    const host = connect(TIMED);
    const seated = await host.waitFor('seated');
    if (seated.t !== 'seated') return;
    const guest = connect(`a=join&code=${seated.code}`);
    await guest.waitFor('seated');
    await host.waitFor('clock');

    // La primera arranca el reloj; la segunda ya se cobra.
    host.send({ t: 'move', move: { from: 1, to: 16 } });
    await guest.waitFor('clock', (m) => m.t === 'clock' && m.running === 'b');
    guest.send({ t: 'move', move: { from: 62, to: 47 } });

    const after = await host.waitFor('clock', (m) => m.t === 'clock' && m.running === 'w');
    // Movio casi al instante, asi que el incremento le deja por encima de los 5 minutos.
    expect(after.t === 'clock' && after.left.b).toBeGreaterThan(300_000);
    // El propio ya esta corriendo, asi que va por debajo del inicial, no clavado en el.
    expect(after.t === 'clock' && after.left.w).toBeLessThanOrEqual(300_000);
    expect(after.t === 'clock' && after.left.w).toBeGreaterThan(299_000);

    host.bye();
    guest.bye();
  });

  it('AC-1408: al irse el rival, el reloj deja de correr para los dos', async () => {
    const host = connect(TIMED);
    const seated = await host.waitFor('seated');
    if (seated.t !== 'seated') return;
    const guest = connect(`a=join&code=${seated.code}`);
    await guest.waitFor('seated');
    await host.waitFor('clock');

    guest.bye();

    const paused = await host.waitFor('clock', (m) => m.t === 'clock' && m.running === null);
    expect(paused.t === 'clock' && paused.running).toBeNull();

    host.bye();
  });

  it('AC-1401: una sala sin control de tiempo no manda reloj', async () => {
    const host = connect(CREATE);
    const seated = await host.waitFor('seated');
    if (seated.t !== 'seated') return;
    const guest = connect(`a=join&code=${seated.code}`);
    await guest.waitFor('seated');

    expect(await notReceived(host, 'clock')).toBe(true);

    host.bye();
    guest.bye();
  });
});

describe('FR-14 la oferta viaja con la jugada', () => {
  it('AC-1413: la oferta llega al rival despues de aplicarse el movimiento', async () => {
    const host = connect(CREATE);
    const seated = await host.waitFor('seated');
    if (seated.t !== 'seated') return;
    const guest = connect(`a=join&code=${seated.code}`);
    await guest.waitFor('seated');
    await host.waitFor('opponent', (m) => m.t === 'opponent' && m.connected);

    host.send({ t: 'move', move: { from: 1, to: 16 }, offerDraw: true });

    // La jugada llega, y la oferta con ella: el rival la piensa en su propio turno.
    await guest.waitFor('moved');
    const offered = await guest.waitFor('draw', (m) => m.t === 'draw' && m.theirs);
    expect(offered).toMatchObject({ t: 'draw', mine: false, theirs: true });

    host.bye();
    guest.bye();
  });

  it('AC-1413: si la oferta no se puede, la jugada queda igual', async () => {
    const host = connect(CREATE);
    const seated = await host.waitFor('seated');
    if (seated.t !== 'seated') return;
    const guest = connect(`a=join&code=${seated.code}`);
    await guest.waitFor('seated');
    await host.waitFor('opponent', (m) => m.t === 'opponent' && m.connected);

    // Ofrece, el rival rechaza, y vuelve a ofrecer con su jugada antes de tiempo.
    host.send({ t: 'draw' });
    await guest.waitFor('draw', (m) => m.t === 'draw' && m.theirs);
    guest.send({ t: 'draw-decline' });
    await host.waitFor('draw', (m) => m.t === 'draw' && !m.mine);

    host.send({ t: 'move', move: { from: 1, to: 16 }, offerDraw: true });

    const refused = await host.waitFor('error');
    expect(refused.t === 'error' && refused.message).toMatch(/jugadas/i);
    // Deshacer el movimiento por una oferta rechazada seria mucho peor que no ofrecer.
    await guest.waitFor('moved');

    host.bye();
    guest.bye();
  });
});

describe('FR-2 emparejamiento por el cable', () => {
  const MATCH = 'a=match&difficulty=normal&boardSize=8&hostColor=random&timeControl=none';

  it('AC-201: dos que piden lo mismo acaban en la misma sala', async () => {
    const first = connect(MATCH);
    const a = await first.waitFor('seated');
    if (a.t !== 'seated') return;

    const second = connect(MATCH);
    const b = await second.waitFor('seated');
    if (b.t !== 'seated') return;

    // Misma sala y un color cada uno: emparejar se resuelve a un create y un join de los de
    // siempre, asi que el reparto lo hace la sala como en AC-102 de 003.
    expect(b.code).toBe(a.code);
    expect(b.color).not.toBe(a.color);

    // Y el rival esta presente de verdad, que es lo que no cubre ningun test de logica.
    await first.waitFor('opponent', (m) => m.t === 'opponent' && m.connected);

    first.bye();
    second.bye();
  });

  it('AC-101: quien pide otros ajustes no empareja, abre su propia sala', async () => {
    const first = connect(MATCH);
    const a = await first.waitFor('seated');
    if (a.t !== 'seated') return;

    const other = connect(MATCH.replace('timeControl=none', 'timeControl=10%2B5'));
    const b = await other.waitFor('seated');
    if (b.t !== 'seated') return;

    expect(b.code).not.toBe(a.code);

    first.bye();
    other.bye();
  });

  it('AC-301: quien se va deja de estar disponible, y el siguiente no hereda su sala', async () => {
    const first = connect(MATCH);
    const a = await first.waitFor('seated');
    if (a.t !== 'seated') return;

    // Se va antes de que llegue nadie. Sin dar de baja la entrada, el siguiente se sentaria
    // en su sala y esperaria a alguien que no vuelve, para ganar por abandono a los dos
    // minutos una partida que nunca empezo.
    first.bye();
    await new Promise((resolve) => setTimeout(resolve, 50));

    const second = connect(MATCH);
    const b = await second.waitFor('seated');
    if (b.t !== 'seated') return;

    expect(b.code).not.toBe(a.code);

    second.bye();
  });
});
