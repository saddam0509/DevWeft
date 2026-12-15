// Quality 5.1 matrix definition (website-v2-story task 5.1; brief
// WEB-06/QA-20): pure data + predicates so node --test can assert the
// matrix without a browser. The browser runner (run.mjs) imports the
// same constants from its sibling copy — keep the two in sync; the
// always-on test in ../quality-5-1.test.ts pins this copy.

export interface ViewportDef {
  width: number;
  height: number;
}

export const VIEWPORTS: readonly ViewportDef[] = [
  { width: 320, height: 700 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1280, height: 800 },
  { width: 1440, height: 900 },
];

export type ThemeName = 'dark' | 'light';

export const THEMES: readonly ThemeName[] = ['dark', 'light'];

export type EngineName = 'chromium' | 'firefox' | 'webkit';

/** Chromium is primary; Firefox + WebKit are the task fallback legs. */
export const ENGINES: readonly EngineName[] = ['chromium', 'firefox', 'webkit'];

/** Widths that also run under prefers-reduced-motion (narrow + wide). */
export const REDUCED_MOTION_WIDTHS: readonly number[] = [320, 1440];

/** Widths that also run the keyboard traversal pass. */
export const KEYBOARD_WIDTHS: readonly number[] = [320, 1440];

export interface RouteDef {
  hash: string;
  label: string;
}

/** Representative routes: home covers the story modules; learn covers M9. */
export const ROUTES: readonly RouteDef[] = [
  { hash: '#/', label: 'home' },
  { hash: '#/learn', label: 'learn' },
];

/** Loopback guard: only 127.0.0.1 / localhost http URLs may be tested. */
export function isLoopbackUrl(url: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  return (
    parsed.protocol === 'http:' &&
    (parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost')
  );
}

/** Horizontal overflow beyond a 1px sub-pixel tolerance. */
export function hasHorizontalOverflow(scrollWidth: number, clientWidth: number): boolean {
  return scrollWidth > clientWidth + 1;
}

/** A CSS animation/transition duration that resolves to zero. */
export function isZeroDuration(duration: string): boolean {
  const value = duration.trim();
  if (value === '') return true;
  const match = /^([0-9]*\.?[0-9]+)(ms|s)$/.exec(value);
  if (!match) return false;
  return Number(match[1] ?? '1') === 0;
}
