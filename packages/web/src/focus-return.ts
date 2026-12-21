// Focus-return helpers (R-N07; WD-17/WD-18, WCAG 2.4.3): shared by the
// inline confirms in main.tsx and the shell's view-switch handling.
// Pure DOM-shape functions so node --test can drive them with fakes —
// no React, no imports beyond erasable types.

export type FocusableEl = {
  isConnected?: boolean;
  focus?: () => void;
  getAttribute?: (name: string) => string | null;
  setAttribute?: (name: string, value: string) => void;
  querySelector?: (sel: string) => FocusableEl | null;
};

type FocusDoc<T extends FocusableEl = FocusableEl> = { activeElement?: T | null };

/** Capture the invoking control before a dialog/confirm replaces it. */
export function captureReturnFocus<T extends FocusableEl = FocusableEl>(doc: FocusDoc<T>): T | null {
  const el = doc.activeElement;
  return el ?? null;
}

type FocusTextEl = FocusableEl & { textContent?: string | null };
type FocusRoot = {
  querySelectorAll?: (sel: string) => Iterable<FocusTextEl>;
};

/**
 * Restore focus to the captured control; fall back when it unmounted.
 * Inline confirms REPLACE the opener with a fresh node on cancel, so a
 * disconnected target is re-found by its label text under `root`
 * (WD-17) before the generic fallback (usually <main>) takes focus.
 */
export function restoreReturnFocus(
  target: FocusableEl | null,
  fallback: FocusableEl | null,
  root?: FocusRoot,
): void {
  if (target && target.isConnected !== false) {
    target.focus?.();
    return;
  }
  const label = (target as FocusTextEl | null)?.textContent?.trim();
  if (label && root?.querySelectorAll) {
    for (const el of root.querySelectorAll('button, a[href], [role="button"]')) {
      if (el.isConnected !== false && el.textContent?.trim() === label) {
        el.focus?.();
        return;
      }
    }
  }
  if (fallback && fallback.isConnected !== false) fallback.focus?.();
}

/**
 * Restore after the cancelling render commits: React batches the state
 * change, so a synchronous restore targets the pre-render (soon
 * replaced) node and loses focus again. Runs on the next frame when
 * available (tests without rAF run synchronously).
 */
export function deferredRestoreReturnFocus(
  target: FocusableEl | null,
  fallback: FocusableEl | null,
  root?: FocusRoot,
): void {
  const run = (): void => restoreReturnFocus(target, fallback, root);
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(run);
  else run();
}

/**
 * After a view switch, focus the new view's first heading inside `main`
 * (giving it tabIndex=-1 when it has none), else main itself. Never
 * leaves focus on <body> while main exists.
 */
export function focusViewHeading(main: FocusableEl & { querySelector: (sel: string) => FocusableEl | null }): void {
  const heading = main.querySelector('h1, h2, h3');
  if (heading) {
    if (heading.getAttribute?.('tabindex') == null) heading.setAttribute?.('tabindex', '-1');
    heading.focus?.();
    return;
  }
  main.focus?.();
}
