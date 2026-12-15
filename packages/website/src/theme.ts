// Theme selection (website-v2-story task 1.2; DW-021; ADR-041/019):
// dark-first with a light option, mirroring @devweft/web theme.ts so
// the marketing site and the product share one resolution rule and
// one storage key. Pure resolution so node --test can assert it
// without a DOM.

export type ThemeName = 'dark' | 'light';

export const themeStorageKey = 'devweft-theme';

/**
 * The first theme to apply: a stored `dark`/`light` choice wins;
 * otherwise dark. The owner's brand guide is dark-first, so an OS
 * light preference no longer picks the theme; the toggle still
 * switches and remembers.
 */
export function resolveInitialTheme(
  stored: string | null | undefined,
  _osPrefersLight: boolean | undefined,
): ThemeName {
  if (stored === 'dark' || stored === 'light') return stored;
  return 'dark';
}

/** The other theme, for the toggle. */
export function nextTheme(current: ThemeName): ThemeName {
  return current === 'dark' ? 'light' : 'dark';
}

function osPrefersLight(): boolean | undefined {
  try {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    return window.matchMedia('(prefers-color-scheme: light)').matches;
  } catch {
    return undefined;
  }
}

function readStored(): string | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage.getItem(themeStorageKey);
  } catch {
    return null;
  }
}

/** Apply a theme to the document element (the CSS switch). */
export function applyTheme(theme: ThemeName): void {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = theme;
  }
}

/** Read the stored choice, seed from the OS scheme, apply, and return it. */
export function initialTheme(): ThemeName {
  const theme = resolveInitialTheme(readStored(), osPrefersLight());
  applyTheme(theme);
  return theme;
}

/** Apply and persist a theme choice made in the UI. */
export function storeTheme(theme: ThemeName): void {
  applyTheme(theme);
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(themeStorageKey, theme);
  } catch {
    // Storage unavailable (private mode): the in-page choice still applies.
  }
}

import { useCallback, useState } from 'react';

/** React hook mirroring @devweft/web useTheme: initial + toggle. */
export function useTheme(): { theme: ThemeName; toggle: () => void } {
  const [theme, setTheme] = useState<ThemeName>(() => initialTheme());
  const toggle = useCallback(() => {
    setTheme((prev) => {
      const next = nextTheme(prev);
      storeTheme(next);
      return next;
    });
  }, []);
  return { theme, toggle };
}
