// Playground frame + availability views (learning-playgrounds tasks
// 3.1/3.2 serving remainder, DW-026/DW-021; EDU-03; AC-15; ADR-019/
// 026/041; design D4/D5): the Web mirror of the settled serving model
// in the learning package (`playground-runtime.ts` +
// `playground-serving.ts`). The web client holds no pack loader, so the
// caller supplies the availability outcome; this module derives only
// presentation:
//
// - ready ⇒ the sandboxed iframe view: loaded by `src` from the
//   dedicated loopback route (never `srcdoc`), `sandbox='allow-scripts'`
//   only (never `allow-same-origin` — the frame is opaque-origin), with
//   the honest not-isolation label. `script-src 'self'` on the frame
//   route resolves the frame's own subresources against that same
//   loopback origin, which is what makes same-origin script loading
//   work for an opaque-origin frame.
// - unavailable (pack absent / digest mismatch / frame unsupported /
//   fetch failed) ⇒ the D5 authored deterministic text alternative
//   naming the missing runtime; prediction/modification stay
//   submittable offline, no implicit download (AC-15).
//
// Pure derivation over caller-supplied shapes; fetches nothing.
import type { MissionPlaygroundView } from './learn-mission.ts';

export const PLAYGROUND_FRAME_ROUTE_PREFIX = '/playground-frame/';

export const PLAYGROUND_IFRAME_HONESTY_LABEL =
  'Sandboxed iframe runtime — a convenience execution surface, not isolation. Browser results are self-reported; only a host validator re-running the submitted code at L2 verifies evidence.';

const SEGMENT_RE = /[^A-Za-z0-9_-]+/g;

function sanitizeSegment(raw: string): string {
  const cleaned = raw.replace(SEGMENT_RE, '-').replace(/^-+|-+$/g, '');
  return cleaned === '' ? 'playground' : cleaned;
}

export interface PlaygroundFrameViewModel {
  runtime: string;
  playgroundId: string;
  src: string;
  sandbox: string;
  title: string;
  honestyLabel: string;
}

/**
 * The iframe attributes for one runtime frame (design D4): `src` from
 * the dedicated loopback route, `sandbox='allow-scripts'` — never
 * `allow-same-origin`, never `srcdoc`.
 */
export function playgroundFrameViewModel(runtime: string, playgroundId: string): PlaygroundFrameViewModel {
  const name = sanitizeSegment(runtime);
  const id = sanitizeSegment(playgroundId);
  return {
    runtime: name,
    playgroundId: id,
    src: `${PLAYGROUND_FRAME_ROUTE_PREFIX}${name}/${id}`,
    sandbox: 'allow-scripts',
    title: `Playground runtime frame (${name})`,
    honestyLabel: PLAYGROUND_IFRAME_HONESTY_LABEL,
  };
}

export type PlaygroundRuntimeOutcomeView =
  | { status: 'ready'; runtime: string }
  | {
      status: 'text-alternative';
      reason: 'pack-absent' | 'digest-mismatch' | 'frame-unsupported' | 'fetch-failed' | 'licence-gate-refused' | 'missing-lock-record';
      missingRuntime: string;
      detail: string;
      textAlternative: string | null;
    }
  | { status: 'refused'; reason: string; detail: string; group?: string | undefined };

export type PlaygroundAvailabilityView =
  | PlaygroundFrameViewModel & { kind: 'frame' }
  | {
      kind: 'text-alternative';
      reason: string;
      missingRuntime: string;
      detail: string;
      textAlternative: string | null;
      fallbackLabel: string;
      canSubmitPredictionAndModification: true;
    }
  | { kind: 'refused'; reason: string; detail: string; group?: string | undefined };

/**
 * Map one runtime-availability outcome onto the surface view the Learn
 * area renders: ready ⇒ frame; any availability failure ⇒ the D5 text
 * alternative naming the missing runtime (prediction/modification
 * still submittable, no implicit download); a group refusal ⇒ refused
 * by name. `playgroundId` defaults to the authored playground's id.
 */
export function playgroundAvailabilityFromOutcome(
  outcome: PlaygroundRuntimeOutcomeView,
  playgroundId = 'playground',
): PlaygroundAvailabilityView {
  if (outcome.status === 'ready') {
    return { kind: 'frame', ...playgroundFrameViewModel(outcome.runtime, playgroundId) };
  }
  if (outcome.status === 'refused') {
    return {
      kind: 'refused',
      reason: outcome.reason,
      detail: outcome.detail,
      ...(outcome.group !== undefined ? { group: outcome.group } : {}),
    };
  }
  return {
    kind: 'text-alternative',
    reason: outcome.reason,
    missingRuntime: outcome.missingRuntime,
    detail: outcome.detail,
    textAlternative: outcome.textAlternative,
    fallbackLabel: `Browser runtime "${outcome.missingRuntime}" unavailable — showing the deterministic text alternative for the same exercise`,
    canSubmitPredictionAndModification: true,
  };
}

/** The missing-runtime name a playground surface falls back on, if any. */
export function fallbackRuntimeFor(
  view: PlaygroundAvailabilityView | null | undefined,
): string | null {
  return view !== null && view !== undefined && view.kind === 'text-alternative' ? view.missingRuntime : null;
}

export type { MissionPlaygroundView };
