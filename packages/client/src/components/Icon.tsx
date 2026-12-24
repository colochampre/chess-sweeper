/**
 * Un icono de `public/assets/icons` que toma el color del texto. Con `<img>` el archivo se dibuja
 * aislado y no lo ve; con `<use>` lo hereda de donde se pone.
 */
export function Icon({ src }: { src: string }) {
  return (
    <svg viewBox="0 0 45 45" aria-hidden="true" focusable="false">
      <use href={`${src}#icon`} />
    </svg>
  );
}
