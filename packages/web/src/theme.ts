// Theme selection (M9-01, DW-021; ADR-041/019): dark-first ("Weft"
// indigo night) with a light theme. The choice is stored locally and
// applied as `data-theme` on `<html>`; `tokens.css` carries both
// palettes. Resolution is pure so the test runs without a DOM.

export type ThemeName = 'dark' | 'light';

export const themeStorageKey = 'devweft-theme';

/**
 * The first theme to apply: a stored `dark`/`light` choice wins;
 * otherwise a known OS preference (`prefers-color-scheme: light`)
 * seeds light; anything unknown falls back to the dark default.
 */
export function resolveInitialTheme(
  stored: string | null | undefined,
  osPrefersLight: boolean | undefined,
): ThemeName {
  if (stored === 'dark' || stored === 'light') return stored;
  if (osPrefersLight === true) return 'light';
  if (osPrefersLight === false) return 'dark';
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
