import {
  CLOSE_REFUSED,
  CLOSE_REPLACED,
  WS_PATH,
  intentToQuery,
  type ClientMessage,
  type Color,
  type ConnectIntent,
  type GameStatus,
  type ServerMessage,
} from '@cm/engine';
// Solo el tipo: se borra al compilar, asi que no crea un ciclo con `store.ts`.
import type { Mode } from './store.js';
import type { Text } from './i18n.js';

const SEAT_KEY = 'cm-online-seat';

export interface SavedSeat {
  code: string;
  token: string;
  /** La carrera termino: se puede volver a la sala, pero no hay nada a medias. */
  over?: boolean;
}

/**
 * Que intentar al entrar por codigo, y con que reserva si el servidor rechaza.
 *
 * Se entra como jugador nuevo PRIMERO y solo se recurre a la credencial guardada si la sala
 * responde que no hay sitio. El orden inverso parece equivalente y no lo es: `localStorage`
 * es del navegador, no de la pestana, asi que dos pestanas del mismo navegador comparten un
 * unico asiento guardado. Yendo por `resume` de entrada, la segunda pestana reclamaria el
 * asiento de la primera y las dos acabarian jugando con el mismo color.
 *
 * Tener token para una sala no significa que el sitio libre sea el nuestro.
 */
export function planConnect(
  code: string,
  saved: SavedSeat | null,
): { first: ConnectIntent; fallback: ConnectIntent | null } {
  return {
    first: { a: 'join', code },
    fallback:
      saved !== null && saved.code === code
        ? { a: 'resume', code, token: saved.token }
        : null,
  };
}

/** El almacen de esta pestana y el de todo el navegador. */
const mine = (): Storage => sessionStorage;
const shared = (): Storage => localStorage;

/** Cada almacen por separado: que falle uno no puede dejar sin leer el otro. */
const readSeat = (store: () => Storage): SavedSeat | null => {
  try {
    const raw = store().getItem(SEAT_KEY);
    return raw ? (JSON.parse(raw) as SavedSeat) : null;
  } catch {
    return null;
  }
};

/** El de esta pestana primero: el del navegador puede ser de una partida abierta en otra. */
export const loadSeat = (): SavedSeat | null => {
  const own = readSeat(mine);
  return own ? { ...own, over: true } : readSeat(shared);
};

/**
 * Con la carrera terminada (`over`) el asiento se guarda en la pestana y no en el navegador: aguanta
 * una recarga, y al cerrarla no queda ofreciendo una sala que ya no existe (AC-1009).
 */
export const saveSeat = ({ code, token }: SavedSeat, over = false): void => {
  const [keep, drop] = over ? [mine, shared] : [shared, mine];
  try {
    // Encima y sin borrar antes: otra pestana puede estar leyendo.
    keep().setItem(SEAT_KEY, JSON.stringify({ code, token }));
  } catch {
    /* modo privado: seguimos sin poder reconectar, no es critico */
  }
  dropSeat(drop);
};

const dropSeat = (store: () => Storage): void => {
  try {
    store().removeItem(SEAT_KEY);
  } catch {
    /* ignorado */
  }
};

export const clearSeat = (): void => {
  dropSeat(mine);
  dropSeat(shared);
};

/**
 * En produccion el propio servidor (el Worker de Cloudflare) sirve el cliente, asi que
 * basta con su mismo origen. En desarrollo el cliente vive en el 5173 de Vite y el
 * servidor de LAN en el 8787.
 */
export function serverBase(): string {
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  const port = location.port === '5173' ? '8787' : location.port;
  return `${proto}//${location.hostname}${port ? `:${port}` : ''}`;
}

/** A que sala se entra va en la URL, no en un mensaje: es lo que enruta hacia su sala. */
const socketUrl = (intent: ConnectIntent): string =>
  `${serverBase()}${WS_PATH}?${intentToQuery(intent)}`;

export interface OnlineHandlers {
  onMessage(message: ServerMessage): void;
  onOpen(): void;
  /**
   * @param willRetry en false significa que ya no se va a intentar mas.
   * @param deliberate el cierre lo pidio la propia aplicacion (salir al menu). Cerrar a
   * proposito no es un fallo, y anunciarlo como tal contradice lo que el jugador acaba de
   * hacer: confirma que abandona y acto seguido se le dice que fallo la conexion.
   * @param replaced el mismo asiento se abrio en otra pestana (AC-1010).
   */
  onClose(willRetry: boolean, deliberate: boolean, replaced: boolean): void;
}

/** Conexion al servidor con reintentos: una caida suele ser momentanea. */
export class OnlineClient {
  private socket: WebSocket | null = null;
  private intent: ConnectIntent | null = null;
  private attempts = 0;
  private closedByUs = false;
  private timer: number | null = null;
  /** Si esta conexion llego a sentarse en la sala. Decide si tiene sentido reintentar. */
  private seated = false;
  /** Mensajes pedidos antes de que el socket estuviera abierto. */
  private queue: ClientMessage[] = [];

  constructor(private readonly handlers: OnlineHandlers) {}

  connect(intent: ConnectIntent): void {
    this.intent = intent;
    this.closedByUs = false;
    this.attempts = 0;
    this.seated = false;
    this.open();
  }

  private open(): void {
    if (this.intent === null) return;
    const socket = new WebSocket(socketUrl(this.intent));
    this.socket = socket;

    socket.onopen = () => {
      this.attempts = 0;
      this.handlers.onOpen();
      const pending = this.queue;
      this.queue = [];
      for (const message of pending) socket.send(JSON.stringify(message));
    };
    socket.onmessage = (event) => {
      try {
        const message = JSON.parse(String(event.data)) as ServerMessage;
        if (message.t === 'seated' || message.t === 'race-seated') this.seated = true;
        this.handlers.onMessage(message);
      } catch {
        /* mensaje ilegible: lo ignoramos en vez de tumbar la partida */
      }
    };
    socket.onclose = (event) => {
      // Una conexion anterior que acaba de cerrarse tarde: la que cuenta ya es otra.
      if (this.socket !== null && this.socket !== socket) return;
      if (this.closedByUs) return this.handlers.onClose(false, true, false);

      const seat = loadSeat();
      // Se reintenta una conexion que llego a sentarse... o un `resume`, aunque no llegara.
      // Lo que no se reintenta es `create` -fabricaria una sala huerfana por intento- ni un
      // `join` fallido, que acabaria entrando por `resume` a una partida anterior que no
      // tiene nada que ver con la que se pidio.
      //
      // El `resume` hace falta porque volver a la partida tras recargar la pestana empieza
      // con `seated` en false: el servidor puede rechazar ese primer intento por ritmo -una
      // IP compartida, un CGNAT movil- y sin reintento el jugador se queda mirando un error
      // mientras se le agota el presupuesto de ausencia y pierde por abandono. Reintentarlo
      // es seguro: `resume` pide un asiento que ya existe, no crea nada.
      const resuming = this.intent?.a === 'resume';
      // Quien lo ocupo es el mismo jugador en otra pestana. Reintentar se lo quitaria, y la otra
      // haria lo mismo: se echarian la una a la otra sin parar.
      const replaced = event.code === CLOSE_REPLACED;
      const retry =
        (this.seated || resuming) &&
        seat !== null &&
        event.code !== CLOSE_REFUSED &&
        !replaced &&
        this.attempts < 6;
      this.handlers.onClose(retry, false, replaced);
      if (!retry) return;

      this.intent = { a: 'resume', code: seat.code, token: seat.token };
      this.timer = window.setTimeout(() => this.open(), Math.min(8000, 400 * 2 ** this.attempts));
      this.attempts++;
    };
    socket.onerror = () => socket.close();
  }

  send(message: ClientMessage): void {
    if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(message));
    else this.queue.push(message);
  }

  close(): void {
    this.closedByUs = true;
    if (this.timer !== null) window.clearTimeout(this.timer);
    this.socket?.close();
    this.socket = null;
    this.queue = [];
  }

  get connected(): boolean {
    return this.socket?.readyState === WebSocket.OPEN;
  }
}

/** Lo que el boton de tablas ofrece hacer ahora mismo. */
export interface DrawButton {
  /** Se traduce al pintar: asi el boton cambia de idioma sin recalcular la decision. */
  label: Text;
  /**
   * `arm` deja la oferta preparada para viajar con la jugada; `disarm` la cancela antes de
   * mover. `offer` la manda suelta y `accept` contesta a la del rival.
   */
  action: 'offer' | 'accept' | 'arm' | 'disarm';
  disabled: boolean;
}

/**
 * Estado del boton de tablas, o `null` si no va ninguno.
 *
 * Si se muestra o no se decide aqui y no en el JSX, para que sea comprobable: el cliente no
 * tiene montaje de DOM en los tests, asi que toda la decision vive en esta funcion pura. Y
 * `movesLeft` lo cuenta el servidor (`drawMovesLeft` en el motor), de modo que el boton no
 * ofrezca lo que el servidor va a rechazar.
 */
export function drawButton(offer: {
  mode: Mode;
  status: GameStatus;
  mine: boolean;
  theirs: boolean;
  movesLeft: number;
  yourTurn: boolean;
  armed: boolean;
}): DrawButton | null {
  // Contra la maquina no hay con quien acordar, y en hotseat los dos jugadores ya comparten
  // la mesa. Y con la partida terminada lo que se ofrece es la revancha, no las tablas.
  if (offer.mode !== 'online' || offer.status !== 'playing') return null;
  // Aceptar es una respuesta, no una oferta: no espera a ninguna jugada. Y deber jugadas
  // antes de volver a ofrecer no impide decir que si: son cosas distintas.
  if (offer.theirs) return { label: { key: 'draw.accept' }, action: 'accept', disabled: false };
  if (offer.mine) return { label: { key: 'draw.offered' }, action: 'offer', disabled: true };
  // Armada, el boton dice lo que hace al pulsarlo, no en que estado esta: para eso ya se
  // pinta como accion principal. "Tablas con tu jugada" era un hecho en un sitio donde hay
  // que decidir, y no se distingue de un boton que informa.
  if (offer.armed) {
    return { label: { key: 'draw.cancel' }, action: 'disarm', disabled: false };
  }
  // Un boton que se apaga sin explicarse no se distingue de uno roto: dice lo que falta.
  if (offer.movesLeft > 0) {
    return {
      label: { plural: 'draw.wait', n: offer.movesLeft },
      action: 'offer',
      disabled: true,
    };
  }
  // Secuencia FIDE: mover, ofrecer, apretar el reloj. En tu turno la oferta espera a tu
  // jugada para caer en el tiempo del rival (AC-1413); fuera de turno se manda suelta,
  // que FIDE tambien permite.
  if (offer.yourTurn) {
    return { label: { key: 'draw.offerOnMove' }, action: 'arm', disabled: false };
  }
  return { label: { key: 'draw.offer' }, action: 'offer', disabled: false };
}

/** Lo que se dice junto al nombre del rival cuando no esta. */
export type PresenceNote = 'side.away' | 'side.left';

/**
 * Que decir del rival (AC-1111), o `null` si no hay nada que decir. Sin conexion propia no se sabe
 * nada de el, y antes de que llegue nadie su ausencia no es una desconexion: solo lo es si corre
 * un plazo o si la partida ya termino.
 */
export function rivalPresence(rival: {
  connected: boolean;
  opponentConnected: boolean;
  opponentLeft: boolean;
  deadline: number | null;
  over: boolean;
}): PresenceNote | null {
  if (!rival.connected || rival.opponentConnected) return null;
  if (rival.opponentLeft) return 'side.left';
  return rival.deadline !== null || rival.over ? 'side.away' : null;
}

/** Lo ultimo que dijo el servidor del reloj, y cuando lo dijo. */
export interface ClockView {
  left: Record<Color, number>;
  running: Color | null;
  /** Instante LOCAL en que llego. No se usa la hora del servidor: no tienen por que coincidir. */
  receivedAt: number;
}

/**
 * Lo que le queda a `color` ahora mismo, segun lo ultimo que dijo el servidor.
 *
 * El cliente no lleva su propia cuenta (AC-1412): descuenta desde el dato recibido, asi que
 * cada mensaje del servidor lo vuelve a poner en hora y no puede irse acumulando deriva.
 * Y no baja de cero: quien declara el final es el servidor (AC-1402), la pantalla solo
 * espera con el cero puesto.
 */
export function clockRemaining(view: ClockView, color: Color, now: number): number {
  const consumed = color === view.running ? now - view.receivedAt : 0;
  return Math.max(0, view.left[color] - consumed);
}

/**
 * `M:SS`, y con decimas por debajo de diez segundos, que es cuando importan.
 *
 * Las decimas se formatean siempre con un decimal: sin eso, 5 segundos clavados saldrian
 * "0:05" y 9,4 saldrian "0:09.4", y el reloj cambiaria de forma al bajar. En cero se vuelve
 * a `0:00`, porque ahi ya no queda nada que medir.
 */
export function formatClock(ms: number): string {
  const total = Math.max(0, ms);
  const minutes = Math.floor(total / 60_000);
  const seconds = (total % 60_000) / 1000;
  if (total === 0) return '0:00';
  if (total < 10_000) return `${minutes}:0${(Math.floor(seconds * 10) / 10).toFixed(1)}`;
  return `${minutes}:${String(Math.floor(seconds)).padStart(2, '0')}`;
}
