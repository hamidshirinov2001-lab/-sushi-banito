'use client';
/* Light/dark theme. The choice is kept in this browser only. Order: the visitor's own choice → the device setting → light.
 * The homepage, the 3D box builder and the admin panel were designed dark and stay dark; everything else follows the theme. */
import { useCallback, useEffect, useLayoutEffect, useSyncExternalStore } from 'react';
import { ALWAYS_DARK, KEY } from './themeScript';

export type Theme = 'light' | 'dark';

export const isThemed = (path: string | null) => !new RegExp(ALWAYS_DARK).test(path || '/');

let chosen: Theme | null = null; // used when the browser refuses to store the choice (private mode)
const listeners = new Set<() => void>();
const systemDark = () => window.matchMedia('(prefers-color-scheme: dark)');

function preferred(): Theme {
  try {
    const s = localStorage.getItem(KEY);
    if (s === 'light' || s === 'dark') return s;
  } catch {}
  return chosen ?? (systemDark().matches ? 'dark' : 'light');
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const mq = systemDark();
  mq.addEventListener?.('change', cb);
  window.addEventListener('storage', cb); // changed in another tab
  return () => {
    listeners.delete(cb);
    mq.removeEventListener?.('change', cb);
    window.removeEventListener('storage', cb);
  };
}

/** The visitor's theme; null in the static HTML, before the browser is asked. */
export const useTheme = () => useSyncExternalStore<Theme | null>(subscribe, preferred, () => null);

export function useToggleTheme() {
  return useCallback(() => {
    chosen = preferred() === 'dark' ? 'light' : 'dark';
    try {
      localStorage.setItem(KEY, chosen);
    } catch {}
    listeners.forEach((l) => l());
  }, []);
}

const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/** Keeps <html data-theme> right after a toggle and when moving between dark-only and themed pages. */
export function useThemeSync(path: string | null) {
  const theme = useTheme();
  useIsoLayoutEffect(() => {
    if (theme) document.documentElement.setAttribute('data-theme', isThemed(path) ? theme : 'dark');
    // the restaurant background (globals.css, "site background") belongs to the customer pages; the admin panel keeps its own look
    document.documentElement.toggleAttribute('data-site', !path?.startsWith('/admin'));
  }, [theme, path]);
}
