import { create } from 'zustand';
import { CLASSIC_VARIETY, chooseMove } from '@cm/ai';
import {
  applyMove,
  classicConfig,
  configFor,
  createGame,
  hypotheticalState,
  legalMoves,
  promotionRank,
  randomSeed,
  rankOf,
  toView,
  type Color,
  type Difficulty,
  type GameConfig,
  type GameEvent,
  type GameState,
  type Move,
  type PieceType,
  type PlayerView,
  type RaceSettings,
  type RaceView,
  type RoomSettings,
  type ServerMessage,
  type TimeControl,
  isValidRoomCode,
  normalizeRoomCode,
  type Square,
  type SweeperOp,
  type ConnectIntent,
} from '@cm/engine';
import { serverError } from './serverError.js';
import { playEvents, type AnimApi } from './anim/eventPlayer.js';
import { renderLayer, type RenderPiece } from './boardScene.js';
import { loadGame, saveGame, type GameKind } from './games.js';
import type { Mode } from './menuOptions.js';
import {
  OnlineClient,
  clearSeat,
  loadSeat,
  planConnect,
  saveSeat,
  type ClockView,
  type SavedSeat,
} from './online.js';
import {
  canSweep,
  hearRace,
  isRaceLive,
  loseSent,
  openedCells,
  raceJustEnded,
  raceResult,
  sweepAhead,
  type LiveRace,
  type RaceOutcome,
} from './race.js';
import {
  playDrawDecline,
  playDrawOffer,
  playExplosion,
  playOutcome,
  playReveal,
  setSoundEnabled,
  soundEnabled,
} from './sfx.js';
import { ANIM } from './theme.js';
import type { Text } from './i18n.js';

export type { Mode };
/** `game` es una partida de ajedrez, con minas o sin ellas; `race`, la carrera de buscaminas. */
export type Screen = 'menu' | 'lobby' | 'game' | 'race';

export type { RenderPiece };

export interface LocalOptions {
  mode: 'hotseat' | 'bot';
  difficulty: Difficulty;
  botLevel: Difficulty;
  humanColor: Color;
  boardSize: number;
  seed?: number;
  overrides?: Partial<GameConfig>;
}

export interface OnlineInfo {
  code: string | null;
  /**
   * Se esta buscando rival por emparejamiento. El lobby lo usa para decir que busca en vez
   * de ensenar el codigo: ensenarlo invitaria a compartirlo, que es la otra manera de jugar
   * y no es esta (AC-501 de 005).
   */
  searching: boolean;
  connected: boolean;
  opponentConnected: boolean;
  /** El rival se fue y ya no vuelve, que no es lo mismo que estar sin conexion (AC-1111). */
  opponentLeft: boolean;
  waiting: boolean;
  /**
   * Momento en que el rival ausente pierde por abandono, o `null` si no corre plazo. Se
   * guarda como instante y no como cuenta atras para que el HUD pueda refrescarla sin que
   * el store tenga que latir cada segundo.
   */
  opponentDeadline: number | null;
  /** Has pedido la revancha y falta que la pida el rival. */
  rematchMine: boolean;
  /** El rival la pidio y falta que la pidas vos. */
  rematchTheirs: boolean;
  /** Has ofrecido tablas y falta que el rival conteste. */
  drawMine: boolean;
  /** El rival ofrecio tablas y falta que contestes vos. */
  drawTheirs: boolean;
  /** Jugadas que faltan para poder volver a ofrecer tablas. Las cuenta el servidor. */
  drawMovesLeft: number;
  /** Lo ultimo que dijo el servidor del reloj, o `null` si la sala se juega sin el. */
  clock: ClockView | null;
  /**
   * La oferta de tablas esta preparada para viajar con la proxima jugada (AC-1413). Vive en
   * el cliente porque hasta que se mueva no existe para el servidor.
   */
  drawArmed: boolean;
}

interface AppState {
  screen: Screen;
  /** A que se juega. En online lo dice la sala, no el menu (AC-104 de 006). */
  game: GameKind;
  /** Juego al que se cambiara si se confirma la salida de la partida en curso. */
  pendingGame: GameKind | null;
  /** La carrera de buscaminas en curso: lo que conto el servidor y lo que va de camino. */
  race: LiveRace | null;
  /** El cartel de la carrera recien terminada, mientras este abierto (AC-523 de 006). */
  raceResult: RaceOutcome | null;
  /** Peon que ha llegado al final y espera a que se elija en que se convierte. */
  promoting: { from: Square; to: Square } | null;
  mode: Mode;
  difficulty: Difficulty;
  /** El control de tiempo de la sala. Lo dibuja el lobby mientras espera al rival. */
  timeControl: TimeControl;
  botLevel: Difficulty;
  humanColor: Color;
  boardSize: number;
  seed: number;
  overrides?: Partial<GameConfig>;

  /** Estado autoritativo. Solo existe en partidas locales; en online lo tiene el servidor. */
  engine: GameState | null;
  /** Lo unico que la interfaz dibuja, en todos los modos. */
  view: PlayerView | null;
  /** Banderas rojas del jugador: viven en el cliente, nadie mas las necesita. */
  flags: boolean[];
  online: OnlineInfo;

  // Capa de render: va por detras de `view` mientras corre una animacion.
  pieces: RenderPiece[];
  revealed: boolean[];
  detonated: boolean[];
  craters: boolean[];
  adjacency: (number | null)[];
  blasts: Square[];
  dying: string[];

  animating: boolean;
  selected: Square | null;
  targets: Square[];
  lastMove: { from: Square; to: Square } | null;
  orientation: Color;
  flipEachTurn: boolean;
  showBalance: boolean;
  soundOn: boolean;
  /**
   * Lo ultimo que fallo. Es un `Text` y no una cadena: los errores del cliente se guardan
   * como clave y se traducen al pintar, asi que cambiar de idioma tambien los cambia.
   */
  error: Text | null;
  /** Salir de una partida online en curso la cede: se pregunta antes. */
  confirmingLeave: boolean;

  chooseGame: (game: GameKind) => void;
  readyForRace: (ready: boolean) => void;
  sweepRace: (op: SweeperOp, cell: number) => void;
  closeRaceResult: () => void;
  promote: (to: PieceType) => void;
  startLocal: (options: LocalOptions) => void;
  restart: (overrides?: Partial<GameConfig>, seed?: number) => void;
  hostOnline: (settings: RoomSettings | RaceSettings) => void;
  /** Pedir rival: el servidor te sienta con quien pidio lo mismo, o te deja esperando. */
  matchOnline: (settings: RoomSettings | RaceSettings) => void;
  joinOnline: (code: string) => void;
  resumeOnline: () => boolean;
  rematchOnline: () => void;
  offerDrawOnline: () => void;
  declineDrawOnline: () => void;
  armDrawOnline: (armed: boolean) => void;
  askLeave: () => void;
  cancelLeave: () => void;
  backToMenu: () => void;
  clickSquare: (sq: Square) => void;
  rightClickSquare: (sq: Square) => void;
  submitMove: (move: Move) => void;
  flipBoard: () => void;
  setFlipEachTurn: (value: boolean) => void;
  setSoundOn: (value: boolean) => void;
  toggleBalancePanel: () => void;
}

let socket: OnlineClient | null = null;

/**
 * Credencial guardada para la sala a la que se esta entrando, todavia sin usar. Se prueba
 * solo si el servidor rechaza la entrada normal: el sitio que falta puede ser el nuestro.
 */
let seatFallback: ConnectIntent | null = null;
/** Se esta probando esa credencial. Si tambien la rechazan, ya no vale. */
let tryingSeatFallback = false;

/** El asiento de la carrera en curso. Se guarda mientras valga la pena volver a el. */
let raceSeat: SavedSeat | null = null;
/** Numera las jugadas de la carrera, para saber cuales ha contestado ya el servidor. */
let sweepSeq = 0;

/** Lo que hace falta recordar de unos ajustes para dibujar el lobby mientras se espera. */
const lobbySettings = (settings: RoomSettings | RaceSettings) =>
  settings.game === 'race'
    ? {}
    : { difficulty: settings.difficulty, timeControl: settings.timeControl ?? ('none' as const) };

export const useGame = create<AppState>((set, get) => {
  /**
   * `next` es la vista a la que lleva la animacion. De ahi salen los numeros de las casillas
   * que se van destapando: la vista anterior no los tiene, porque estaban tapadas (AC-905).
   */
  const animApi = (next: PlayerView): AnimApi => ({
    config: next.config,
    orientation: () => get().orientation,
    setPieceSquare: (id, sq) =>
      set((s) => ({ pieces: s.pieces.map((p) => (p.id === id ? { ...p, sq } : p)) })),
    promote: (id, to) =>
      set((s) => ({ pieces: s.pieces.map((p) => (p.id === id ? { ...p, type: to } : p)) })),
    markDying: (id) => set((s) => ({ dying: [...s.dying, id] })),
    removePiece: (id) =>
      set((s) => ({
        pieces: s.pieces.filter((p) => p.id !== id),
        dying: s.dying.filter((d) => d !== id),
      })),
    setBlasts: (cells) => set({ blasts: cells }),
    burnCells: (cells, center) =>
      set((s) => {
        const detonated = s.detonated.slice();
        const revealed = s.revealed.slice();
        const craters = s.craters.slice();
        const adjacency = s.adjacency.slice();
        for (const cell of cells) {
          detonated[cell] = true;
          revealed[cell] = true;
          adjacency[cell] = next.adjacency[cell];
        }
        craters[center] = true;
        return { detonated, revealed, craters, adjacency };
      }),
    reveal: (cells) =>
      set((s) => {
        const revealed = s.revealed.slice();
        const adjacency = s.adjacency.slice();
        for (const cell of cells) {
          revealed[cell] = true;
          adjacency[cell] = next.adjacency[cell];
        }
        return { revealed, adjacency };
      }),
    gameEnd: (_status, winner) => {
      const s = get();
      // En hotseat no hay un "tu": suena victoria para quien haya ganado.
      if (winner === null) playOutcome('draw');
      else if (s.mode === 'hotseat') playOutcome('win');
      else playOutcome(winner === s.humanColor ? 'win' : 'loss');
    },
  });

  /** Reproduce la animacion y despues fija la vista definitiva. */
/**
 * Una partida terminada no es "una partida sin terminar": en cuanto se sabe que acabo, la
 * credencial guardada deja de valer (AC-1008).
 *
 * Antes solo se borraba al salir al menu a proposito o cuando el servidor rechazaba la
 * credencial, asi que una partida que terminaba SIN VOS delante —por ausencia o por tiempo—
 * dejaba el asiento guardado para siempre y el menu seguia ofreciendo volver a ella.
 *
 * Se puede borrar sin miedo a la revancha: al acordarse, el servidor vuelve a mandar `seated`
 * y la credencial se guarda otra vez.
 */
const forgetSeatIfOver = (mode: Mode, view: PlayerView): void => {
  if (mode === 'online' && view.status !== 'playing') clearSeat();
};

  const play = async (events: GameEvent[], view: PlayerView): Promise<void> => {
    set({ animating: true, selected: null, targets: [], promoting: null, error: null });
    await playEvents(events, animApi(view));
    const s = get();
    forgetSeatIfOver(s.mode, view);
    set({
      view,
      ...renderLayer(view),
      animating: false,
      orientation:
        s.mode === 'hotseat' && s.flipEachTurn && view.status === 'playing'
          ? view.turn
          : s.orientation,
    });
    runBot();
  };

  const runBot = (): void => {
    const s = get();
    if (s.mode !== 'bot' || s.animating) return;
    const view = s.view;
    if (view === null || view.status !== 'playing' || view.turn === s.humanColor) return;

    window.setTimeout(() => {
      const current = get();
      const engine = current.engine;
      if (engine === null || engine.status !== 'playing' || engine.turn === current.humanColor) return;
      const move = chooseMove(toView(engine, engine.turn), {
        level: current.botLevel,
        // Sin minas nada cambia de una partida a otra: la variedad la pone la maquina (AC-204).
        ...(current.game === 'chess' ? { variety: CLASSIC_VARIETY, seed: randomSeed() } : {}),
      });
      if (move) current.submitMove(move);
    }, ANIM.botThink);
  };

  /** Solo suena lo que acaba de pasar: el estado llega entero en cada mensaje. */
  const soundRace = (before: RaceView | null, now: RaceView): void => {
    if (before === null) return;
    if (now.you.board.status === 'playing') {
      const opened = openedCells(before.you.board.cells, now.you.board.cells);
      if (opened > 0) playReveal(opened);
    }
    if (before.you.board.status !== 'lost' && now.you.board.status === 'lost') playExplosion();
    if (before.phase !== 'over' && now.outcome !== null) {
      playOutcome(now.outcome === 'won' ? 'win' : now.outcome === 'lost' ? 'loss' : 'draw');
    }
  };

  const onServerMessage = (message: ServerMessage): void => {
    const s = get();
    switch (message.t) {
      case 'seated':
        seatFallback = null;
        tryingSeatFallback = false;
        saveSeat({ code: message.code, token: message.token });
        // Volver a una partida que ya termino la guarda y la descarta acto seguido: se ve el
        // final y el menu deja de ofrecerla.
        forgetSeatIfOver('online', message.view);
        set({
          screen: 'game',
          mode: 'online',
          game: message.game,
          race: null,
          raceResult: null,
          promoting: null,
          humanColor: message.color,
          orientation: message.color,
          view: message.view,
          engine: null,
          flags: new Array<boolean>(message.view.board.length).fill(false),
          ...renderLayer(message.view),
          animating: false,
          selected: null,
          targets: [],
          lastMove: null,
          error: null,
          // Empieza partida: las peticiones de revancha quedan saldadas.
          online: {
            ...s.online,
            code: message.code,
            connected: true,
            waiting: true,
            opponentLeft: false,
            rematchMine: false,
            rematchTheirs: false,
            drawMine: false,
            drawTheirs: false,
            drawMovesLeft: 0,
        clock: null,
        drawArmed: false,
          },
        });
        break;
      case 'race-seated':
        seatFallback = null;
        tryingSeatFallback = false;
        raceSeat = { code: message.code, token: message.token };
        // Al volver tras un corte entre carreras, la que hay en pantalla ya habia terminado.
        saveSeat(raceSeat, s.race?.view.phase === 'over');
        set({
          mode: 'online',
          game: 'sweeper',
          view: null,
          engine: null,
          error: null,
          online: { ...s.online, code: message.code, connected: true },
        });
        break;
      case 'race': {
        const { race } = message;
        const live = hearRace(s.race, race, Date.now());
        // Terminada, la sala sigue ahi con su marcador, pero ya no es una partida a medias (AC-1009).
        if (race.phase !== s.race?.view.phase && raceSeat !== null) {
          saveSeat(raceSeat, race.phase === 'over');
        }
        soundRace(s.race?.view ?? null, live.view);
        // Se quita con la carrera siguiente, que tambien empieza asi cuando llega un rival nuevo.
        const card =
          race.phase !== 'over'
            ? null
            : raceJustEnded(s.race, race)
              ? raceResult(race, Date.now())
              : s.raceResult;
        const msLeft = race.rival?.msLeft;
        set({
          screen: 'race',
          race: live,
          raceResult: card,
          online: {
            ...s.online,
            // Con rival sentado ya no se busca a nadie.
            searching: s.online.searching && race.rival === null,
            opponentConnected: race.rival?.connected === true,
            opponentLeft: race.rival?.left === true,
            waiting: race.rival?.connected !== true,
            opponentDeadline: msLeft === undefined ? null : Date.now() + msLeft,
          },
        });
        break;
      }
      case 'sync':
        forgetSeatIfOver('online', message.view);
        set({ view: message.view, ...renderLayer(message.view), animating: false });
        break;
      case 'moved': {
        const last = message.events.find((e) => e.type === 'hop');
        if (last && last.type === 'hop') {
          const hops = message.events.filter((e) => e.type === 'hop');
          const first = hops[0];
          const final = hops[hops.length - 1];
          if (first.type === 'hop' && final.type === 'hop') {
            set({ lastMove: { from: first.from, to: final.to } });
          }
        }
        void play(message.events, message.view);
        break;
      }
      case 'rematch':
        set({ online: { ...get().online, rematchMine: message.mine, rematchTheirs: message.theirs } });
        break;
      case 'clock':
        // Se apunta CUANDO llego, con el reloj de esta maquina: el cliente descuenta desde
        // ahi y cada mensaje lo vuelve a poner en hora (AC-1412).
        set({
          online: {
            ...get().online,
            clock: { left: message.left, running: message.running, receivedAt: Date.now() },
          },
        });
        break;
      case 'draw': {
        // El acuerdo viaja en cada movimiento, asi que los sonidos van en la TRANSICION y no
        // en el mensaje: si no, sonarian en cada jugada.
        const before = get().online;
        if (message.theirs && !before.drawTheirs) playDrawOffer();
        // Aceptar no pasa por aqui: cuando hay acuerdo el servidor manda el final y ya.
        if (before.drawMine && !message.mine) playDrawDecline();
        set({
          online: {
            ...before,
            drawMine: message.mine,
            drawTheirs: message.theirs,
            drawMovesLeft: message.movesLeft,
          },
        });
        break;
      }
      case 'opponent':
        set({
          online: {
            ...get().online,
            opponentConnected: message.connected,
            opponentLeft: message.left === true,
            waiting: !message.connected,
            opponentDeadline: message.msLeft === undefined ? null : Date.now() + message.msLeft,
          },
        });
        break;
      case 'error': {
        // La sala rechaza, pero hay credencial guardada para ella: el sitio que falta puede
        // ser el nuestro. Se prueba antes de dar el rechazo por bueno.
        if (seatFallback !== null) {
          const fallback = seatFallback;
          seatFallback = null;
          tryingSeatFallback = true;
          socket?.connect(fallback);
          break;
        }
        // Ni como jugador nuevo ni con la credencial, o la sala ya no existe: no sirve mas (AC-1009).
        if (tryingSeatFallback || message.code === 'resume-refused') {
          tryingSeatFallback = false;
          clearSeat();
        }
        // Con codigo se traduce; sin el (servidor viejo) se muestra el texto tal cual.
        set({ error: serverError(message.message, message.code, message.n) });
        break;
      }
    }
  };

  const ensureSocket = (): OnlineClient => {
    if (socket === null) {
      socket = new OnlineClient({
        onMessage: onServerMessage,
        onOpen: () => set({ online: { ...get().online, connected: true } }),
        onClose: (willRetry, deliberate, replaced) => {
          const s = get();
          if (replaced) {
            // Sin conexion que cerrar, volver al menu no suelta el asiento: lo usa la otra (AC-1010).
            socket = null;
            s.backToMenu();
            return set({ error: { key: 'err.replaced' } });
          }
          set({
            online: { ...s.online, connected: false },
            // Solo se pierde lo que iba de camino. Lo que se pulsa sin conexion si llega: espera en
            // la cola de `OnlineClient`, tambien cuando lo que se cierra es un reintento que no
            // llego a abrirse (AC-522).
            race: s.race && s.online.connected ? loseSent(s.race) : s.race,
          });
          // Si el servidor explico el motivo ya hay un error puesto; si no lo hizo (origen
          // rechazado, parametros invalidos, servidor caido) el cliente se quedaria mirando
          // un "Conectando..." eterno.
          if (!willRetry && !deliberate && s.error === null) {
            set({ error: { key: 'err.connect' } });
          }
        },
      });
    }
    return socket;
  };

  return {
    screen: 'menu',
    game: loadGame(),
    pendingGame: null,
    race: null,
    raceResult: null,
    promoting: null,
    mode: 'hotseat',
    difficulty: 'normal',
    timeControl: 'none',
    botLevel: 'normal',
    humanColor: 'w',
    boardSize: 8,
    seed: 0,

    engine: null,
    view: null,
    flags: [],
    online: {
        code: null,
        searching: false,
        connected: false,
        opponentConnected: false,
        opponentLeft: false,
        waiting: false,
        opponentDeadline: null,
        rematchMine: false,
        rematchTheirs: false,
        drawMine: false,
        drawTheirs: false,
        drawMovesLeft: 0,
        clock: null,
        drawArmed: false,
      },
    confirmingLeave: false,

    pieces: [],
    revealed: [],
    detonated: [],
    craters: [],
    adjacency: [],
    blasts: [],
    dying: [],

    animating: false,
    selected: null,
    targets: [],
    lastMove: null,
    orientation: 'w',
    flipEachTurn: true,
    showBalance: false,
    soundOn: soundEnabled(),
    error: null,

    chooseGame: (game) => {
      const s = get();
      if (game === s.game) return;
      if (s.screen === 'menu') {
        saveGame(game);
        set({ game, error: null });
        return;
      }
      // AC-103: salir de lo que se este jugando pasa por la misma puerta que el boton Menu.
      set({ pendingGame: game });
      s.askLeave();
    },


    readyForRace: (ready) => socket?.send({ t: 'ready', ready }),

    sweepRace: (op, cell) => {
      const { race } = get();
      if (race === null || !canSweep(race, Date.now())) return;
      const sweep = { op, cell, seq: ++sweepSeq };
      socket?.send({ t: 'sweep', ...sweep });
      const next = sweepAhead(race, sweep);
      soundRace(race.view, next.view);
      set({ race: next });
    },

    closeRaceResult: () => set({ raceResult: null }),

    promote: (to) => {
      const { promoting, submitMove } = get();
      if (promoting === null) return;
      set({ promoting: null });
      submitMove({ ...promoting, promotion: to });
    },

    startLocal: (options) => {
      socket?.close();
      socket = null;
      const seed = options.seed ?? randomSeed();
      const config =
        get().game === 'chess'
          ? classicConfig()
          : configFor(options.difficulty, {
              files: options.boardSize,
              ranks: options.boardSize,
              seed,
              ...options.overrides,
            });
      const engine = createGame(config);
      const orientation = options.mode === 'hotseat' ? 'w' : options.humanColor;
      const view = toView(engine, options.mode === 'hotseat' ? engine.turn : options.humanColor);

      set({
        ...options,
        seed,
        screen: 'game',
        engine,
        view,
        promoting: null,
        flags: new Array<boolean>(engine.board.length).fill(false),
        online: {
        code: null,
        searching: false,
        connected: false,
        opponentConnected: false,
        opponentLeft: false,
        waiting: false,
        opponentDeadline: null,
        rematchMine: false,
        rematchTheirs: false,
        drawMine: false,
        drawTheirs: false,
        drawMovesLeft: 0,
        clock: null,
        drawArmed: false,
      },
        ...renderLayer(view),
        animating: false,
        selected: null,
        targets: [],
        lastMove: null,
        orientation,
        error: null,
      });
      runBot();
    },

    restart: (overrides, seed) => {
      const s = get();
      if (s.mode === 'online') return s.rematchOnline();
      s.startLocal({
        mode: s.mode === 'bot' ? 'bot' : 'hotseat',
        difficulty: s.difficulty,
        botLevel: s.botLevel,
        humanColor: s.humanColor,
        boardSize: overrides?.files ?? s.boardSize,
        seed: seed ?? randomSeed(),
        overrides: { ...s.overrides, ...overrides },
      });
    },

    // A que sala se entra viaja en la URL de la conexion, no como mensaje: es lo que
    // permite al servidor enrutar hacia la sala antes de aceptar el socket.
    hostOnline: (settings) => {
      // Se guarda lo que se pidio: el lobby dibuja ese tablero mientras se espera al rival.
      set({
        screen: 'lobby',
        mode: 'online',
        error: null,
        ...lobbySettings(settings),
        online: { ...get().online, searching: false },
      });
      ensureSocket().connect({ a: 'create', ...settings });
    },

    /**
     * Pedir rival. Por el cable es lo mismo que crear salvo la accion: el servidor decide si
     * hay alguien esperando con estos ajustes o si hay que crear una sala nueva (AC-201 de
     * 005), y el cliente no se entera de cual de las dos ocurrio.
     */
    matchOnline: (settings) => {
      set({
        screen: 'lobby',
        mode: 'online',
        error: null,
        ...lobbySettings(settings),
        online: { ...get().online, searching: true },
      });
      ensureSocket().connect({ a: 'match', ...settings });
    },

    joinOnline: (code) => {
      // Se valida aqui: un codigo mal formado no llega ni a WebSocket, asi que el servidor
      // no tendria por donde contestar y el usuario se quedaria esperando sin motivo.
      const clean = normalizeRoomCode(code);
      if (!isValidRoomCode(clean)) {
        set({ error: { key: 'err.badCode', params: { code: clean } } });
        return;
      }
      set({ screen: 'lobby', mode: 'online', error: null });

      // Escribir el codigo de tu propia partida es lo que hace la gente para volver, y
      // responderle "la sala esta completa" es contarle que su propio asiento le bloquea la
      // entrada. Pero el orden importa: primero se pide sitio y solo despues se recurre a la
      // credencial. Ver `planConnect`.
      const plan = planConnect(clean, loadSeat());
      seatFallback = plan.fallback;
      tryingSeatFallback = false;
      ensureSocket().connect(plan.first);
    },

    resumeOnline: () => {
      const seat = loadSeat();
      if (seat === null) return false;
      set({ screen: 'lobby', mode: 'online', error: null });
      ensureSocket().connect({ a: 'resume', code: seat.code, token: seat.token });
      return true;
    },

    rematchOnline: () => socket?.send({ t: 'rematch' }),

    // Ofrecer y aceptar son el mismo mensaje: las tablas se acuerdan cuando lo mandan los dos.
    offerDrawOnline: () => socket?.send({ t: 'draw' }),
    armDrawOnline: (armed) => set({ online: { ...get().online, drawArmed: armed } }),
    declineDrawOnline: () => socket?.send({ t: 'draw-decline' }),

    /**
     * Puerta unica del boton Menu. Solo hay algo que confirmar si irse tiene un coste:
     * una partida online en curso se cede al salir. En local o ya terminada, se sale.
     */
    askLeave: () => {
      const s = get();
      const live =
        s.mode === 'online' &&
        (s.race !== null
          ? isRaceLive(s.race, Date.now())
          : s.view !== null && s.view.status === 'playing');
      if (!live) return s.backToMenu();
      set({ confirmingLeave: true });
    },

    cancelLeave: () => set({ confirmingLeave: false, pendingGame: null }),

    backToMenu: () => {
      if (socket !== null) {
        socket.send({ t: 'leave' });
        socket.close();
        socket = null;
        clearSeat();
      }
      seatFallback = null;
      tryingSeatFallback = false;
      raceSeat = null;
      // Tambien se recuerda el juego al que se llego por codigo: es el ultimo que se jugo.
      const game = get().pendingGame ?? get().game;
      saveGame(game);
      set({
        screen: 'menu',
        game,
        pendingGame: null,
        race: null,
        raceResult: null,
        promoting: null,
        engine: null,
        view: null,
        selected: null,
        targets: [],
        online: {
        code: null,
        searching: false,
        connected: false,
        opponentConnected: false,
        opponentLeft: false,
        waiting: false,
        opponentDeadline: null,
        rematchMine: false,
        rematchTheirs: false,
        drawMine: false,
        drawTheirs: false,
        drawMovesLeft: 0,
        clock: null,
        drawArmed: false,
      },
        confirmingLeave: false,
      });
    },

    flipBoard: () => set((s) => ({ orientation: s.orientation === 'w' ? 'b' : 'w' })),
    setFlipEachTurn: (value) => set({ flipEachTurn: value }),
    setSoundOn: (value) => {
      setSoundEnabled(value);
      set({ soundOn: value });
    },
    toggleBalancePanel: () => set((s) => ({ showBalance: !s.showBalance })),

    clickSquare: (sq) => {
      const s = get();
      const view = s.view;
      if (view === null || s.animating || view.status !== 'playing') return;
      if (s.mode !== 'hotseat' && view.turn !== s.humanColor) return;

      if (s.selected !== null && s.targets.includes(sq)) {
        const pawn = view.board[s.selected];
        // AC-203: en ajedrez se elige la pieza. En el combinado corona dama, como siempre.
        if (
          s.game === 'chess' &&
          pawn?.type === 'p' &&
          rankOf(sq, view.config.files) === promotionRank(pawn.color, view.config)
        ) {
          set({ promoting: { from: s.selected, to: sq } });
          return;
        }
        s.submitMove({ from: s.selected, to: sq });
        return;
      }

      const piece = view.board[sq];
      if (piece === null || piece.color !== view.turn) {
        set({ selected: null, targets: [], promoting: null });
        return;
      }
      // La legalidad no depende de las minas, asi que la vista basta para calcularla.
      const position = s.engine ?? hypotheticalState(view);
      const targets = legalMoves(position, view.turn)
        .filter((m) => m.from === sq)
        .map((m) => m.to);
      set({ selected: sq, targets: [...new Set(targets)] });
    },

    rightClickSquare: (sq) => {
      const s = get();
      // Sin minas no hay nada que marcar.
      if (s.view === null || s.animating || s.game === 'chess') return;
      const flags = s.flags.slice();
      flags[sq] = !flags[sq];
      set({ flags });
    },

    submitMove: (move) => {
      const s = get();
      const view = s.view;
      if (view === null || s.animating || view.status !== 'playing') return;

      if (s.mode === 'online') {
        set({ selected: null, targets: [], error: null });
        // La oferta preparada viaja CON la jugada, para que el rival la piense con su
        // tiempo (AC-1413). Se desarma aqui: ya viajo, y si el servidor la rechaza lo dira.
        const armed = s.online.drawArmed;
        if (armed) set({ online: { ...get().online, drawArmed: false } });
        socket?.send(armed ? { t: 'move', move, offerDraw: true } : { t: 'move', move });
        return;
      }

      const engine = s.engine;
      if (engine === null) return;
      let result;
      try {
        result = applyMove(engine, move);
      } catch (err) {
        set({
          error: { raw: err instanceof Error ? err.message : String(err) },
          selected: null,
          targets: [],
        });
        return;
      }

      const nextView = toView(
        result.state,
        s.mode === 'hotseat' ? result.state.turn : s.humanColor,
      );
      set({ engine: result.state, lastMove: { from: move.from, to: move.to } });
      void play(result.events, nextView);
    },
  };
});

/** Color desde cuyo punto de vista se juega ahora. */
export const viewerColor = (s: AppState): Color =>
  s.mode === 'hotseat' ? (s.view?.turn ?? 'w') : s.humanColor;
