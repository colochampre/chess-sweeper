/**
 * Servidor de partidas sobre Node, para desarrollo y para jugar en LAN.
 *
 * En produccion el que manda es el Worker de Cloudflare (`packages/worker`). Los dos
 * comparten la logica de sala de `@cm/engine`; aqui solo esta el pegamento de Node.
 *
 * Se exporta como funcion arrancable, no como efecto secundario de importar el modulo,
 * para que los tests puedan levantarlo, hablar con el de verdad y apagarlo.
 */
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { extname, join, normalize } from 'node:path';
import type { Duplex } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, type WebSocket } from 'ws';
import {
  CLOSE_REFUSED,
  CLOSE_REPLACED,
  BAD_MESSAGE_MESSAGE,
  NOT_IN_ROOM_MESSAGE,
  PROTOCOL_STALE_MESSAGE,
  ROOM_NOT_FOUND_MESSAGE,
  UNKNOWN_MESSAGE_MESSAGE,
  RESUME_REFUSED_MESSAGE,
  WS_PATH,
  absenceMsLeft,
  createRace,
  createRoom,
  forfeitAbsent,
  forfeitAbsentRace,
  generateRoomCode,
  matchKey,
  resolveMatch,
  isOriginAllowed,
  isProtocolCurrent,
  errorMessage,
  isRoomError,
  roomErrorMessage,
  isRaceStale,
  isStale,
  leaveRace,
  leaveRoom,
  markDisconnected,
  markRaceDisconnected,
  opponentOf,
  parseIntent,
  playMove,
  raceViewFor,
  clockMsLeft,
  clockRunningFor,
  declineDraw,
  drawMovesLeft,
  flagFallsAt,
  forfeitTimeout,
  hasRivalLeft,
  offerDraw,
  requestRematch,
  resumeRaceSeat,
  resumeSeat,
  setRaceReady,
  sweepRace,
  takeRaceSeat,
  takeSeat,
  viewFor,
  type ClientMessage,
  type Color,
  type GameEvent,
  type QueueEntry,
  type RaceRoom,
  type RaceSeat,
  type RoomState,
  type Seat,
  type ServerMessage,
} from '@cm/engine';

const DEFAULT_DIST = fileURLToPath(new URL('../../client/dist', import.meta.url));

/** Un movimiento son unas decenas de bytes; por encima de esto es basura o un ataque. */
const MAX_MESSAGE_BYTES = 4 * 1024;
/** Cada cuanto se revisan abandonos por ausencia y salas caducadas. */
const SWEEP_MS = 30_000;
/** Cada cuanto se comprueba que las conexiones siguen vivas. */
const HEARTBEAT_MS = 30_000;

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

export interface ServerOptions {
  port?: number;
  host?: string;
  clientDist?: string;
  allowedOrigins?: string[];
}

export interface RunningServer {
  port: number;
  close: () => Promise<void>;
}

export async function startServer(options: ServerOptions = {}): Promise<RunningServer> {
  const clientDist = options.clientDist ?? DEFAULT_DIST;
  const rooms = new Map<string, RoomState>();
  /** Las carreras de buscaminas (006 FR-5). Aparte porque no comparten casi nada con las otras. */
  const races = new Map<string, RaceRoom>();
  /**
   * La cola de emparejamiento: por cada combinacion de ajustes, la sala que esta esperando
   * rival (AC-103 de 005). La mantiene este pegamento y no la sala, que sigue sin saber que
   * existe una cola (AC-401).
   */
  const waiting = new Map<string, QueueEntry>();
  /** Da de baja la sala de la cola, este donde este. Se llama al llenarse y al vaciarse. */
  const unqueue = (code: string): void => {
    for (const [key, entry] of waiting) if (entry.code === code) waiting.delete(key);
  };
  /** Sockets sentados en cada sala, para poder difundir. */
  const members = new Map<string, Map<Color, WebSocket>>();

  interface Session {
    room: RoomState;
    color: Color;
    /** Identifica esta conexion; ver `markDisconnected` en el motor. */
    session: string;
    alive: boolean;
  }
  const sessions = new Map<WebSocket, Session>();
  /** Lo mismo para quien esta en una carrera: un socket esta en uno de los dos mapas. */
  const racers = new Map<WebSocket, Omit<Session, 'room'> & { room: RaceRoom }>();
  /** Temporizador de bandera por sala; ver `scheduleFlag`. */
  const flagTimers = new Map<string, ReturnType<typeof setTimeout>>();

  const send = (socket: WebSocket, message: ServerMessage): void => {
    if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(message));
  };

  /** Rechazo con motivo: el cliente recibe el porque y deja de reintentar. */
  const refuse = (socket: WebSocket, error: ServerMessage): void => {
    send(socket, error);
    socket.close(CLOSE_REFUSED, 'refused');
  };

  function serveStatic(req: IncomingMessage, res: ServerResponse): void {
    if (!existsSync(clientDist)) {
      res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('Servidor de Chess Minesweeper en marcha. Compila el cliente con `npm run build`.');
      return;
    }
    const url = (req.url ?? '/').split('?')[0];
    const relative = normalize(decodeURIComponent(url)).replace(/^(\.\.[/\\])+/, '');
    let file = join(clientDist, relative);
    if (!file.startsWith(clientDist) || !existsSync(file) || statSync(file).isDirectory()) {
      file = join(clientDist, 'index.html');
    }
    res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
    createReadStream(file).pipe(res);
  }

  function broadcastPresence(room: RoomState): void {
    for (const color of ['w', 'b'] as const) {
      const socket = members.get(room.code)?.get(color);
      if (!socket) continue;
      const rival = opponentOf(color);
      // Si el rival esta ausente, se manda tambien cuanto le queda: esperar sin saber
      // cuanto obliga a elegir entre quedarse a ciegas o irse.
      const msLeft = absenceMsLeft(room, rival);
      send(socket, {
        t: 'opponent',
        connected: room.seats[rival]?.connected === true,
        ...(hasRivalLeft(room, color) ? { left: true } : {}),
        ...(msLeft === null ? {} : { msLeft }),
      });
    }
  }

  /** Los eventos llegan a los dos asientos con la vista de cada uno, sea un movimiento
   * o un final por abandono: el cliente no necesita distinguirlos. */
  function broadcastEvents(room: RoomState, events: GameEvent[]): void {
    if (events.length === 0) return;
    for (const seatColor of ['w', 'b'] as const) {
      // Un asiento liberado (quien acaba de abandonar) ya no recibe: el Worker resuelve sus
      // sockets por asiento, asi que sin esto los dos transportes no se comportarian igual.
      if (!room.seats[seatColor]) continue;
      const target = members.get(room.code)?.get(seatColor);
      if (target) send(target, { t: 'moved', events, view: viewFor(room, seatColor) });
    }
  }

  /** Quien ha pedido la revancha, para que el boton diga si esta esperando o le esperan. */
  function broadcastRematchState(room: RoomState): void {
    for (const color of ['w', 'b'] as const) {
      const target = members.get(room.code)?.get(color);
      if (!target) continue;
      send(target, {
        t: 'rematch',
        mine: room.seats[color]?.wantsRematch === true,
        theirs: room.seats[opponentOf(color)]?.wantsRematch === true,
      });
    }
  }

  /**
   * El reloj de la sala. Se manda lo que le queda a cada uno en ESTE instante; el cliente
   * apunta cuando lo recibio y descuenta desde ahi (AC-1412).
   */
  function broadcastClock(room: RoomState): void {
    if (room.clock === null) return;
    const running = clockRunningFor(room);
    const at = Date.now();
    const left = {
      w: clockMsLeft(room.clock, 'w', running, at),
      b: clockMsLeft(room.clock, 'b', running, at),
    };
    for (const color of ['w', 'b'] as const) {
      const target = members.get(room.code)?.get(color);
      if (target) send(target, { t: 'clock', left, running });
    }
  }

  /**
   * Despierta en el instante exacto en que caeria la bandera (AC-1406). El barrido periodico
   * no sirve para esto: con el, se perderia medio minuto tarde o se moveria con un tiempo
   * que ya no se tenia. Se reprograma en cada cosa que mueva el reloj.
   */
  function scheduleFlag(room: RoomState): void {
    const pending = flagTimers.get(room.code);
    if (pending !== undefined) clearTimeout(pending);
    flagTimers.delete(room.code);
    if (room.clock === null) return;

    const falls = flagFallsAt(room.clock, clockRunningFor(room));
    if (falls === null) return;
    const timer = setTimeout(() => {
      flagTimers.delete(room.code);
      const out = forfeitTimeout(room);
      if (out === null) return;
      broadcastEvents(room, out.events);
      broadcastClock(room);
    }, Math.max(0, falls - Date.now()));
    // Un temporizador pendiente no puede impedir que el proceso termine.
    timer.unref?.();
    flagTimers.set(room.code, timer);
  }

  /** Lo que hay que rehacer cada vez que el reloj cambia de estado. */
  function clockChanged(room: RoomState): void {
    broadcastClock(room);
    scheduleFlag(room);
  }

  /** Quien ha ofrecido tablas, por el mismo motivo: una oferta muda no se ve. */
  function broadcastDrawState(room: RoomState): void {
    for (const color of ['w', 'b'] as const) {
      const target = members.get(room.code)?.get(color);
      if (!target) continue;
      send(target, {
        t: 'draw',
        mine: room.seats[color]?.offersDraw === true,
        theirs: room.seats[opponentOf(color)]?.offersDraw === true,
        movesLeft: drawMovesLeft(room, color),
      });
    }
  }

  /** Pone el socket en su asiento y echa al que hubiera en el. */
  function attach(socket: WebSocket, code: string, color: Color): void {
    const roomMembers = members.get(code) ?? new Map<Color, WebSocket>();
    const previous = roomMembers.get(color);
    if (previous && previous !== socket) previous.close(CLOSE_REPLACED, 'Sesion reemplazada');
    roomMembers.set(color, socket);
    members.set(code, roomMembers);
  }

  function seat(socket: WebSocket, room: RoomState, taken: Seat): void {
    const { color, token, session } = taken;
    attach(socket, room.code, color);
    sessions.set(socket, { room, color, session, alive: true });
    sendSeated(socket, room, color, token);
    broadcastPresence(room);
    clockChanged(room);
  }

  function sendSeated(socket: WebSocket, room: RoomState, color: Color, token: string): void {
    send(socket, {
      t: 'seated',
      code: room.code,
      color,
      token,
      game: room.settings.game ?? 'mined',
      view: viewFor(room, color),
    });
  }

  /** La carrera entera a cada uno, desde su lado. */
  function broadcastRace(room: RaceRoom): void {
    for (const color of ['w', 'b'] as const) sendRace(room, color);
  }

  function sendRace(room: RaceRoom, color: Color): void {
    const target = members.get(room.code)?.get(color);
    if (target && room.seats[color]) send(target, { t: 'race', race: raceViewFor(room, color) });
  }

  function seatRacer(socket: WebSocket, room: RaceRoom, taken: RaceSeat): void {
    const { color, token, session } = taken;
    attach(socket, room.code, color);
    racers.set(socket, { room, color, session, alive: true });
    send(socket, { t: 'race-seated', code: room.code, token });
    broadcastRace(room);
  }

  function onRaceMessage(socket: WebSocket, room: RaceRoom, color: Color, message: ClientMessage): void {
    switch (message?.t) {
      case 'ready':
        if (setRaceReady(room, color, message.ready === true)) broadcastRace(room);
        return;
      case 'sweep':
        // Una accion que no hace nada no es un error: pulsar una casilla que se acaba de abrir
        // es lo normal con dos clics seguidos. Pero se contesta igual, a quien la mando: su
        // cliente ya la ha dibujado y tiene que saber en que quedo (AC-522 de 006).
        if (sweepRace(room, color, message)) broadcastRace(room);
        else sendRace(room, color);
        return;
      case 'leave':
        leaveRace(room, color);
        broadcastRace(room);
        return socket.close(1000, 'Salida voluntaria');
      default:
        return send(socket, errorMessage(UNKNOWN_MESSAGE_MESSAGE, 'unknown-message'));
    }
  }

  const server = createServer(serveStatic);
  const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_MESSAGE_BYTES });

  /** Rechazo antes del apreton de manos: se responde HTTP en vez de cortar a lo bruto. */
  const rejectUpgrade = (socket: Duplex, status: number, reason: string): void => {
    socket.write(`HTTP/1.1 ${status} ${reason}\r\nConnection: close\r\n\r\n`);
    socket.destroy();
  };

  server.on('upgrade', (req, socket, head) => {
    const host = req.headers.host ?? 'localhost';
    const url = new URL(req.url ?? '/', `http://${host}`);
    if (url.pathname !== WS_PATH) return rejectUpgrade(socket, 404, 'Not Found');

    if (!isOriginAllowed({ origin: req.headers.origin ?? null, host, allowed: options.allowedOrigins })) {
      return rejectUpgrade(socket, 403, 'Forbidden');
    }

    // La version manda sobre el resto: a un cliente viejo, "parametros invalidos" no le
    // sirve de nada, y ademas sus parametros pueden ser invalidos justo por ser viejo.
    const stale = !isProtocolCurrent(url.searchParams);
    const intent = stale ? null : parseIntent(url.searchParams);
    if (!stale && intent === null) return rejectUpgrade(socket, 400, 'Bad Request');

    wss.handleUpgrade(req, socket, head, (ws, request) => {
      // Con `noServer: true` nadie emite 'connection' por nosotros: hay que hacerlo aqui.
      // Sin esta linea el socket se conecta pero no escucha nada, y todos los movimientos
      // se descartan en silencio.
      wss.emit('connection', ws, request);

      // Este si se rechaza DESPUES del apreton de manos, a proposito: el navegador no le
      // deja leer al cliente el motivo de un upgrade fallido, y este es el unico rechazo
      // que el jugador puede arreglar solo. Ver AC-905.
      if (intent === null) return refuse(ws, errorMessage(PROTOCOL_STALE_MESSAGE, 'protocol-stale'));

      // `match` se resuelve aqui a una de las dos acciones de siempre: si hay alguien
      // esperando con estos ajustes se entra a su sala, y si no se crea una y se espera
      // (AC-201 de 005). No hay un tipo de sala nuevo.
      if (intent.a === 'match') {
        const key = matchKey(intent);
        const outcome = resolveMatch(waiting.get(key) ?? null, Date.now());
        if (outcome.a === 'join') {
          // La entrada se descarta pase lo que pase: si la sala ya no admite a nadie no se
          // vuelve a ofrecer, y si admite es porque acaba de llenarse (AC-402).
          waiting.delete(key);
          const race = races.get(outcome.code);
          if (race !== undefined) {
            const taken = takeRaceSeat(race);
            if (!isRoomError(taken)) return seatRacer(ws, race, taken);
          }
          const room = rooms.get(outcome.code);
          if (room !== undefined) {
            const taken = takeSeat(room);
            if (!isRoomError(taken)) return seat(ws, room, taken);
          }
        }
      }

      if (intent.a === 'create' || intent.a === 'match') {
        let code = generateRoomCode();
        while (rooms.has(code) || races.has(code)) code = generateRoomCode();
        // Quien no encontro rival se queda esperando por sus ajustes.
        if (intent.a === 'match') waiting.set(matchKey(intent), { code, since: Date.now() });
        if (intent.game === 'race') {
          const race = createRace(code, intent.level);
          races.set(code, race);
          const taken = takeRaceSeat(race);
          if (isRoomError(taken)) return refuse(ws, roomErrorMessage(taken));
          return seatRacer(ws, race, taken);
        }
        const room = createRoom(code, intent);
        rooms.set(code, room);
        const taken = takeSeat(room);
        if (isRoomError(taken)) return refuse(ws, roomErrorMessage(taken));
        return seat(ws, room, taken);
      }

      const race = races.get(intent.code);
      if (race !== undefined) {
        const taken = intent.a === 'join' ? takeRaceSeat(race) : resumeRaceSeat(race, intent.token);
        if (isRoomError(taken)) return refuse(ws, roomErrorMessage(taken));
        return seatRacer(ws, race, taken);
      }

      const room = rooms.get(intent.code);
      if (room === undefined) {
        // `resume` contesta lo mismo que un token equivocado (RESUME_REFUSED_MESSAGE): que la
        // sala no exista no puede distinguirse desde fuera de que exista con otro asiento.
        // `join` si dice la verdad, porque el codigo lo escribe una persona a mano.
        return refuse(
          ws,
          intent.a === 'resume'
            ? errorMessage(RESUME_REFUSED_MESSAGE, 'resume-refused')
            : errorMessage(ROOM_NOT_FOUND_MESSAGE, 'room-not-found'),
        );
      }

      const taken = intent.a === 'join' ? takeSeat(room) : resumeSeat(room, intent.token);
      if (isRoomError(taken)) return refuse(ws, roomErrorMessage(taken));
      seat(ws, room, taken);
    });
  });

  wss.on('connection', (socket) => {
    socket.on('pong', () => {
      const current = sessions.get(socket) ?? racers.get(socket);
      if (current) current.alive = true;
    });

    socket.on('message', (raw) => {
      const current = sessions.get(socket);
      const racer = racers.get(socket);
      if (!current && !racer) return refuse(socket, errorMessage(NOT_IN_ROOM_MESSAGE, 'not-in-room'));

      let message: ClientMessage;
      try {
        message = JSON.parse(String(raw)) as ClientMessage;
      } catch {
        return send(socket, errorMessage(BAD_MESSAGE_MESSAGE, 'bad-message'));
      }

      if (racer) return onRaceMessage(socket, racer.room, racer.color, message);
      if (!current) return;

      const { room, color } = current;
      switch (message?.t) {
        case 'move': {
          const result = playMove(room, color, message.move);
          if (isRoomError(result)) {
            send(socket, roomErrorMessage(result));
            return send(socket, { t: 'sync', view: viewFor(room, color) });
          }
          broadcastEvents(room, result.events);
          // La oferta que viaja con la jugada se aplica DESPUES de ella (AC-1413). Si no se
          // puede —cooldown, o la jugada acabo la partida— se dice y el movimiento queda:
          // deshacerlo por una oferta seria mucho peor que no ofrecer.
          if (message.offerDraw === true) {
            const offered = offerDraw(room, color);
            if (isRoomError(offered)) send(socket, roomErrorMessage(offered));
            else if (offered.agreed) broadcastEvents(room, offered.events);
          }
          // Mover contesta a la oferta del rival y desbloquea la propia (AC-1306/1308), asi
          // que el acuerdo cambia en CADA movimiento. Sin avisarlo, los botones se quedan
          // puestos y pulsar "aceptar" despues de mover vuelve a ofrecer tablas.
          broadcastDrawState(room);
          clockChanged(room);
          return;
        }
        case 'draw': {
          const offered = offerDraw(room, color);
          if (isRoomError(offered)) return send(socket, roomErrorMessage(offered));
          // Con una sola oferta no termina nada: se avisa a los dos y se espera respuesta.
          if (!offered.agreed) return broadcastDrawState(room);
          // Acordadas: solo el final. Mandar ademas el acuerdo en blanco se leeria como un
          // rechazo justo antes de las tablas, y el boton ya desaparece con la partida.
          broadcastEvents(room, offered.events);
          // Y el reloj parado: sin el, el cliente sigue descontando (AC-1414).
          clockChanged(room);
          return;
        }
        case 'draw-decline': {
          const refused = declineDraw(room, color);
          if (isRoomError(refused)) return send(socket, roomErrorMessage(refused));
          return broadcastDrawState(room);
        }
        case 'rematch': {
          const asked = requestRematch(room, color);
          if (isRoomError(asked)) return send(socket, roomErrorMessage(asked));
          // Con una sola peticion no se reinicia nada: se avisa a los dos y se espera.
          if (!asked.agreed) return broadcastRematchState(room);
          // Los colores se intercambian: cada socket se resienta en el suyo.
          const roomMembers = members.get(room.code);
          if (!roomMembers) return;
          const swapped = new Map<Color, WebSocket>();
          for (const [c, member] of roomMembers) swapped.set(opponentOf(c), member);
          members.set(room.code, swapped);
          for (const [c, member] of swapped) {
            const seatOfColor = room.seats[c];
            sessions.set(member, {
              room,
              color: c,
              session: seatOfColor?.session ?? '',
              alive: true,
            });
            sendSeated(member, room, c, seatOfColor?.token ?? '');
          }
          // Partida nueva: relojes a cero y bandera reprogramada (AC-1411).
          clockChanged(room);
          return;
        }
        case 'leave': {
          // Irse a proposito cuesta la partida; el cierre del socket por si solo no.
          const result = leaveRoom(room, color);
          if (!isRoomError(result)) {
            // Fuera antes de avisar: el asiento que deja libre ya no es suyo.
            const roomMembers = members.get(room.code);
            if (roomMembers?.get(color) === socket) roomMembers.delete(color);
            broadcastEvents(room, result.events);
            // A quien se queda se le dice siempre, tambien con la partida terminada (AC-1110).
            broadcastPresence(room);
            broadcastRematchState(room);
            clockChanged(room);
          }
          return socket.close(1000, 'Salida voluntaria');
        }
        default:
          return send(socket, errorMessage(UNKNOWN_MESSAGE_MESSAGE, 'unknown-message'));
      }
    });

    socket.on('close', () => {
      const current = sessions.get(socket);
      if (current) {
        // Quien esperaba rival deja de estar disponible ahora, no cuando caduque nada
        // (AC-301 y AC-302 de 005). Si la sala ya se habia llenado, esto no encuentra nada.
        unqueue(current.room.code);
        const roomMembers = members.get(current.room.code);
        if (roomMembers?.get(current.color) === socket) roomMembers.delete(current.color);
        // Solo cuenta si esta conexion no habia sido ya reemplazada por otra.
        if (markDisconnected(current.room, current.color, current.session)) {
          broadcastPresence(current.room);
          // La ausencia olvida su peticion de revancha: sin decirlo, al otro le seguiria
          // constando que se la pide.
          if (current.room.game.status !== 'playing') broadcastRematchState(current.room);
          // La ausencia para el reloj (AC-1408): hay que contarlo y desprogramar la bandera,
          // porque con el reloj parado ya no cae.
          clockChanged(current.room);
        }
      }
      sessions.delete(socket);

      const racer = racers.get(socket);
      if (racer) {
        const { room, color, session } = racer;
        unqueue(room.code);
        const roomMembers = members.get(room.code);
        if (roomMembers?.get(color) === socket) roomMembers.delete(color);
        if (markRaceDisconnected(room, color, session)) broadcastRace(room);
      }
      racers.delete(socket);
    });
  });

  // Conexiones muertas: sin esto, un cliente que desaparece sin cerrar deja al rival esperando.
  const heartbeat = setInterval(() => {
    for (const [socket, current] of [...sessions, ...racers]) {
      if (!current.alive) {
        socket.terminate();
        continue;
      }
      current.alive = false;
      socket.ping();
    }
  }, HEARTBEAT_MS);
  heartbeat.unref();

  const sweep = setInterval(() => {
    for (const [code, room] of rooms) {
      // Ausentarse demasiado equivale a irse: el rival no tiene que reclamar nada.
      const abandoned = forfeitAbsent(room);
      if (abandoned) {
        broadcastEvents(room, abandoned.events);
        // El plazo ya no corre: sin esto el cliente se queda con la cuenta en cero.
        broadcastPresence(room);
        clockChanged(room);
      }
      if (isStale(room)) {
        rooms.delete(code);
        members.delete(code);
        unqueue(code);
        const timer = flagTimers.get(code);
        if (timer !== undefined) clearTimeout(timer);
        flagTimers.delete(code);
      }
    }
    for (const [code, race] of races) {
      if (forfeitAbsentRace(race)) broadcastRace(race);
      if (isRaceStale(race)) {
        races.delete(code);
        members.delete(code);
        unqueue(code);
      }
    }
  }, SWEEP_MS);
  sweep.unref();

  await new Promise<void>((resolve) => {
    server.listen(options.port ?? 8787, options.host ?? '0.0.0.0', resolve);
  });
  const address = server.address();
  const port = typeof address === 'object' && address !== null ? address.port : (options.port ?? 8787);

  return {
    port,
    close: async () => {
      clearInterval(heartbeat);
      clearInterval(sweep);
      for (const timer of flagTimers.values()) clearTimeout(timer);
      flagTimers.clear();
      for (const socket of [...sessions.keys(), ...racers.keys()]) socket.terminate();
      await new Promise<void>((resolve) => wss.close(() => resolve()));
      await new Promise<void>((resolve) => (server as Server).close(() => resolve()));
    },
  };
}
