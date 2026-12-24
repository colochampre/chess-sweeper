/**
 * Un icono de `public/assets/icons` que toma los colores del tema. Con `<img>` el archivo se
 * dibuja aislado y no los ve; con `<use>` hereda las variables de donde se pone. Sin variables
 * (el favicon, un `<img>`) cada archivo trae sus colores de siempre.
 */
export function Icon({ src, label, className }: { src: string; label?: string; className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 45 45"
      role={label === undefined ? undefined : 'img'}
      aria-label={label}
      aria-hidden={label === undefined}
      focusable="false"
    >
      <use href={`${src}#icon`} />
    </svg>
  );
}
