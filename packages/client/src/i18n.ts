/**
 * Textos de la interfaz en dos idiomas, sin dependencias.
 *
 * Esta parte es pura: ni React, ni zustand, ni `localStorage`. El idioma activo vive en
 * `lang.ts`. Asi lo que se decide aqui (que idioma toca, como se pluraliza) se puede probar
 * sin navegador, y los modulos que no son de React —`online.ts`, `menuOptions.ts`, el store—
 * devuelven CLAVES en vez de texto: se traducen al pintar, y por eso cambiar de idioma a
 * mitad de partida refresca todo sin tocar el estado de la partida.
 *
 * Los errores del servidor se traducen por su `code` (claves `srv.*`, ver `serverError`).
 * Solo un servidor viejo, que no manda codigo, llega como texto ya escrito (`{ raw }`).
 */

export type Lang = 'es' | 'en';

export const LANGS: readonly Lang[] = ['es', 'en'];

export const isLang = (value: unknown): value is Lang => value === 'es' || value === 'en';

/**
 * El idioma con el que arranca: el guardado, y si no hay, el del navegador. Cualquier cosa
 * que empiece por "es" es espanol; el resto, ingles.
 */
export function resolveLang(saved: string | null | undefined, navigatorLang: string | undefined): Lang {
  if (isLang(saved)) return saved;
  return navigatorLang?.toLowerCase().startsWith('es') ? 'es' : 'en';
}

// Las claves de las plurales terminan en `.one` / `.other`: se piden por su base.
const es = {
  // --- Cabecera ---
  'app.title': 'Ajedrez Minado',
  'rail.open': 'Abrir opciones',
  'rail.close': 'Cerrar opciones',
  'lang.switch': 'Cambiar a ingles',
  'theme.pick': 'Elegir tema: {theme}',
  'theme.dark': 'Oscuro',
  'theme.light': 'Claro',

  // --- Juegos ---
  'game.pick': 'Elegir juego: {game}',
  'game.mined.hint': 'Ajedrez con minas escondidas',
  'game.chess': 'Ajedrez',
  'game.chess.hint': 'El de siempre, sin minas',
  'game.sweeper': 'Buscaminas',
  'game.sweeper.hint': 'Individual o carrera contra un rival',

  // --- Ajedrez ---
  'chess.promote': 'Elegir la pieza al coronar',

  // --- Buscaminas ---
  'sweeper.level': 'Cantidad de minas',
  'sweeper.mines': '{count} minas',
  'sweeper.raceMatch': 'Carrera online',
  'sweeper.raceMatchHint': 'Te buscamos un rival: gana el primero que limpia su tablero',
  'sweeper.raceFriend': 'Carrera con un amigo',
  'sweeper.help':
    'Clic: destapar. Clic derecho: bandera. Clic en un numero: destapar alrededor. Teclado: flechas y Enter o Espacio, con Shift para la bandera.',
  'sweeper.helpTouch': 'Toque: destapar. Mantener: bandera. Toque en un numero: destapar alrededor.',
  'sweeper.won': 'Tablero limpio en {secs} s.',
  'sweeper.lost': 'Pisaste una mina.',
  'sweeper.wellDone': 'Bien hecho!',
  'sweeper.newRecord': 'Nuevo record!',
  'sweeper.score': 'Tu tiempo es {secs}',
  'sweeper.place.1': '1.º',
  'sweeper.place.2': '2.º',
  'sweeper.place.3': '3.º',
  'sweeper.viewBoard': 'Ver tablero',
  'sweeper.lostTitle': 'Perdiste esta vez',
  'sweeper.drawTitle': 'Empate',
  'sweeper.furtherTitle': 'Llegaste mas lejos!',
  'sweeper.rematchAccept': 'Aceptar revancha',
  'sweeper.rematchWaiting': 'Esperando…',
  'sweeper.completed': 'Completaste el {pct}% del tablero',
  'sweeper.pickLevel': 'Partida nueva en otro nivel',
  'sweeper.restart': 'Reiniciar',
  'sweeper.minesLeft': 'Minas sin marcar',
  'sweeper.time': 'Segundos',
  'face.smile': 'En juego',
  'face.worried': 'En juego',
  'face.cool': 'Tablero limpio',
  'face.dead': 'Exploto',

  // --- Carrera ---
  'race.noRival': 'Esperando a que llegue tu rival.',
  'race.bothReady': 'Empieza cuando los dos esten listos.',
  'race.waitingReady': 'Falta que tu rival este listo.',
  'race.getReady': 'Preparate…',
  'race.go': 'Gana el primero que limpia su tablero.',
  'race.youExploded': 'Explotaste. Si tu rival tambien explota, gana el que destapo mas.',
  'race.rivalExploded': 'Tu rival exploto. Limpia tu tablero para ganar.',
  'race.won': 'Ganaste: limpiaste tu tablero primero.',
  'race.wonAbandoned': 'Ganaste: tu rival abandono.',
  'race.lost': 'Perdiste: tu rival limpio su tablero primero.',
  'race.lostAbandoned': 'Perdiste por ausencia.',
  'race.wonMore': 'Ganaste: explotaron los dos y destapaste mas.',
  'race.lostMore': 'Perdiste: explotaron los dos y tu rival destapo mas.',
  'race.draw': 'Empate: explotaron los dos con lo mismo destapado.',
  'race.drawAbandoned': 'Empate: nadie limpio su tablero.',
  'race.ready': 'Listo',
  'race.unready': 'Cancelar Listo',
  'race.side.ready': 'Listo',
  'race.score': 'Victorias',
  'race.side.exploded': 'Exploto',

  // --- App ---
  'app.caption': 'Clic derecho: poner o quitar una bandera.',
  'app.captionTouch': 'Mantener: poner o quitar una bandera.',

  // --- Colores y piezas ---
  'color.w': 'Blancas',
  'color.b': 'Negras',
  'colorLower.w': 'blancas',
  'colorLower.b': 'negras',
  'piece.k': 'rey',
  'piece.q': 'dama',
  'piece.r': 'torre',
  'piece.b': 'alfil',
  'piece.n': 'caballo',
  'piece.p': 'peon',
  'board.pieceAlt': '{piece} ({color})',
  'board.mine': 'mina',
  'board.flag': 'bandera',

  // --- Opciones del menu ---
  'mode.online': 'Online',
  'mode.online.hint': 'Crea una sala o entra con un codigo',
  'mode.bot': 'Contra la maquina',
  'mode.bot.hint': 'Elige la fuerza del rival',
  'mode.hotseat': 'Dos jugadores',
  'mode.hotseat.hint': 'Mismo dispositivo, el tablero gira en cada turno',
  'difficulty.easy': 'Facil',
  'difficulty.normal': 'Normal',
  'difficulty.hard': 'Dificil',

  // --- Menu ---
  'menu.mineCount': '{count} minas',
  'menu.mineHelp': 'escondidas en el centro. La que pises explota con todo alrededor.',
  'menu.resume.title': 'Tenes una partida sin terminar',
  'menu.resume.button': 'Volver a mi partida',
  'menu.resume.room': 'Sala',
  'menu.resume.detail':
    'Volves con la posicion como la dejaste. Si tardas demasiado, gana tu rival por abandono.',
  'menu.room.title': 'Tu sala sigue abierta',
  'menu.room.button': 'Volver a la sala',
  'menu.room.detail': 'El marcador sigue igual. Si tu rival esta ahi, pueden jugar la revancha.',
  'menu.clock': 'Reloj',
  'menu.start': 'Empezar partida',
  'menu.startHint': 'Te buscamos un rival.',
  'menu.friend': 'Jugar con un amigo',
  'menu.friendHint': 'Te damos un codigo para pasarle',
  'menu.joinPlaceholder': 'Entrar con un codigo',
  'menu.join': 'Unirse',
  'menu.options': 'Opciones de partida',
  'menu.mines': 'Cantidad de minas',
  'menu.color': 'Tu color',
  'menu.colorRandom': 'Al azar',
  'menu.botStrength': 'Fuerza de la maquina',

  // --- Lobby ---
  'lobby.caption': 'Las minas se reparten al crear la sala. Ni vos ni tu rival sabeis donde estan.',
  'lobby.backToMenu': 'Volver al menu',
  'lobby.searching': 'Buscando rival',
  'lobby.searchingHint': 'Te sentamos con el primero que pida una partida como esta.',
  'lobby.roomCode': 'Codigo de sala',
  'lobby.shareHint': 'Pasaselo a tu rival para que se una desde el menu.',
  'lobby.requesting': 'Conectado. Pidiendo la sala…',
  'lobby.connecting': 'Conectando con el servidor…',
  'lobby.stopSearching': 'Dejar de buscar',
  'lobby.cancel': 'Cancelar',

  // --- Mesa ---
  'side.you': 'Vos',
  'side.rival': 'Tu rival',
  'side.away': 'Sin conexion',
  'side.left': 'Se fue',
  'table.clockPaused': 'Reloj en pausa',

  // --- HUD ---
  'hud.room': 'Sala',
  'hud.reconnecting': 'Reconectando…',
  'hud.opponentOn': 'Rival conectado',
  'hud.waiting': 'Esperando al rival…',
  'hud.waitingSecs': 'Esperando al rival… {secs}s',
  'hud.opponentLeft': 'Tu rival se fue',
  'hud.opponentOffline': 'Tu rival esta sin conexion',
  'hud.minesAlt': 'minas',
  'hud.minesTitle': 'Minas sin detonar',
  'hud.move': 'Jugada',
  'hud.stallTitle':
    'Jugadas seguidas sin mover un peon, sin capturar y sin detonar. Al llegar al limite, tablas.',
  'hud.stallTitleChess':
    'Jugadas seguidas sin mover un peon ni capturar. Al llegar al limite, tablas.',
  'hud.stallLabel': 'Sin peon ni captura',
  'hud.turn.w': 'Turno de blancas',
  'hud.turn.b': 'Turno de negras',
  'hud.yourTurn': 'Te toca',
  'hud.check': 'JAQUE',
  'hud.end': 'Fin',
  'hud.endWins': '{reason} — ganan las {color}',
  'hud.game': 'Partida',
  'hud.decline': 'Rechazar',
  'hud.newGame': 'Partida nueva',
  'hud.sameSeed': 'Reiniciar misma semilla',
  'hud.menu': 'Menu',
  'hud.prefs': 'Preferencias',
  'hud.flip': 'Girar tablero',
  'hud.flipEach': 'Girar en cada turno',
  'hud.sound': 'Sonido',
  'hud.balanceShow': 'Mostrar panel de balance',
  'hud.balanceHide': 'Ocultar panel de balance',

  // --- Motivos de final ---
  'end.checkmate': 'Jaque mate',
  'end.stalemate': 'Rey ahogado: tablas',
  'end.king-destroyed': 'El rey ha volado por los aires',
  'end.both-kings-destroyed': 'Los dos reyes han volado: tablas',
  'end.insufficient-material': 'Tablas por material insuficiente',
  'end.fifty-move': 'Tablas por la regla de 50 jugadas',
  'end.threefold': 'Tablas por repeticion',
  'end.abandoned': 'Partida abandonada',
  'end.agreed-draw': 'Tablas acordadas',
  'end.timeout': 'Se acabo el tiempo',

  // --- Tablas ---
  'draw.accept': 'Aceptar tablas',
  'draw.offered': 'Tablas ofrecidas',
  'draw.cancel': 'Cancelar la oferta',
  'draw.wait.one': 'Tablas en {n} jugada',
  'draw.wait.other': 'Tablas en {n} jugadas',
  'draw.offerOnMove': 'Ofrecer tablas al mover',
  'draw.offer': 'Ofrecer tablas',

  // --- Fin de partida ---
  'over.title': 'Fin de la partida',
  'over.draw': 'Nadie gana: la partida acaba en tablas.',
  'over.youWon': 'Ganas tu.',
  'over.lostBot': 'Gana la maquina.',
  'over.lostOnline': 'Gana tu rival.',
  'over.winner': 'Ganan las {color}.',
  'over.again': 'Otra partida',
  'over.rematch': 'Revancha',
  'over.rematchWaiting': 'Esperando a tu rival…',
  'over.rematchTheirs': 'Tu rival quiere la revancha',
  'over.sameSeed': 'Repetir semilla',

  // --- Abandonar ---
  'leave.title': 'Abandonar la partida',
  'leave.body': 'Si sales ahora, la partida termina y gana tu rival. No se puede deshacer.',
  'leave.bodyDraw': 'Tu rival ya exploto. Si sales ahora, la carrera termina en empate.',
  'leave.stay': 'Seguir jugando',
  'leave.confirm': 'Abandonar',

  // --- Panel de balance ---
  'balance.title': 'Panel de balance',
  'balance.size': 'Tamano del tablero: {files}x{ranks}',
  'balance.mines': 'Minas: {count} de {max} ({pct}%)',
  'balance.rows': 'Filas con minas: {rows}',
  'balance.radius': 'Radio de explosion: {radius} ({side}x{side})',
  'balance.chain': 'Explosiones en cadena',
  'balance.transit': 'Revelar casillas de paso',
  'balance.kingImmune': 'Rey inmune a las minas',
  'balance.seed': 'Semilla',
  'balance.apply': 'Aplicar',

  // --- Errores del cliente ---
  'err.connect': 'No se pudo conectar con el servidor.',
  'err.replaced': 'Abriste esta partida en otra pestana. Seguila ahi.',
  'err.badCode': '"{code}" no es un codigo de sala valido: son 6 caracteres.',

  // --- Errores del servidor (uno por `ErrorCode` del protocolo) ---
  'srv.protocol-stale': 'Esta version del juego quedo vieja: recarga la pagina.',
  'srv.resume-refused': 'La sala no existe o el asiento no es tuyo',
  'srv.room-not-found': 'No existe ninguna sala con ese codigo',
  'srv.room-full': 'La sala ya esta completa',
  'srv.game-over': 'La partida ya ha terminado',
  'srv.game-not-over': 'La partida todavia no ha terminado',
  'srv.not-your-turn': 'No es tu turno',
  'srv.not-seated': 'No estas sentado en esta sala',
  'srv.not-in-room': 'No estas sentado en ninguna sala',
  'srv.rival-gone': 'Tu rival ya no esta en la sala',
  'srv.draw-already-offered': 'Ya has ofrecido tablas',
  'srv.draw-cooldown.one': 'Falta {n} jugada para volver a ofrecer tablas',
  'srv.draw-cooldown.other': 'Faltan {n} jugadas para volver a ofrecer tablas',
  'srv.no-draw-offer': 'No hay ninguna oferta de tablas que rechazar',
  'srv.illegal-move': 'Movimiento invalido',
  'srv.bad-message': 'Mensaje mal formado',
  'srv.unknown-message': 'Mensaje desconocido',
};

export type Key = keyof typeof es;

/**
 * El ingles tiene que tener EXACTAMENTE las claves del espanol: `Record<Key, string>` falla
 * al compilar si falta una y, por ser un literal, tambien si sobra.
 */
const en: Record<Key, string> = {
  'app.title': 'Chess Minesweeper',
  'rail.open': 'Open options',
  'rail.close': 'Close options',
  'lang.switch': 'Switch to Spanish',
  'theme.pick': 'Choose theme: {theme}',
  'theme.dark': 'Dark',
  'theme.light': 'Light',

  'game.pick': 'Choose game: {game}',
  'game.mined.hint': 'Chess with hidden mines',
  'game.chess': 'Chess',
  'game.chess.hint': 'The classic, no mines',
  'game.sweeper': 'Minesweeper',
  'game.sweeper.hint': 'Solo, or race an opponent',

  'chess.promote': 'Choose the promotion piece',

  'sweeper.level': 'Number of mines',
  'sweeper.mines': '{count} mines',
  'sweeper.raceMatch': 'Online race',
  'sweeper.raceMatchHint': "We'll find you an opponent: first to clear their board wins",
  'sweeper.raceFriend': 'Race a friend',
  'sweeper.help':
    'Click: uncover. Right click: flag. Click a number: uncover around it. Keyboard: arrows and Enter or Space, with Shift to flag.',
  'sweeper.helpTouch': 'Tap: uncover. Hold: flag. Tap a number: uncover around it.',
  'sweeper.won': 'Board cleared in {secs} s.',
  'sweeper.lost': 'You hit a mine.',
  'sweeper.wellDone': 'Well done!',
  'sweeper.newRecord': 'New record!',
  'sweeper.score': 'Your score is {secs}',
  'sweeper.place.1': '1st',
  'sweeper.place.2': '2nd',
  'sweeper.place.3': '3rd',
  'sweeper.viewBoard': 'View board',
  'sweeper.lostTitle': 'You lost this one',
  'sweeper.drawTitle': "It's a draw",
  'sweeper.furtherTitle': 'You got further!',
  'sweeper.rematchAccept': 'Accept rematch',
  'sweeper.rematchWaiting': 'Waiting…',
  'sweeper.completed': 'Game {pct}% complete',
  'sweeper.pickLevel': 'New game at another level',
  'sweeper.restart': 'Restart',
  'sweeper.minesLeft': 'Unmarked mines',
  'sweeper.time': 'Seconds',
  'face.smile': 'Playing',
  'face.worried': 'Playing',
  'face.cool': 'Board cleared',
  'face.dead': 'Blown up',

  'race.noRival': 'Waiting for your opponent to arrive.',
  'race.bothReady': 'It starts when you are both ready.',
  'race.waitingReady': 'Waiting for your opponent to be ready.',
  'race.getReady': 'Get ready…',
  'race.go': 'First to clear their board wins.',
  'race.youExploded': 'You blew up. If your opponent does too, whoever uncovered more wins.',
  'race.rivalExploded': 'Your opponent blew up. Clear your board to win.',
  'race.won': 'You win: you cleared your board first.',
  'race.wonAbandoned': 'You win: your opponent left.',
  'race.lost': 'You lose: your opponent cleared their board first.',
  'race.lostAbandoned': 'You lose: you were away too long.',
  'race.wonMore': 'You win: you both blew up and you uncovered more.',
  'race.lostMore': 'You lose: you both blew up and your opponent uncovered more.',
  'race.draw': 'Draw: you both blew up with the same amount uncovered.',
  'race.drawAbandoned': 'Draw: nobody cleared their board.',
  'race.ready': 'Ready',
  'race.unready': 'Cancel Ready',
  'race.side.ready': 'Ready',
  'race.score': 'Wins',
  'race.side.exploded': 'Blown up',

  'app.caption': 'Right click: place or remove a flag.',
  'app.captionTouch': 'Hold: place or remove a flag.',

  'color.w': 'White',
  'color.b': 'Black',
  'colorLower.w': 'white',
  'colorLower.b': 'black',
  'piece.k': 'king',
  'piece.q': 'queen',
  'piece.r': 'rook',
  'piece.b': 'bishop',
  'piece.n': 'knight',
  'piece.p': 'pawn',
  'board.pieceAlt': '{color} {piece}',
  'board.mine': 'mine',
  'board.flag': 'flag',

  'mode.online': 'Online',
  'mode.online.hint': 'Create a room or join with a code',
  'mode.bot': 'Against the computer',
  'mode.bot.hint': "Choose your opponent's strength",
  'mode.hotseat': 'Two players',
  'mode.hotseat.hint': 'Same device, the board turns every move',
  'difficulty.easy': 'Easy',
  'difficulty.normal': 'Normal',
  'difficulty.hard': 'Hard',

  'menu.mineCount': '{count} mines',
  'menu.mineHelp': 'hidden in the middle. Step on one and everything around it blows up.',
  'menu.resume.title': 'You have an unfinished game',
  'menu.resume.button': 'Back to my game',
  'menu.resume.room': 'Room',
  'menu.resume.detail':
    'You come back to the position as you left it. If you take too long, your opponent wins by abandonment.',
  'menu.room.title': 'Your room is still open',
  'menu.room.button': 'Back to the room',
  'menu.room.detail': 'The score is still there. If your opponent is too, you can play a rematch.',
  'menu.clock': 'Clock',
  'menu.start': 'Start game',
  'menu.startHint': "We'll find you an opponent.",
  'menu.friend': 'Play with a friend',
  'menu.friendHint': 'We give you a code to share',
  'menu.joinPlaceholder': 'Join with a code',
  'menu.join': 'Join',
  'menu.options': 'Game options',
  'menu.mines': 'Number of mines',
  'menu.color': 'Your color',
  'menu.colorRandom': 'Random',
  'menu.botStrength': 'Computer strength',

  'lobby.caption':
    'Mines are placed when the room is created. Neither you nor your opponent knows where they are.',
  'lobby.backToMenu': 'Back to menu',
  'lobby.searching': 'Looking for an opponent',
  'lobby.searchingHint': "We'll seat you with the first player who asks for a game like this one.",
  'lobby.roomCode': 'Room code',
  'lobby.shareHint': 'Pass it to your opponent so they can join from the menu.',
  'lobby.requesting': 'Connected. Requesting the room…',
  'lobby.connecting': 'Connecting to the server…',
  'lobby.stopSearching': 'Stop searching',
  'lobby.cancel': 'Cancel',

  'side.you': 'You',
  'side.rival': 'Your opponent',
  'side.away': 'Disconnected',
  'side.left': 'Left',
  'table.clockPaused': 'Clock paused',

  'hud.room': 'Room',
  'hud.reconnecting': 'Reconnecting…',
  'hud.opponentOn': 'Opponent connected',
  'hud.waiting': 'Waiting for the opponent…',
  'hud.waitingSecs': 'Waiting for the opponent… {secs}s',
  'hud.opponentLeft': 'Your opponent left',
  'hud.opponentOffline': 'Your opponent is offline',
  'hud.minesAlt': 'mines',
  'hud.minesTitle': 'Undetonated mines',
  'hud.move': 'Move',
  'hud.stallTitle':
    'Consecutive moves without a pawn move, a capture or a detonation. At the limit, it is a draw.',
  'hud.stallTitleChess':
    'Consecutive moves without a pawn move or a capture. At the limit, it is a draw.',
  'hud.stallLabel': 'No pawn or capture',
  'hud.turn.w': "White's turn",
  'hud.turn.b': "Black's turn",
  'hud.yourTurn': 'Your turn',
  'hud.check': 'CHECK',
  'hud.end': 'End',
  'hud.endWins': '{reason} — {color} wins',
  'hud.game': 'Game',
  'hud.decline': 'Decline',
  'hud.newGame': 'New game',
  'hud.sameSeed': 'Restart with same seed',
  'hud.menu': 'Menu',
  'hud.prefs': 'Preferences',
  'hud.flip': 'Flip board',
  'hud.flipEach': 'Flip every turn',
  'hud.sound': 'Sound',
  'hud.balanceShow': 'Show balance panel',
  'hud.balanceHide': 'Hide balance panel',

  'end.checkmate': 'Checkmate',
  'end.stalemate': 'Stalemate: draw',
  'end.king-destroyed': 'The king was blown up',
  'end.both-kings-destroyed': 'Both kings were blown up: draw',
  'end.insufficient-material': 'Draw by insufficient material',
  'end.fifty-move': 'Draw by the 50-move rule',
  'end.threefold': 'Draw by repetition',
  'end.abandoned': 'Game abandoned',
  'end.agreed-draw': 'Draw by agreement',
  'end.timeout': 'Time is up',

  'draw.accept': 'Accept draw',
  'draw.offered': 'Draw offered',
  'draw.cancel': 'Cancel the offer',
  'draw.wait.one': 'Draw in {n} move',
  'draw.wait.other': 'Draw in {n} moves',
  'draw.offerOnMove': 'Offer draw with your move',
  'draw.offer': 'Offer draw',

  'over.title': 'Game over',
  'over.draw': 'Nobody wins: the game ends in a draw.',
  'over.youWon': 'You win.',
  'over.lostBot': 'The computer wins.',
  'over.lostOnline': 'Your opponent wins.',
  'over.winner': 'The {color} pieces win.',
  'over.again': 'Play again',
  'over.rematch': 'Rematch',
  'over.rematchWaiting': 'Waiting for your opponent…',
  'over.rematchTheirs': 'Your opponent wants a rematch',
  'over.sameSeed': 'Replay seed',

  'leave.title': 'Abandon the game',
  'leave.body': 'If you leave now, the game ends and your opponent wins. This cannot be undone.',
  'leave.bodyDraw': 'Your opponent already blew up. If you leave now, the race ends in a draw.',
  'leave.stay': 'Keep playing',
  'leave.confirm': 'Abandon',

  'balance.title': 'Balance panel',
  'balance.size': 'Board size: {files}x{ranks}',
  'balance.mines': 'Mines: {count} of {max} ({pct}%)',
  'balance.rows': 'Ranks with mines: {rows}',
  'balance.radius': 'Blast radius: {radius} ({side}x{side})',
  'balance.chain': 'Chain explosions',
  'balance.transit': 'Reveal squares along the path',
  'balance.kingImmune': 'King immune to mines',
  'balance.seed': 'Seed',
  'balance.apply': 'Apply',

  'err.connect': 'Could not connect to the server.',
  'err.replaced': 'You opened this game in another tab. Carry on there.',
  'err.badCode': '"{code}" is not a valid room code: it is 6 characters.',

  'srv.protocol-stale': 'This version of the game is out of date: reload the page.',
  'srv.resume-refused': 'The room does not exist or the seat is not yours',
  'srv.room-not-found': 'No room exists with that code',
  'srv.room-full': 'The room is already full',
  'srv.game-over': 'The game is already over',
  'srv.game-not-over': 'The game is not over yet',
  'srv.not-your-turn': 'It is not your turn',
  'srv.not-seated': 'You are not seated in this room',
  'srv.not-in-room': 'You are not seated in any room',
  'srv.rival-gone': 'Your opponent has left the room',
  'srv.draw-already-offered': 'You have already offered a draw',
  'srv.draw-cooldown.one': '{n} move left before you can offer a draw again',
  'srv.draw-cooldown.other': '{n} moves left before you can offer a draw again',
  'srv.no-draw-offer': 'There is no draw offer to decline',
  'srv.illegal-move': 'Invalid move',
  'srv.bad-message': 'Malformed message',
  'srv.unknown-message': 'Unknown message',
};

const DICTIONARIES: Record<Lang, Record<Key, string>> = { es, en };

/** Claves plurales, sin el sufijo: `draw.wait` para `draw.wait.one` y `draw.wait.other`. */
export type PluralBase = Key extends infer K ? (K extends `${infer B}.one` ? B : never) : never;

export type Params = Record<string, string | number>;

/**
 * Lo que un modulo sin React puede devolver en vez de texto. `raw` es para lo que ya viene
 * escrito, como los errores del servidor: no se traduce.
 */
export type Text =
  | { key: Key; params?: Params }
  | { plural: PluralBase; n: number; params?: Params }
  | { raw: string };

export const text = (key: Key, params?: Params): Text => ({ key, params });

const interpolate = (template: string, params: Params | undefined): string =>
  params === undefined
    ? template
    : template.replace(/\{(\w+)\}/g, (whole, name: string) =>
        name in params ? String(params[name]) : whole,
      );

/** Resuelve una clave o un `Text` al idioma pedido. */
export function translate(lang: Lang, input: Key | Text, params?: Params): string {
  const dict = DICTIONARIES[lang];
  if (typeof input === 'string') return interpolate(dict[input], params);
  if ('raw' in input) return input.raw;
  if ('plural' in input) {
    const form = new Intl.PluralRules(lang).select(input.n) === 'one' ? 'one' : 'other';
    const key = `${input.plural}.${form}` as Key;
    return interpolate(dict[key], { ...input.params, n: input.n });
  }
  return interpolate(dict[input.key], input.params);
}

/** Para los tests: todas las claves de un idioma. */
export const keysOf = (lang: Lang): string[] => Object.keys(DICTIONARIES[lang]);
export const rawTemplate = (lang: Lang, key: Key): string => DICTIONARIES[lang][key];
