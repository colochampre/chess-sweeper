/** 004 FR-12: los temas de color, sin navegador. La hoja de estilos se lee como texto. */
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COLOR_THEMES, resolveColorTheme, type ColorTheme } from '../src/colorTheme.js';

const read = (path: string): string => readFileSync(new URL(path, import.meta.url), 'utf8');
const css = read('../src/themes.css').replace(/\/\*[\s\S]*?\*\//g, '');

/**
 * Las variables que ve un elemento que cumple esos selectores. Todos pesan lo mismo, asi que gana
 * el ultimo bloque del archivo, como en el navegador.
 */
function tokensOf(...matching: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [, selectors, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!selectors.split(',').some((s) => matching.includes(s.trim()))) continue;
    for (const [, name, value] of body.matchAll(/(--[\w-]+|color-scheme):\s*([^;]+);/g)) out[name] = value;
  }
  return out;
}
const themeTokens = (theme: ColorTheme) => tokensOf(`[data-theme='${theme}']`);

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe('004 FR-12 la eleccion del tema', () => {
  let storage: Map<string, string>;
  let root: { dataset: { theme?: string } };

  const load = async (saved?: string) => {
    storage = new Map(saved === undefined ? [] : [['cm-theme', saved]]);
    root = { dataset: {} };
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => storage.get(k) ?? null,
      setItem: (k: string, v: string) => void storage.set(k, v),
    });
    vi.stubGlobal('document', { documentElement: root });
    vi.resetModules();
    return (await import('../src/colorTheme.js')).useColorTheme;
  };

  beforeEach(() => vi.resetModules());
  afterEach(() => vi.unstubAllGlobals());

  it('AC-1301: se ofrecen oscuro y claro, cada uno con su nombre y su icono', () => {
    expect(COLOR_THEMES.map((o) => o.value)).toEqual(['dark', 'light']);
    expect(new Set(COLOR_THEMES.map((o) => o.title)).size).toBe(COLOR_THEMES.length);
    expect(new Set(COLOR_THEMES.map((o) => o.icon)).size).toBe(COLOR_THEMES.length);
  });

  it('AC-1302: sin nada guardado, o con un tema que no existe, abre el oscuro', async () => {
    for (const saved of [null, '', 'sepia']) expect(resolveColorTheme(saved)).toBe('dark');
    const useColorTheme = await load();
    expect(useColorTheme.getState().theme).toBe('dark');
    expect(root.dataset.theme).toBe('dark');
  });

  it('AC-1302: elegir un tema lo aplica al documento y se recuerda al volver', async () => {
    const useColorTheme = await load();
    useColorTheme.getState().setTheme('light');
    expect(useColorTheme.getState().theme).toBe('light');
    expect(root.dataset.theme).toBe('light');

    const again = await load(storage.get('cm-theme'));
    expect(again.getState().theme).toBe('light');
    expect(root.dataset.theme).toBe('light');
  });

  it('AC-1302: si el almacenamiento falla, el tema igual se aplica', async () => {
    await load();
    const deny = () => {
      throw new Error('denied');
    };
    vi.stubGlobal('localStorage', { getItem: deny, setItem: deny });
    vi.resetModules();
    const { useColorTheme } = await import('../src/colorTheme.js');
    expect(useColorTheme.getState().theme).toBe('dark');
    useColorTheme.getState().setTheme('light');
    expect(root.dataset.theme).toBe('light');
  });

  it('AC-1303: la pagina aplica lo guardado antes de cargar la aplicacion, con la misma clave', async () => {
    const useColorTheme = await load();
    useColorTheme.getState().setTheme('light');
    const [key] = [...storage.keys()];
    const html = read('../index.html');
    expect(html).toContain(`localStorage.getItem('${key}')`);
    expect(html.indexOf(`'${key}'`)).toBeLessThan(html.indexOf('/src/main.tsx'));
  });
});

describe('004 FR-12 los colores de cada tema', () => {
  it('AC-1304: todos los temas definen exactamente las mismas variables', () => {
    const names = Object.keys(themeTokens('dark')).sort();
    expect(names.length).toBeGreaterThan(20);
    for (const { value } of COLOR_THEMES) {
      expect(Object.keys(themeTokens(value)).sort(), value).toEqual(names);
    }
  });

  it('AC-1304: lo que define un tema no lo pisa el tema por defecto', () => {
    for (const { value } of COLOR_THEMES) {
      expect(tokensOf(':root', `[data-theme='${value}']`), value).toMatchObject(themeTokens(value));
    }
  });

  it('AC-1305: el tablero de ajedrez es el mismo en todos los temas', () => {
    const fixed = tokensOf(':root');
    expect(fixed['--board-light']).toBe('#ebecd0');
    expect(fixed['--board-dark']).toBe('#739552');
    for (const { value } of COLOR_THEMES) {
      expect(Object.keys(themeTokens(value)).filter((name) => name.startsWith('--board')), value).toEqual([]);
    }
  });

  it('AC-1306: los numeros sobre el tablero de ajedrez no cambian con el tema', () => {
    const onBoard = tokensOf('.board');
    for (let n = 1; n <= 8; n++) expect(onBoard[`--num-${n}`], `numero ${n}`).toMatch(/^#/);
    expect(onBoard['--num-1']).not.toBe(themeTokens('dark')['--num-1']);
  });

  it('AC-1309: la mina y la bandera son las mismas en todos los temas: no miran ninguna variable', () => {
    for (const icon of ['mine', 'flag']) {
      expect(read(`../public/assets/icons/${icon}.svg`), icon).not.toContain('var(');
    }
    expect(read('../public/assets/icons/mine.svg')).toContain('#111');
  });

  it('AC-1307: el texto se lee sobre cada superficie de cada tema', () => {
    for (const { value } of COLOR_THEMES) {
      const c = themeTokens(value);
      for (const ink of ['--text', '--muted', '--accent-text', '--warn', '--danger-text']) {
        for (const surface of ['--bg', '--bg-soft']) {
          expect(contrast(c[ink], c[surface]), `${value}: ${ink} sobre ${surface}`).toBeGreaterThanOrEqual(4.5);
        }
      }
      for (const surface of ['--inset', '--control', '--selected']) {
        expect(contrast(c['--text'], c[surface]), `${value}: texto sobre ${surface}`).toBeGreaterThanOrEqual(4.5);
      }
      expect(contrast(c['--on-accent'], c['--accent']), `${value}: boton principal`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('AC-1311: las pildoras junto a un nombre se leen y se ven sobre la pagina y sobre la pestana', () => {
    for (const { value } of COLOR_THEMES) {
      const c = themeTokens(value);
      for (const tone of ['danger', 'warn', 'ok']) {
        const fill = `--pill-${tone}`;
        expect(contrast(c[`--on-pill-${tone}`], c[fill]), `${value}: tinta sobre ${fill}`).toBeGreaterThanOrEqual(4.5);
        for (const under of ['--bg', '--selected']) {
          expect(contrast(c[fill], c[under]), `${value}: ${fill} sobre ${under}`).toBeGreaterThanOrEqual(3);
        }
      }
    }
    const styles = read('../src/styles.css');
    expect(styles).toMatch(/\.presence\.gone \{[^}]*background: var\(--pill-danger\);/);
    expect(styles).toMatch(/\.presence\.away,\s*\.presence\.exploded \{[^}]*background: var\(--pill-warn\);/);
    expect(styles).toMatch(/\.presence\.ready \{[^}]*background: var\(--pill-ok\);/);
  });

  it('AC-1312: el boton de salir se lee y se ve sobre la barra, y al pasar el raton cambia', () => {
    for (const { value } of COLOR_THEMES) {
      const c = themeTokens(value);
      for (const fill of ['--exit', '--exit-hover']) {
        expect(contrast(c['--on-exit'], c[fill]), `${value}: tinta sobre ${fill}`).toBeGreaterThanOrEqual(4.5);
      }
      // La barra es `--bg-soft`, y `--selected` cuando se gana.
      for (const under of ['--bg-soft', '--selected']) {
        expect(contrast(c['--exit-line'], c[under]), `${value}: borde sobre ${under}`).toBeGreaterThanOrEqual(3);
        expect(c['--exit'], `${value}: relleno sobre ${under}`).not.toBe(c[under]);
      }
      expect(c['--exit-hover'], value).not.toBe(c['--exit']);
    }
    const styles = read('../src/styles.css');
    const rest = /\.race-bar \.race-menu \{([^}]*)\}/.exec(styles)?.[1];
    expect(rest).toContain('background: var(--exit);');
    expect(rest).toContain('border-color: var(--exit-line);');
    expect(rest).toContain('color: var(--on-exit);');
    // Con la misma fuerza que `button:hover:not(:disabled)` no le ganaria.
    expect(styles).toMatch(/\.race-bar \.race-menu:hover:not\(:disabled\) \{[^}]*background: var\(--exit-hover\);/);
  });

  it('AC-1310: en los carteles, los botones secundarios se distinguen del fondo y se leen', () => {
    for (const { value } of COLOR_THEMES) {
      const c = themeTokens(value);
      for (const fill of ['--raised', '--raised-hover']) {
        expect(contrast(c[fill], c['--bg-soft']), `${value}: ${fill} sobre el cartel`).toBeGreaterThanOrEqual(1.4);
        expect(contrast(c['--text'], c[fill]), `${value}: texto sobre ${fill}`).toBeGreaterThanOrEqual(4.5);
      }
      expect(c['--raised-hover'], value).not.toBe(c['--raised']);
    }
    // Todos los carteles: final de ajedrez, final de buscaminas, carrera y aviso al salir.
    const rule = /\.game-over \.row > button:not\(\.primary\) \{([^}]*)\}/.exec(read('../src/styles.css'));
    expect(rule?.[1]).toContain('background: var(--raised);');
  });
});
