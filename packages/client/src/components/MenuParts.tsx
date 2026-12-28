import { useState } from 'react';
import { ROOM_CODE_LENGTH, isValidRoomCode, normalizeRoomCode } from '@cm/engine';
import { useGame } from '../store.js';
import { useT } from '../lang.js';
import type { SavedSeat } from '../online.js';

/** Lo que comparten los menus de los tres juegos: volver a una partida y entrar por codigo. */

/**
 * AC-1004: se ofrece nada mas abrir el menu, arriba de todo y sin elegir nada antes. Estaba
 * enterrado bajo la opcion de crear una sala nueva: para encontrar como volver habia que empezar
 * por irse. Entre dos carreras es la sala lo que se ofrece, y no hay prisa por volver (AC-1009).
 */
export function ResumePanel({ seat }: { seat: SavedSeat }) {
  const { t } = useT();
  const resumeOnline = useGame((s) => s.resumeOnline);
  const what = seat.over ? 'menu.room' : 'menu.resume';
  return (
    <div className="panel resume">
      <span className="label">{t(`${what}.title`)}</span>
      <button className="primary" onClick={() => resumeOnline()}>
        {t(`${what}.button`)}
      </button>
      <small>
        {t('menu.resume.room')} <code>{seat.code}</code>. {t(`${what}.detail`)}
      </small>
    </div>
  );
}

/**
 * El propio control dice lo que pide, sin etiqueta aparte: el sitio donde se escribe el codigo es
 * la explicacion (AC-305). El aria-label existe porque un placeholder NO es una etiqueta —se va al
 * escribir y no se anuncia igual—, y ::placeholder lleva su propio estilo porque el del input esta
 * pensado para que un codigo se lea como un codigo, no para una frase.
 */
export function JoinRow() {
  const { t } = useT();
  const joinOnline = useGame((s) => s.joinOnline);
  const [joinCode, setJoinCode] = useState('');
  return (
    <div className="join-row">
      <input
        placeholder={t('menu.joinPlaceholder')}
        aria-label={t('menu.joinPlaceholder')}
        value={joinCode}
        maxLength={ROOM_CODE_LENGTH}
        // AC-1006: se normaliza al escribir, no al enviar, asi lo que se ve en la
        // caja es exactamente lo que se va a mandar y el boton no miente.
        onChange={(e) => setJoinCode(normalizeRoomCode(e.target.value))}
        onKeyDown={(e) => e.key === 'Enter' && isValidRoomCode(joinCode) && joinOnline(joinCode)}
      />
      <button disabled={!isValidRoomCode(joinCode)} onClick={() => joinOnline(joinCode)}>
        {t('menu.join')}
      </button>
    </div>
  );
}
