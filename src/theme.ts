import { useCallback, useEffect, useState } from 'react';

/** "system" follows the device; the rest are fixed palettes (the church themes are light palettes with a dark sidebar). */
export type ThemePreference = 'system' | 'light' | 'dark' | 'matte' | 'summer' | 'spring' | 'crimson';
const KEY = 'cms.theme';

/** Every value that can be applied as data-theme. Keep in step with the inline script in index.html. */
export const FIXED_THEMES = ['light', 'dark', 'matte', 'summer', 'spring', 'crimson'] as const;

function stored(): ThemePreference {
  try {
    const value = localStorage.getItem(KEY);
    return (FIXED_THEMES as readonly string[]).includes(value ?? '') ? (value as ThemePreference) : 'system';
  } catch {
    return 'system'; // storage blocked: the choice just is not remembered
  }
}

function systemIsDark(): boolean {
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

/** Theme preference. "system" removes the attribute so the CSS media query follows the OS live. */
export function useTheme() {
  const [pref, setPref] = useState<ThemePreference>(stored);
  const [osDark, setOsDark] = useState<boolean>(systemIsDark);

  useEffect(() => {
    const query = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => setOsDark(query.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  const choose = useCallback((next: ThemePreference) => {
    setPref(next);
    const root = document.documentElement;
    if (next === 'system') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', next);
    try {
      if (next === 'system') localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, next);
    } catch {
      // not persisted, still applies for this visit
    }
  }, []);

  // The church themes are light palettes, so for the light/dark switch on the sign-in pages they count as light
  const effective: 'light' | 'dark' = pref === 'system' ? (osDark ? 'dark' : 'light') : pref === 'dark' ? 'dark' : 'light';
  return { pref, effective, choose };
}
