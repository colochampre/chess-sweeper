import { useEffect } from 'react';
import { useT } from '../lang.js';
import { COLOR_THEMES, useColorTheme } from '../colorTheme.js';
import { Icon } from './Icon.js';
import { Picker } from './Picker.js';

const OPTIONS = COLOR_THEMES.map((o) => ({ ...o, icon: <Icon src={o.icon} /> }));

/** Elige el tema de color (AC-1301 de 004). */
export function ThemeSwitch() {
  const { t } = useT();
  const theme = useColorTheme((s) => s.theme);
  const setTheme = useColorTheme((s) => s.setTheme);

  // La barra del navegador en un telefono sigue al fondo de la pagina.
  useEffect(() => {
    const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg);
  }, [theme]);

  return (
    <Picker
      className="theme-switch"
      options={OPTIONS}
      value={theme}
      onPick={setTheme}
      label={t('theme.pick', { theme: t(`theme.${theme}`) })}
    />
  );
}
