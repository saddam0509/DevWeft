// Motion presets (M9-01, DW-021; ADR-041/019): spring-based
// transitions through the `motion` package, capped at 400 ms for
// navigation, and collapsed to instant under the user's
// prefers-reduced-motion setting. The pure helpers here are what the
// test drives; the components pass them to motion's `transition` prop
// (or skip animation entirely when reduced). CSP note: `motion`
// animates transform/opacity via the DOM style attribute — no
// `<style>` element, no inline script, no eval — so the strict CSP in
// `packages/devweft/src/api` is unaffected (verified in the build
// checks of task 7.2).

export interface SpringPreset {
  /** Duration in milliseconds (the `motion` transition wants seconds). */
  durationMs: number;
  stiffness: number;
  damping: number;
}

export const NAVIGATION_MAX_MS = 400;

/** Stagger between list items on entry (ms). */
export const STAGGER_MS = 40;

/**
 * §09 duration budget (R-H20): fast 120 (hover/press), normal 180
 * (tabs/tooltips/chips), panel 240 (drawer/inspector/sheets),
 * reveal 320 (nonessential entry). Mirrors the --dur-* CSS tokens.
 */
export const SPRING_PRESETS: Record<string, SpringPreset> = {
  fast: { durationMs: 120, stiffness: 380, damping: 28 },
  normal: { durationMs: 180, stiffness: 340, damping: 30 },
  panel: { durationMs: 240, stiffness: 260, damping: 30 },
  reveal: { durationMs: 320, stiffness: 240, damping: 32 },
  /** Small chips and toasts (normal budget). */
  pop: { durationMs: 180, stiffness: 380, damping: 28 },
};

export interface MotionTransition {
  duration: number;
  type: 'spring' | 'tween';
  stiffness?: number;
  damping?: number;
}

/**
 * The `motion` transition for a preset. Under reduced motion the
 * duration is zero (instant) regardless of the preset — components
 * render the settled state.
 */
export function transitionFor(preset: SpringPreset, reducedMotion: boolean): MotionTransition {
  if (reducedMotion) return { duration: 0, type: 'tween' };
  return {
    duration: preset.durationMs / 1000,
    type: 'spring',
    stiffness: preset.stiffness,
    damping: preset.damping,
  };
}

/**
 * Animated-counter value at progress `t` (0..1, clamped). Reduced
 * motion always shows the final value; full motion interpolates
 * linearly (the easing is `motion`'s, applied by the caller).
 */
export function counterValue(from: number, to: number, t: number, reducedMotion: boolean): number {
  if (reducedMotion) return to;
  const clamped = Math.min(1, Math.max(0, t));
  return from + (to - from) * clamped;
}

/**
 * Whether the user prefers reduced motion. Guarded for non-DOM
 * environments (tests) — returns false there.
 */
export function prefersReducedMotion(): boolean {
  try {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}
