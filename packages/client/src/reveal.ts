/** Desplaza lo justo para que se vea, con animacion salvo que el sistema pida menos movimiento. */
export function reveal(el: Element | null, block: ScrollLogicalPosition = 'nearest'): void {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  el?.scrollIntoView({ block, behavior: still ? 'auto' : 'smooth' });
}
