import type { SweeperSize } from '@cm/engine';

/** Las medidas de un nivel, filas por columnas. El CSS las da vuelta con el tablero (AC-404). */
export function BoardSize({ size }: { size: Pick<SweeperSize, 'files' | 'ranks'> }) {
  return (
    <small className={`board-size${size.files > size.ranks ? ' wide' : ''}`}>
      <span>{size.ranks}</span>x<span>{size.files}</span>
    </small>
  );
}
