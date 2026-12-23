/** PRNG con semilla (mulberry32): partidas y campos de minas reproducibles. */
export interface Rng {
  next(): number;
  int(maxExclusive: number): number;
}

export function createRng(seed: number): Rng {
  let a = seed >>> 0;
  const next = (): number => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { next, int: (max) => Math.floor(next() * max) };
}

/**
 * Azar criptografico, para las minas que se juegan online. Una semilla de 32 bits se puede
 * probar entera contra los numeros que ya se ven, y `Math.random` se puede predecir: aqui no
 * hay semilla que buscar ni que filtrar. A cambio, la partida no se puede repetir.
 */
export function secureRng(): Rng {
  const next = (): number => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
  return { next, int: (max) => Math.floor(next() * max) };
}

export function randomSeed(): number {
  return (Math.random() * 0xffffffff) >>> 0;
}
