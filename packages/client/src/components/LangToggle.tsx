import { useLang, useT } from '../lang.js';

/**
 * Banderas en SVG en linea: los emoji de bandera no se dibujan en Windows (salen como dos
 * letras) y un archivo aparte seria una peticion mas por dos formas sencillas. Las dos usan
 * un viewBox cuadrado de 32 para que el recorte circular conserve lo que las identifica.
 */
function FlagAR() {
  // Los ocho rayos mas largos y los ocho cortos de en medio, como el Sol de Mayo.
  const rays = Array.from({ length: 16 }, (_, i) => {
    const angle = (i * Math.PI) / 8;
    const outer = i % 2 === 0 ? 6.4 : 5.2;
    return (
      <line
        key={i}
        x1={16 + Math.cos(angle) * 4.2}
        y1={16 + Math.sin(angle) * 4.2}
        x2={16 + Math.cos(angle) * outer}
        y2={16 + Math.sin(angle) * outer}
      />
    );
  });

  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <rect width="32" height="32" fill="#74ACDF" />
      <rect y="10.67" width="32" height="10.67" fill="#fff" />
      <g stroke="#F6B40E" strokeWidth="0.8" strokeLinecap="round">
        {rays}
      </g>
      <circle cx="16" cy="16" r="3.6" fill="#F6B40E" />
    </svg>
  );
}

const STRIPE = 32 / 13;
const STAR_XS = [6.5, 10.5, 14.5, 18.5];
const STAR_YS = [5.5, 9, 12.5];

function FlagUS() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <rect width="32" height="32" fill="#fff" />
      {Array.from({ length: 7 }, (_, i) => (
        <rect key={i} y={i * 2 * STRIPE} width="32" height={STRIPE} fill="#B22234" />
      ))}
      {/* El canton es algo mas estrecho que el real: asi cabe entero en el circulo. */}
      <rect width="21" height={7 * STRIPE} fill="#3C3B6E" />
      <g fill="#fff">
        {STAR_YS.flatMap((y) => STAR_XS.map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="0.8" />))}
      </g>
    </svg>
  );
}

/**
 * Cambia el idioma. Dibuja la bandera del idioma ACTUAL y el nombre accesible dice a que se
 * cambia: la bandera es lo que ya esta puesto, el texto es lo que hace el boton.
 */
export function LangToggle() {
  const { t, lang } = useT();
  const toggleLang = useLang((s) => s.toggleLang);
  const label = t('lang.switch');

  return (
    <button
      type="button"
      className="lang-toggle"
      onClick={toggleLang}
      aria-label={label}
      title={label}
    >
      {lang === 'es' ? <FlagAR /> : <FlagUS />}
    </button>
  );
}
