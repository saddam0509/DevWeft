// Playground accessibility + surface presentation
// (learning-playgrounds tasks 5.1/5.2, DW-026/DW-021; EDU-03; AC-23/AC-20;
// ADR-026/041; design D5/D7): the one canonical surface view-model both
// surfaces consume — the Web UI Learn area and the TUI mission view. This
// module fetches nothing, calls no model and executes no pack code: it
// derives the keyboard/screen-reader surface from the authored simulation
// (the same source the 2.1 loop steps), so every visual step is focusable
// and labelled with its D5 text equivalent, live-region announcements name
// state in words (never colour alone), and reduced motion collapses the
// transition to instant without losing state. The closed key map makes
// every five-action control keyboard-operable; a keyboard-only run reaches
// the same evidence as a pointer run (AC-23). Seeded-state and runtime-
// fallback labelling ride in the same view so a missing browser runtime
// shows its deterministic text alternative naming the missing runtime
// (5.2, AC-15); per-attempt assistance composes unchanged from the settled
// assistance port (independent = zero provider calls, quota pauses only
// the AI step — AC-20). Mirrors the milestones retention-flow precedent
// (`milestones.ts retentionFlowView`): settled focus order, text
// alternative per stop, motion duration 0 under reduced motion.
import type { PlaygroundAction, PlaygroundSimulation } from './playgrounds.ts';

/** Display labels for the closed five-action loop, in words. */
export const PLAYGROUND_ACTION_LABELS: Record<PlaygroundAction, string> = {
  step: 'Step',
  predict: 'Predict',
  modify: 'Modify',
  reset: 'Reset',
  observe: 'Observe',
};

/**
 * The closed keyboard map for the five actions (task 5.1): one stable key
 * per action, lower-case canonical. Pointer and keyboard runs dispatch
 * through the same `act()` seam, so feedback is identical (AC-23).
 */
export const PLAYGROUND_ACTION_KEYS: readonly { key: string; action: PlaygroundAction }[] = [
  { key: 's', action: 'step' },
  { key: 'p', action: 'predict' },
  { key: 'm', action: 'modify' },
  { key: 'r', action: 'reset' },
  { key: 'o', action: 'observe' },
];

const ACTION_BY_KEY: ReadonlyMap<string, PlaygroundAction> = new Map(
  PLAYGROUND_ACTION_KEYS.map((e) => [e.key, e.action] as const),
);

/** The action a key press invokes, or null when the key is unmapped. */
export function playgroundActionForKey(key: string): PlaygroundAction | null {
  if (typeof key !== 'string' || key.length !== 1) return null;
  return ACTION_BY_KEY.get(key.toLowerCase()) ?? null;
}

/**
 * Honest seeded-state label (task 5.2): names the seed every replay
 * derives from, so a seeded playground is never mistaken for live data.
 */
export function seededStateLabel(seed: number): string {
  return `Seeded state (seed ${seed}) — deterministic, replays identically`;
}

/**
 * Honest fallback label (task 5.2): the missing browser runtime is named
 * and the surface shown is the authored deterministic text alternative.
 */
export function fallbackLabel(runtime: string | null): string {
  if (runtime === null || runtime.trim() === '') {
    return 'Deterministic text alternative (authored simulation; no browser runtime needed)';
  }
  return `Browser runtime "${runtime}" unavailable — showing the deterministic text alternative for the same exercise`;
}

/** One focusable visual step on the playground surface. */
export interface PlaygroundSurfaceStep {
  /** `initial` for the seeded stop, else `step:<authored step id>`. */
  stepId: string;
  /** Short word label (state in words — never colour alone). */
  label: string;
  /** Authored D5 text equivalent, verbatim from the simulation. */
  textEquivalent: string;
  /** True for every stop: the whole surface is keyboard-reachable. */
  keyboardReachable: true;
  /** State in words for this stop (pattern/label, not colour alone). */
  stateLabel: string;
}

/** The canonical playground surface view-model (tasks 5.1/5.2). */
export interface PlaygroundSurfaceView {
  playgroundId: string;
  domainProfile: string;
  seed: number;
  /** Seeded-state labelling, always present (task 5.2). */
  seededLabel: string;
  /** Fallback labelling, or null when no runtime is missing. */
  fallbackLabel: string | null;
  reducedMotion: boolean;
  /** 0 under reduced motion (instant); settled panel duration otherwise. */
  motionDurationMs: number;
  /** Settled focus order: seeded stop, then one stop per authored step. */
  focusOrder: string[];
  steps: PlaygroundSurfaceStep[];
  /** The stop the settled stepIndex lands on (`initial` at stepIndex 0). */
  currentStepId: string;
  /** The current stop's authored text equivalent, verbatim. */
  currentTextEquivalent: string;
  /** Current state in words (never colour alone). */
  stateLabel: string;
  /** Live-region announcement text (never moves focus by itself). */
  announce: string;
  announceStepId: string;
}

/**
 * Clamp a stepIndex into the authored table: 0..steps.length. A stale or
 * out-of-range index (e.g. after a reset) lands on the nearest authored
 * stop rather than inventing one.
 */
function clampStepIndex(stepIndex: number, stepsLength: number): number {
  if (!Number.isSafeInteger(stepIndex) || stepIndex < 0) return 0;
  return Math.min(stepIndex, stepsLength);
}

/** State words for a stop: a label per step, so state is never colour-only. */
function stateWords(index: number, totalSteps: number, stepId: string): string {
  if (index === 0) return 'Seeded initial state';
  if (index >= totalSteps) return `End of authored steps — ${stepId}`;
  return `Authored step ${index} of ${totalSteps} — ${stepId}`;
}

/**
 * Build the playground surface view-model both surfaces consume (tasks
 * 5.1/5.2): every visual step focusable and labelled with its authored
 * text equivalent, a settled keyboard focus order, live-region
 * announcement naming the current stop, state in words, motion collapsed
 * to instant under reduced motion, and the seeded/fallback labelling the
 * presentation tail names. Pure derivation over the authored simulation —
 * takes no session and mutates nothing, so TUI text equivalents and the
 * Web surface read the same authored source.
 */
export function playgroundSurfaceView(
  sim: PlaygroundSimulation,
  options: {
    stepIndex: number;
    reducedMotion: boolean;
    /** Missing browser runtime name, when the fallback is showing. */
    fallbackRuntime?: string | null;
  },
): PlaygroundSurfaceView {
  const reducedMotion = options.reducedMotion === true;
  const index = clampStepIndex(options.stepIndex, sim.steps.length);
  const steps: PlaygroundSurfaceStep[] = [
    {
      stepId: 'initial',
      label: 'Initial (seeded)',
      textEquivalent: sim.initialTextEquivalent,
      keyboardReachable: true,
      stateLabel: stateWords(0, sim.steps.length, 'initial'),
    },
  ];
  sim.steps.forEach((step, i) => {
    steps.push({
      stepId: `step:${step.id}`,
      label: step.id,
      textEquivalent: step.textEquivalent,
      keyboardReachable: true,
      stateLabel: stateWords(i + 1, sim.steps.length, step.id),
    });
  });
  const current = steps[index]!;
  const seededLabel = seededStateLabel(sim.seed);
  const fallback = options.fallbackRuntime !== undefined && options.fallbackRuntime !== null && options.fallbackRuntime.trim() !== ''
    ? fallbackLabel(options.fallbackRuntime)
    : null;
  const announce = fallback !== null
    ? `Playground currently at ${current.stepId}. ${current.textEquivalent} ${fallback}`
    : `Playground currently at ${current.stepId}. ${current.textEquivalent} ${seededLabel}.`;
  return {
    playgroundId: sim.playgroundId,
    domainProfile: sim.domainProfile,
    seed: sim.seed,
    seededLabel,
    fallbackLabel: fallback,
    reducedMotion,
    motionDurationMs: reducedMotion ? 0 : 240,
    focusOrder: steps.map((s) => s.stepId),
    steps,
    currentStepId: current.stepId,
    currentTextEquivalent: current.textEquivalent,
    stateLabel: `${current.stateLabel}. ${current.textEquivalent}`,
    announce,
    announceStepId: current.stepId,
  };
}

/**
 * Move focus along the settled surface order by keyboard (delta ±1,
 * clamped at both ends — focus never wraps or escapes). Unknown current
 * focus resets to the first stop; an empty order has no stop. Selection
 * only: navigating never advances the simulation (viewing advances
 * nothing, task 2.1).
 */
export function nextPlaygroundFocus(order: readonly string[], current: string, delta: number): string | null {
  if (order.length === 0) return null;
  const index = order.indexOf(current);
  if (index < 0) return order[0]!;
  const next = Math.min(order.length - 1, Math.max(0, index + Math.trunc(delta)));
  return order[next]!;
}

/**
 * Non-TTY / TUI plain lines for the playground surface (task 5.1): the
 * same authored text equivalents the Web surface announces, plus the
 * seeded/fallback labelling and the five-action controls with their
 * keyboard equivalents. No ANSI escapes.
 */
export function playgroundPlainLines(
  sim: PlaygroundSimulation,
  options: {
    stepIndex: number;
    reducedMotion: boolean;
    fallbackRuntime?: string | null;
  },
): string[] {
  const view = playgroundSurfaceView(sim, options);
  const out: string[] = [
    `playground ${view.playgroundId} (${view.domainProfile}) — ${view.seededLabel}`,
  ];
  if (view.fallbackLabel !== null) out.push(view.fallbackLabel);
  for (const step of view.steps) {
    const marker = step.stepId === view.currentStepId ? '▸' : '·';
    out.push(`${marker} ${step.stepId}: ${step.textEquivalent}`);
  }
  out.push(`state: ${view.stateLabel}`);
  out.push(
    `actions: ${PLAYGROUND_ACTION_KEYS.map((e) => `${PLAYGROUND_ACTION_LABELS[e.action]} (${e.key})`).join(' · ')}`,
  );
  return out;
}
