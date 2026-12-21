// Motion utilities (website-v2-story task 1.3; DW-021/DW-024;
// ADR-035; DESIGN §09): token durations incl. the 900ms `story`
// reveal, reduced-motion resolution to 0, and an in-view pause gate
// so off-screen modules and hidden tabs stay idle. The pure helpers
// are DOM-free for node --test; the hook wraps them with
// IntersectionObserver + visibilitychange.
import { useEffect, useRef, useState } from 'react';

/** §09 durations in ms, plus loop/blink and the v2 `story` reveal. */
export const MOTION_DURATIONS = {
  fast: 120,
  normal: 180,
  panel: 240,
  reveal: 320,
  hero: 650,
  story: 900,
  loop: 1600,
  blink: 1100,
} as const;

export type MotionDurationName = keyof typeof MOTION_DURATIONS;

export interface MotionGateInput {
  reducedMotion: boolean;
  inView: boolean;
  documentHidden: boolean;
}

/** A module may animate only on-screen, visible tab, motion allowed. */
export function shouldAnimate(input: MotionGateInput): boolean {
  return !input.reducedMotion && input.inView && !input.documentHidden;
}

/**
 * Durations for a gate state: reduced motion OR paused (off-screen /
 * hidden tab) resolves every token to 0, so callers never gate
 * content on animation reaching an end state.
 */
export function durationsFor(
  reducedMotion: boolean,
  inView: boolean,
  documentHidden = false,
): Record<MotionDurationName, number> {
  const animated = shouldAnimate({ reducedMotion, inView, documentHidden });
  const out = {} as Record<MotionDurationName, number>;
  for (const name of Object.keys(MOTION_DURATIONS) as MotionDurationName[]) {
    out[name] = animated ? MOTION_DURATIONS[name] : 0;
  }
  return out;
}

function prefersReducedMotion(): boolean {
  try {
    return (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  } catch {
    return false;
  }
}

function isDocumentHidden(): boolean {
  return typeof document !== 'undefined' && document.hidden;
}

/**
 * Observe an element and keep `data-motion-gate` in sync: "playing"
 * only while visible + tab shown + motion allowed, "paused" while
 * off-screen or the tab is hidden, "reduced" under
 * prefers-reduced-motion (CSS forces the static end state there).
 */
export function useMotionGate<T extends HTMLElement = HTMLElement>(): {
  ref: React.RefObject<T | null>;
} {
  const ref = useRef<T | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const sync = (inView: boolean): void => {
      if (prefersReducedMotion()) {
        el.dataset.motionGate = 'reduced';
      } else if (!inView || isDocumentHidden()) {
        el.dataset.motionGate = 'paused';
      } else {
        el.dataset.motionGate = 'playing';
      }
    };

    const motionQuery =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;

    let inView = true;
    sync(inView);

    const observer =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              for (const entry of entries) {
                inView = entry.isIntersecting;
                sync(inView);
              }
            },
            // Threshold 0: the observed element is the whole page wrapper
            // (Home is ~15,000px tall). A 0.1 ratio can never be reached in
            // a normal window, so the gate stayed "paused" and the CSS
            // pause rule forced `transform: none !important` on every
            // chart bar, checkpoint and graph edge.
            { threshold: 0 },
          )
        : null;
    observer?.observe(el);

    const onVisibilityChange = (): void => sync(inView);
    const onMotionChange = (): void => sync(inView);
    document.addEventListener('visibilitychange', onVisibilityChange);
    motionQuery?.addEventListener('change', onMotionChange);

    return () => {
      observer?.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      motionQuery?.removeEventListener('change', onMotionChange);
    };
  }, []);

  return { ref };
}

/** React state mirror of the gate for components that branch in JS. */
export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => prefersReducedMotion());

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (): void => setReduced(query.matches);
    setReduced(query.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

/** Track whether an element is currently in view (IntersectionObserver). */
export function useInView<T extends HTMLElement = HTMLElement>(threshold = 0.1): {
  ref: React.RefObject<T | null>;
  inView: boolean;
} {
  const ref = useRef<T | null>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) setInView(entry.isIntersecting);
      },
      { threshold },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [threshold]);

  return { ref, inView };
}
