import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { RacePhase, RaceSideView } from '@cm/engine';
import { useGame } from '../store.js';
import { useT } from '../lang.js';
import type { Key } from '../i18n.js';
import { reveal } from '../reveal.js';
import {
  canPeek,
  canSweep,
  countdownCue,
  countdownNumber,
  phaseNow,
  raceStatus,
  readyLabel,
  sideNote,
} from '../race.js';
import { playCountdown } from '../sfx.js';
import { ConfirmLeave } from './ConfirmLeave.js';
import { PresencePill } from './PresencePill.js';
import { useSecondsLeft } from './Hud.js';
import { SweeperBoard, type SweeperBoardProps } from './SweeperBoard.js';
import { RaceResult } from './RaceResult.js';

/**
 * Lo que se espera antes de subir al resultado. Deja ver como quedo el tablero, y que quien seguia
 * tocando casillas no se encuentre un boton bajo el dedo.
 */
const RESULT_DELAY_MS = 700;

/** La hora, refrescada solo mientras hay una cuenta atras que dibujar. */
function useCountdownClock(startsAt: number | null): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (startsAt === null) return;
    const id = window.setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= startsAt) window.clearInterval(id);
    }, 50);
    return () => window.clearInterval(id);
  }, [startsAt]);
  return startsAt === null ? now : Math.max(now, Date.now());
}

/** El nombre y lo que haya que decir de ese jugador: listo, exploto, se fue. */
function SideName({
  name,
  side,
  phase,
  secondsLeft = null,
}: {
  name: Key;
  side: RaceSideView;
  phase: RacePhase;
  secondsLeft?: number | null;
}) {
  const { t } = useT();
  const note = sideNote(side, phase);
  return (
    <>
      <strong>{t(name)}</strong>
      {note === 'race.side.exploded' ? (
        <span className="note">{t(note)}</span>
      ) : (
        note !== null && <PresencePill note={note} secondsLeft={secondsLeft} />
      )}
    </>
  );
}

/** Una puerta con la flecha hacia fuera, del color del texto: el boton es para salir (AC-1312 de 004). */
function ExitIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
      <path
        d="M8 3H3v14h5M13 6l4 4-4 4M17 10H8"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Cuantas carreras gano cada uno (AC-525 de 006). Tu numero a la izquierda, como tu tablero. En un
 * telefono no se ve: cada numero va en su pestana.
 */
function Score({ mine, theirs }: { mine: number; theirs: number }) {
  const { t } = useT();
  return (
    <div className="race-score" role="group" aria-label={t('race.score')}>
      <span>
        <span className="name">{t('side.you')}</span> <b>{mine}</b>
      </span>
      <span aria-hidden="true">–</span>
      <span>
        <b>{theirs}</b> <span className="name">{t('side.rival')}</span>
      </span>
    </div>
  );
}

function Side({
  name,
  side,
  phase,
  winner,
  secondsLeft,
  onPlay,
  overlay,
}: {
  name: Key;
  side: RaceSideView;
  phase: RacePhase;
  winner: boolean;
  secondsLeft?: number | null;
  onPlay?: SweeperBoardProps['onPlay'];
  /** El cartel, sobre tu tablero. El del rival no lo lleva. */
  overlay?: ReactNode;
}) {
  const { t } = useT();
  return (
    <section className={`race-side ${name === 'side.you' ? 'you' : 'rival'}${winner ? ' winner' : ''}`} aria-label={t(name)}>
      <div className="race-name">
        <SideName name={name} side={side} phase={phase} secondsLeft={secondsLeft} />
      </div>
      {name === 'side.you' ? (
        <div className="sweeper-play racing">
          <SweeperBoard view={side.board} onPlay={onPlay} />
          {overlay}
        </div>
      ) : (
        <SweeperBoard view={side.board} onPlay={onPlay} />
      )}
    </section>
  );
}

/** La pantalla partida de la carrera (006 FR-5): tu tablero a la izquierda, el del rival al lado. */
export function SweeperRace() {
  const s = useGame();
  const { t } = useT();
  const race = s.race;
  const now = useCountdownClock(race?.startsAt ?? null);
  const secondsLeft = useSecondsLeft(s.online.opponentDeadline);
  const [peek, setPeek] = useState(false);
  const bar = useRef<HTMLDivElement>(null);
  const split = useRef<HTMLDivElement>(null);
  const phase = race === null ? null : phaseNow(race, now);
  const count = race === null ? null : countdownNumber(race, now);
  // El numero de antes, para saber si toca sonar (AC-606 de 006).
  const counted = useRef<number | null>(null);
  useEffect(() => {
    const cue = countdownCue(counted.current, count, phase);
    counted.current = count;
    if (cue !== null) playCountdown(cue);
  }, [count, phase]);
  const peekable = race !== null && phase !== null && canPeek(race.view, phase);
  // La revancha devuelve al tablero propio: no se empieza mirando el del otro.
  useEffect(() => {
    if (!peekable) setPeek(false);
  }, [peekable]);
  // El cartel va sobre tu tablero: quien miraba el del rival vuelve al suyo (AC-523 de 006).
  const result = s.raceResult;
  useEffect(() => {
    if (result !== null) setPeek(false);
  }, [result]);
  // El resultado y la revancha pueden quedar fuera de la vista: se sube al cartel, y sin el, a la
  // barra (AC-519 de 006).
  const over = phase === 'over';
  useEffect(() => {
    if (!over) return;
    const id = window.setTimeout(
      () => reveal(split.current?.querySelector('.sweeper-result') ?? bar.current),
      RESULT_DELAY_MS,
    );
    return () => window.clearTimeout(id);
  }, [over]);
  if (race === null || phase === null) return null;

  const { view } = race;
  const ready = readyLabel(view, phase);
  const outcome = phase === 'over' ? view.outcome : null;
  const { files, ranks } = view.you.board;

  const setReady = (value: boolean): void => {
    s.readyForRace(value);
    // Lo siguiente es jugar: si el tablero queda cortado por abajo, se baja hasta el (AC-518 de 006).
    if (value) reveal(split.current, 'end');
  };

  return (
    <div className="race">
      <div ref={bar} className={`panel race-bar${outcome === null ? '' : ` ${outcome}`}`}>
        <button className="race-menu" onClick={s.askLeave}>
          <ExitIcon />
          {t('hud.menu')}
        </button>
        <div className="race-middle">
          {view.rival !== null && <Score mine={view.you.wins} theirs={view.rival.wins} />}
          <strong className="race-status" role="status">
            {s.online.connected ? t(raceStatus(view, phase)) : t('hud.reconnecting')}
          </strong>
        </div>
        {ready !== null && (
          <button
            className={`race-ready${view.you.ready ? '' : ' primary'}`}
            onClick={() => setReady(!view.you.ready)}
          >
            {t(ready)}
          </button>
        )}
      </div>

      {s.error && <div className="panel error">{t(s.error)}</div>}

      {/* En un telefono se ve un tablero cada vez: el propio, y el del rival cuando ya no
          distrae (AC-514 de 006). En ancho estan los dos y esto no aparece. */}
      {view.rival !== null && (
        <div className="race-tabs" role="group">
          <button aria-pressed={!peek} onClick={() => setPeek(false)}>
            <SideName name="side.you" side={view.you} phase={phase} />
            <b className="race-wins">{view.you.wins}</b>
          </button>
          <button aria-pressed={peek} disabled={!peekable} onClick={() => setPeek(true)}>
            <SideName name="side.rival" side={view.rival} phase={phase} secondsLeft={secondsLeft} />
            <b className="race-wins">{view.rival.wins}</b>
          </button>
        </div>
      )}

      <div
        ref={split}
        className={`race-split${ranks > files ? ' tall' : ''}${peek && peekable ? ' peeking' : ''}`}
      >
        <Side
          name="side.you"
          side={view.you}
          phase={phase}
          winner={outcome === 'won'}
          onPlay={canSweep(race, now) ? s.sweepRace : undefined}
          overlay={
            result && (
              <RaceResult
                view={view}
                result={result}
                onClose={s.closeRaceResult}
                onRematch={() => setReady(true)}
              />
            )
          }
        />
        {view.rival !== null ? (
          <Side
            name="side.rival"
            side={view.rival}
            phase={phase}
            winner={outcome === 'lost'}
            secondsLeft={secondsLeft}
          />
        ) : (
          <section className="race-side empty">
            {s.online.searching ? (
              <div className="room-code searching">
                <span className="label">{t('lobby.searching')}</span>
                <strong>···</strong>
                <small>{t('lobby.searchingHint')}</small>
              </div>
            ) : (
              <div className="room-code">
                <span className="label">{t('lobby.roomCode')}</span>
                <strong>{s.online.code}</strong>
                <small>{t('lobby.shareHint')}</small>
              </div>
            )}
          </section>
        )}
        {count !== null && (
          <div className="race-count" role="timer" aria-live="assertive">
            <span key={count}>{count}</span>
          </div>
        )}
        <ConfirmLeave />
      </div>
    </div>
  );
}
