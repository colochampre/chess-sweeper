/** 006 FR-5: la carrera de buscaminas. */
import { describe, expect, it } from 'vitest';
import {
  ABSENCE_FORFEIT_MS,
  RACE_COUNTDOWN_MS,
  createRace,
  forfeitAbsentRace,
  intentToQuery,
  isRoomError,
  leaveRace,
  markRaceDisconnected,
  matchKey,
  parseIntent,
  playRace,
  raceViewFor,
  resumeRaceSeat,
  setRaceReady,
  sweepRace,
  takeRaceSeat,
  type Color,
  type RaceRoom,
  type RaceSeat,
} from '@cm/engine';

const T0 = 1_000_000;
const GO = T0 + RACE_COUNTDOWN_MS;

const sit = (room: RaceRoom): RaceSeat => {
  const seat = takeRaceSeat(room, T0);
  if (isRoomError(seat)) throw new Error(seat.error);
  return seat;
};
const full = (): RaceRoom => {
  const room = createRace('AAAAAA', 'beginner', T0);
  sit(room);
  sit(room);
  return room;
};
const started = (): RaceRoom => {
  const room = full();
  setRaceReady(room, 'w', true, T0);
  setRaceReady(room, 'b', true, T0);
  return room;
};
const boardOf = (room: RaceRoom, color: Color) => room.seats[color]!.board;
/** Destapa todo lo que no es mina, como quien juega perfecto. */
const clear = (room: RaceRoom, color: Color, now = GO): void => {
  playRace(room, color, 'open', 40, now);
  for (let i = 0; i < 81; i++) if (!boardOf(room, color).mines![i]) playRace(room, color, 'open', i, now);
};
const explode = (room: RaceRoom, color: Color, now = GO): void => {
  playRace(room, color, 'open', 40, now);
  playRace(room, color, 'open', boardOf(room, color).mines!.indexOf(true), now);
};
/** Deja destapadas justo `count` casillas sin mina: los campos se sortean, y no salen iguales solos. */
const uncover = (room: RaceRoom, color: Color, count: number): void => {
  playRace(room, color, 'open', 40, GO);
  const seat = room.seats[color]!;
  let left = count;
  seat.board = {
    ...seat.board,
    status: 'playing',
    revealed: seat.board.mines!.map((mine) => !mine && left-- > 0),
  };
};
const explodeWith = (room: RaceRoom, color: Color, count: number): void => {
  uncover(room, color, count);
  playRace(room, color, 'open', boardOf(room, color).mines!.indexOf(true), GO);
};
const outcomes = (room: RaceRoom) => ({
  w: raceViewFor(room, 'w', GO).outcome,
  b: raceViewFor(room, 'b', GO).outcome,
  reason: raceViewFor(room, 'w', GO).reason,
});

describe('006 FR-5 carrera', () => {
  it('AC-501: hace falta que los dos esten listos, y entonces cuenta 3 segundos', () => {
    const room = full();
    setRaceReady(room, 'w', true, T0);
    expect(raceViewFor(room, 'w', T0)).toMatchObject({ phase: 'lobby', startsInMs: null });
    setRaceReady(room, 'b', true, T0);
    expect(raceViewFor(room, 'w', T0)).toMatchObject({ phase: 'countdown', startsInMs: 3000 });
    expect(raceViewFor(room, 'b', T0 + 1000).startsInMs).toBe(2000);
    expect(raceViewFor(room, 'b', GO)).toMatchObject({ phase: 'playing', startsInMs: null });
  });

  it('AC-501: con un solo jugador, estar listo no empieza nada; y se puede retirar', () => {
    const room = createRace('AAAAAA', 'beginner', T0);
    sit(room);
    setRaceReady(room, 'w', true, T0);
    expect(room.phase).toBe('lobby');
    setRaceReady(room, 'w', false, T0);
    sit(room);
    setRaceReady(room, 'b', true, T0);
    expect(room.phase).toBe('lobby');
  });

  it('AC-502: antes de que acabe la cuenta el tablero no responde', () => {
    const room = full();
    expect(playRace(room, 'w', 'open', 0, T0)).toBe(false);
    setRaceReady(room, 'w', true, T0);
    setRaceReady(room, 'b', true, T0);
    for (const op of ['open', 'flag', 'chord'] as const) {
      expect(playRace(room, 'w', op, 0, GO - 1)).toBe(false);
    }
    expect(playRace(room, 'w', 'open', 0, GO)).toBe(true);
  });

  it('AC-503: gana el primero que limpia, y ahi se acaba', () => {
    const room = started();
    clear(room, 'b');
    expect(raceViewFor(room, 'b', GO)).toMatchObject({ phase: 'over', outcome: 'won', reason: 'cleared' });
    expect(raceViewFor(room, 'w', GO)).toMatchObject({ phase: 'over', outcome: 'lost' });
    expect(playRace(room, 'w', 'open', 0, GO)).toBe(false);
  });

  it('AC-504: si uno explota el otro sigue, y todavia puede ganar', () => {
    const room = started();
    explode(room, 'w');
    expect(raceViewFor(room, 'b', GO)).toMatchObject({ phase: 'playing', outcome: null });
    expect(playRace(room, 'w', 'open', 0, GO)).toBe(false);
    clear(room, 'b');
    expect(raceViewFor(room, 'b', GO).outcome).toBe('won');
  });

  it.each([
    ['primero el que destapo mas', 'w', 'b'],
    ['primero el que destapo menos', 'b', 'w'],
  ] as const)('AC-504: si explotan los dos gana el que mas destapo, explote %s', (_when, first, second) => {
    const room = started();
    const count = { w: 30, b: 20 };
    explodeWith(room, first, count[first]);
    explodeWith(room, second, count[second]);
    expect(outcomes(room)).toEqual({ w: 'won', b: 'lost', reason: 'both-exploded' });
  });

  it('AC-504: con lo mismo destapado es empate', () => {
    const room = started();
    explodeWith(room, 'w', 25);
    explodeWith(room, 'b', 25);
    expect(outcomes(room)).toEqual({ w: 'draw', b: 'draw', reason: 'both-exploded' });
  });

  it('AC-504: explotar al destapar alrededor cuenta lo que ya habia destapado', () => {
    const room = started();
    explodeWith(room, 'b', 1);
    playRace(room, 'w', 'open', 40, GO);
    // Un numero destapado con las banderas mal puestas: al destapar alrededor pisa una mina.
    const { revealed, adjacency, mines } = boardOf(room, 'w');
    const hidden = (cell: number) =>
      [-10, -9, -8, -1, 1, 8, 9, 10]
        .map((d) => cell + d)
        .filter((n) => n >= 0 && n < 81 && Math.abs((n % 9) - (cell % 9)) <= 1 && !revealed[n]);
    const number = revealed.findIndex(
      (seen, cell) =>
        seen && adjacency[cell] > 0 && hidden(cell).filter((n) => !mines![n]).length >= adjacency[cell],
    );
    for (const cell of hidden(number).filter((n) => !mines![n]).slice(0, adjacency[number])) {
      playRace(room, 'w', 'flag', cell, GO);
    }
    expect(playRace(room, 'w', 'chord', number, GO)).toBe(true);
    expect(boardOf(room, 'w').status).toBe('lost');
    expect(outcomes(room)).toEqual({ w: 'won', b: 'lost', reason: 'both-exploded' });
  });

  it('AC-523: al que gana limpiando se le dice cuanto tardo desde el fin de la cuenta', () => {
    const room = started();
    clear(room, 'b', GO + 12_345);
    expect(raceViewFor(room, 'b', GO + 20_000).clearedMs).toBe(12_345);
    expect(raceViewFor(room, 'w', GO + 20_000).clearedMs).toBeNull();
  });

  it('AC-523: sin ganar limpiando no hay tiempo', () => {
    const live = started();
    playRace(live, 'w', 'open', 40, GO);
    const byCount = started();
    explodeWith(byCount, 'w', 30);
    explodeWith(byCount, 'b', 20);
    const tie = started();
    explodeWith(tie, 'w', 20);
    explodeWith(tie, 'b', 20);
    const left = started();
    leaveRace(left, 'b', GO);
    for (const room of [live, byCount, tie, left]) {
      for (const color of ['w', 'b'] as const) {
        expect(raceViewFor(room, color, GO).clearedMs).toBeNull();
      }
    }
  });

  it('AC-523: una sala guardada antes de medir el tiempo se lee sin fallar', () => {
    const room = started();
    clear(room, 'w', GO + 500);
    const saved = JSON.parse(JSON.stringify(room)) as RaceRoom;
    delete saved.clearedMs;
    expect(raceViewFor(saved, 'w', GO)).toMatchObject({ outcome: 'won', clearedMs: null });
  });

  it('AC-512/AC-523: la revancha no arrastra el tiempo de la carrera anterior', () => {
    const room = started();
    clear(room, 'w', GO + 500);
    expect(room.clearedMs).toBe(500);
    setRaceReady(room, 'w', true, GO + 600);
    setRaceReady(room, 'b', true, GO + 600);
    expect(room.clearedMs).toBeUndefined();
  });

  const wins = (room: RaceRoom) => {
    const view = raceViewFor(room, 'w', GO);
    return { w: view.you.wins, b: view.rival?.wins };
  };
  const rematch = (room: RaceRoom): void => {
    // Pedida a las T0: su cuenta termina en GO, que es cuando juega `clear`.
    setRaceReady(room, 'w', true, T0);
    setRaceReady(room, 'b', true, T0);
  };

  it.each<[string, (room: RaceRoom) => void]>([
    ['limpiando', (room) => clear(room, 'w')],
    [
      'por porcentaje',
      (room) => {
        explodeWith(room, 'w', 30);
        explodeWith(room, 'b', 20);
      },
    ],
    ['porque el rival se va', (room) => leaveRace(room, 'b', GO)],
    [
      'porque se agota la ausencia del rival',
      (room) => {
        markRaceDisconnected(room, 'b', room.seats.b!.session, GO);
        forfeitAbsentRace(room, GO + ABSENCE_FORFEIT_MS);
      },
    ],
  ])('AC-525: ganar %s suma una victoria', (_how, end) => {
    const room = started();
    expect(wins(room)).toEqual({ w: 0, b: 0 });
    end(room);
    expect(wins(room)).toEqual({ w: 1, b: 0 });
  });

  it('AC-525: el empate no suma', () => {
    const room = started();
    explodeWith(room, 'w', 20);
    explodeWith(room, 'b', 20);
    expect(wins(room)).toEqual({ w: 0, b: 0 });
  });

  it('AC-525: la revancha conserva el marcador y lo va sumando', () => {
    const room = started();
    clear(room, 'w');
    rematch(room);
    expect(wins(room)).toEqual({ w: 1, b: 0 });
    clear(room, 'b');
    rematch(room);
    clear(room, 'w');
    expect(wins(room)).toEqual({ w: 2, b: 1 });
  });

  it('AC-525: caerse y volver no toca el marcador', () => {
    const room = started();
    clear(room, 'w');
    markRaceDisconnected(room, 'w', room.seats.w!.session, GO);
    markRaceDisconnected(room, 'b', room.seats.b!.session, GO);
    resumeRaceSeat(room, room.seats.w!.token, GO);
    resumeRaceSeat(room, room.seats.b!.token, GO);
    expect(wins(room)).toEqual({ w: 1, b: 0 });
  });

  it('AC-525: si el rival se va, el marcador sigue a la vista hasta que llega otro, y empieza de cero', () => {
    const room = started();
    clear(room, 'w');
    rematch(room);
    clear(room, 'b');
    leaveRace(room, 'b', GO);
    expect(wins(room)).toEqual({ w: 1, b: 1 });
    sit(room);
    expect(wins(room)).toEqual({ w: 0, b: 0 });
  });

  it('AC-525: un rival que llega tras irse otro en la espera tambien empieza de cero', () => {
    const room = started();
    clear(room, 'w');
    rematch(room);
    leaveRace(room, 'b', GO);
    sit(room);
    expect(wins(room)).toEqual({ w: 0, b: 0 });
  });

  it('AC-525: una sala guardada antes del marcador empieza en cero y cuenta', () => {
    const room = started();
    const saved = JSON.parse(JSON.stringify(room)) as RaceRoom;
    delete saved.seats.w!.wins;
    delete saved.seats.b!.wins;
    expect(wins(saved)).toEqual({ w: 0, b: 0 });
    clear(saved, 'w');
    expect(wins(saved)).toEqual({ w: 1, b: 0 });
  });

  it('AC-505: jugar toca el tablero propio y solo ese', () => {
    const room = started();
    const before = boardOf(room, 'b');
    playRace(room, 'w', 'open', 0, GO);
    expect(boardOf(room, 'b')).toBe(before);
  });

  it('AC-506: los dos campos se reparten distinto', () => {
    const room = started();
    playRace(room, 'w', 'open', 40, GO);
    playRace(room, 'b', 'open', 40, GO);
    expect(boardOf(room, 'w').mines).not.toEqual(boardOf(room, 'b').mines);
    expect(boardOf(room, 'w').mineCount).toBe(boardOf(room, 'b').mineCount);
  });

  it('AC-509: la vista no lleva ni las minas ni las semillas ni las credenciales', () => {
    const room = started();
    playRace(room, 'w', 'open', 40, GO);
    const wire = JSON.stringify(raceViewFor(room, 'b', GO));
    for (const secret of ['"mines"', 'seed', 'token', 'session']) expect(wire).not.toContain(secret);
    expect(raceViewFor(room, 'b', GO).rival!.board.cells).not.toMatch(/[*X]/);
  });

  it('AC-521: los numeros adelantados son los del tablero propio, y al rival no le llegan', () => {
    const room = started();
    playRace(room, 'w', 'open', 40, GO);
    const mine = raceViewFor(room, 'w', GO);
    expect(mine.ahead).toHaveLength(81);
    // Lo que se ve esta tambien en lo adelantado, que solo anade.
    [...mine.you.board.cells].forEach((c, i) => c !== '#' && expect(mine.ahead[i]).toBe(c));

    const theirs = raceViewFor(room, 'b', GO);
    expect(theirs.ahead).toBe('');
    expect(theirs.rival!.board.cells).toBe(mine.you.board.cells);
    expect(Object.keys(theirs.rival!)).not.toContain('ahead');
  });

  it('AC-521: terminada la carrera no se adelanta nada, aunque quede tablero', () => {
    const room = started();
    playRace(room, 'w', 'open', 40, GO);
    clear(room, 'b');
    expect(raceViewFor(room, 'w', GO)).toMatchObject({ phase: 'over', ahead: '' });
  });

  it('AC-522: cada vista dice cual fue la ultima jugada atendida, cambiase algo o no', () => {
    const room = started();
    const ack = () => raceViewFor(room, 'w', GO).ack;
    expect(ack()).toBe(0);
    expect(sweepRace(room, 'w', { op: 'flag', cell: 3, seq: 1 }, GO)).toBe(true);
    expect(ack()).toBe(1);
    expect(sweepRace(room, 'w', { op: 'open', cell: 3, seq: 2 }, GO)).toBe(false); // con bandera
    expect(ack()).toBe(2);
    expect(raceViewFor(room, 'b', GO).ack).toBe(0);
  });

  it('AC-522: el numero de jugada viene de la red, asi que uno absurdo no se guarda', () => {
    const room = started();
    for (const seq of ['9', null, undefined, NaN, 1.5, {}]) {
      sweepRace(room, 'w', { op: 'flag', cell: 3, seq: seq as number }, GO);
      expect(raceViewFor(room, 'w', GO).ack).toBe(0);
    }
  });

  it('AC-522: al volver tras una caida la cuenta de jugadas empieza de cero', () => {
    const room = started();
    sweepRace(room, 'w', { op: 'flag', cell: 3, seq: 50 }, GO);
    resumeRaceSeat(room, room.seats.w!.token, GO);
    expect(raceViewFor(room, 'w', GO).ack).toBe(0);
  });

  it('AC-510: irse con el tablero en juego da la victoria al rival', () => {
    const room = started();
    leaveRace(room, 'w', GO);
    expect(raceViewFor(room, 'b', GO)).toMatchObject({ outcome: 'won', reason: 'abandoned' });
  });

  it('AC-510: quien ya exploto se va sin terminar la carrera del otro', () => {
    const room = started();
    explode(room, 'w');
    leaveRace(room, 'w', GO);
    expect(raceViewFor(room, 'b', GO).phase).toBe('playing');
    // Y su asiento no se le da a un tercero a mitad de carrera.
    expect(isRoomError(takeRaceSeat(room, GO))).toBe(true);
    explode(room, 'b');
    expect(raceViewFor(room, 'b', GO).phase).toBe('over');
  });

  it('AC-510: quien se fue no gana por haber destapado mas', () => {
    const room = started();
    explodeWith(room, 'w', 30);
    leaveRace(room, 'w', GO);
    explodeWith(room, 'b', 20);
    // No es `both-exploded`: la barra diria que destaparon lo mismo, y no es cierto.
    expect(raceViewFor(room, 'b', GO)).toMatchObject({ outcome: 'draw', reason: 'abandoned' });
  });

  it('AC-510: quien se queda gana a uno que se fue tras explotar si destapa mas', () => {
    const room = started();
    explodeWith(room, 'w', 20);
    leaveRace(room, 'w', GO);
    explodeWith(room, 'b', 30);
    expect(raceViewFor(room, 'b', GO)).toMatchObject({ outcome: 'won', reason: 'both-exploded' });
  });

  it.each([
    ['gana el que exploto si habia destapado mas', 30, 20, 'won'],
    ['con menos es empate', 10, 20, 'draw'],
    ['con lo mismo es empate', 20, 20, 'draw'],
  ] as const)('AC-510: irse cuando el rival ya habia explotado: %s', (_when, exploded, leaver, outcome) => {
    const room = started();
    explodeWith(room, 'w', exploded);
    uncover(room, 'b', leaver);
    leaveRace(room, 'b', GO);
    expect(raceViewFor(room, 'w', GO)).toMatchObject({ phase: 'over', outcome, reason: 'abandoned' });
  });

  it.each([
    [30, 20, 'won'],
    [10, 20, 'draw'],
  ] as const)('AC-510: la ausencia contra quien ya exploto: %i contra %i, %s', (exploded, absent, outcome) => {
    const room = started();
    explodeWith(room, 'w', exploded);
    uncover(room, 'b', absent);
    markRaceDisconnected(room, 'b', room.seats.b!.session, GO);
    expect(forfeitAbsentRace(room, GO + ABSENCE_FORFEIT_MS)).toBe(true);
    expect(raceViewFor(room, 'w', GO)).toMatchObject({ outcome, reason: 'abandoned' });
  });

  it('AC-510: la ausencia se cobra al agotar el plazo, y volver no lo devuelve', () => {
    const room = started();
    const seat = room.seats.w!;
    markRaceDisconnected(room, 'w', seat.session, GO);
    expect(forfeitAbsentRace(room, GO + 60_000)).toBe(false);
    expect(raceViewFor(room, 'b', GO + 60_000).rival!.msLeft).toBe(ABSENCE_FORFEIT_MS - 60_000);
    resumeRaceSeat(room, seat.token, GO + 60_000);
    markRaceDisconnected(room, 'w', room.seats.w!.session, GO + 70_000);
    expect(forfeitAbsentRace(room, GO + 70_000 + 60_000)).toBe(true);
    expect(raceViewFor(room, 'b', GO + 130_000).outcome).toBe('won');
  });

  it('AC-510: una conexion ya reemplazada no marca la ausencia', () => {
    const room = started();
    const old = room.seats.w!.session;
    resumeRaceSeat(room, room.seats.w!.token, GO);
    expect(markRaceDisconnected(room, 'w', old, GO)).toBe(false);
    expect(room.seats.w!.connected).toBe(true);
  });

  it('AC-511: perder la conexion en la cuenta atras la cancela', () => {
    const room = started();
    markRaceDisconnected(room, 'w', room.seats.w!.session, T0 + 1000);
    expect(raceViewFor(room, 'b', GO)).toMatchObject({ phase: 'lobby', startsInMs: null });
    expect(room.seats.b!.ready).toBe(false);
  });

  it('AC-511: irse en la cuenta atras deja el sitio libre y nadie gana', () => {
    const room = started();
    leaveRace(room, 'w', T0 + 1000);
    expect(raceViewFor(room, 'b', T0 + 1000)).toMatchObject({ phase: 'lobby', rival: null, outcome: null });
    expect(isRoomError(takeRaceSeat(room, T0 + 2000))).toBe(false);
  });

  it('AC-512: listos otra vez los dos, tableros nuevos y otra cuenta', () => {
    const room = started();
    clear(room, 'w');
    setRaceReady(room, 'w', true, GO);
    // Hasta que acepta el otro se sigue viendo como quedo la carrera.
    expect(raceViewFor(room, 'b', GO)).toMatchObject({ phase: 'over', outcome: 'lost' });
    setRaceReady(room, 'b', true, GO);
    const view = raceViewFor(room, 'w', GO);
    expect(view).toMatchObject({ phase: 'countdown', startsInMs: 3000, outcome: null });
    expect(view.you.board.cells).toBe('#'.repeat(81));
  });

  it('AC-512: si el rival se fue al terminar, otro puede ocupar su sitio', () => {
    const room = started();
    clear(room, 'w');
    leaveRace(room, 'b', GO);
    expect(raceViewFor(room, 'w', GO).rival).toMatchObject({ left: true, connected: false });
    expect(isRoomError(takeRaceSeat(room, GO))).toBe(false);
    expect(raceViewFor(room, 'w', GO)).toMatchObject({ phase: 'lobby', outcome: null });
  });

  it('AC-513: los parametros viajan por la URL y se validan', () => {
    const intent = { a: 'match', game: 'race', level: 'expert' } as const;
    expect(parseIntent(new URLSearchParams(intentToQuery(intent)))).toEqual(intent);
    for (const level of ['', 'toString', 'imposible']) {
      expect(parseIntent(new URLSearchParams({ a: 'create', game: 'race', level }))).toBeNull();
    }
  });

  it('AC-513: se empareja solo a igual cantidad de minas, y nunca con el ajedrez', () => {
    const key = matchKey({ game: 'race', level: 'expert' });
    expect(key).toBe(matchKey({ game: 'race', level: 'expert' }));
    expect(key).not.toBe(matchKey({ game: 'race', level: 'beginner' }));
  });
});
