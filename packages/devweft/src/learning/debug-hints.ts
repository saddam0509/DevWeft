// Debug Lab hint discipline per assistance level
// (learning-debug-and-failure-labs task 2.2, DW-026/DW-021; EDU-05;
// ADR-026/041; design D2/D5): the graduated hint ladder for a seeded-defect
// lab is per-level host data composed over the settled seams — the debug
// lab lifecycle (`debug-lab.ts`, task 2.1), the per-attempt assistance
// policies and their counting-fake-proven `independent` model gate
// (`assistance.ts`), and the mentor's fixed hint ladder (`mentor.ts`).
// Nothing here reimplements any of them.
//
// The discipline, per level (derived from `policyFor`, never restated):
// - `independent`: generative hints and direct help are refused *before*
//   any model seam is touched — literally zero provider calls, proven in
//   tests with the shipped counting fake. Guidance at this level is the
//   scripted deterministic hints below (host data keyed to the lab step),
//   which name only the next evidence step and never the seeded defect's
//   root cause. Deterministic checks (the lab's own regression runner)
//   keep working throughout, as `assistance.ts` already settles.
// - `challenge`: the ladder serves up to `partial-example`, but the
//   walkthrough rung — the rung that could reveal the seeded defect — is
//   withheld until an attempt is recorded on the lab primitive, exactly
//   the 2.1 no-reveal-without-attempt rule (`revealRootCause`). A hint is
//   not an attempt: hint events never open the walkthrough.
// - `full-guidance` / `practice-with-hints` / `professional-collaboration`:
//   the settled mentor ladder applies unchanged (step up one rung at a
//   time; direct help jumps to the walkthrough on request).
//
// Asking for a hint records guidance history through the settled
// assistance seam and never moves the lab: no step transition, no attempt
// row, no progress — viewing/asking advances nothing (ECO-05). Outcomes
// are values, never throws, mirroring the seams composed here.
import { canOfferWalkthrough, INDEPENDENT_ASSISTANCE_LABEL, policyFor } from './assistance.ts';
import type { Assistance } from './assistance.ts';
import { DEBUG_LAB_LABEL } from './debug-lab.ts';
import type { DebugLab, DebugLabStep } from './debug-lab.ts';
import { DEBUG_LAB_STEPS } from './debug-lab.ts';
import type { LearningAssistance, LearningInstances } from './instances.ts';
import { HINT_LEVELS } from './mentor.ts';
import type { HintLevel } from './mentor.ts';

export { HINT_LEVELS };
export type { HintLevel };

/** The lab primitive the 2.1 lifecycle pins (must match `debug-lab.ts`). */
export const DEBUG_LAB_PRIMITIVE_ID = 'debug-lab.exercise' as const;

/** Why a debug-hint ask refused — closed set, stable for callers/tests. */
export type DebugHintRefusalReason =
  | 'invalid-input'
  | 'no-instance'
  | 'unknown-lab'
  | 'unknown-primitive'
  | 'independent-mode'
  | 'root-cause-withheld'
  | 'hint-level-skipped'
  | 'model-unavailable';

/** One served debug hint: generative (mentor) or scripted deterministic. */
export interface DebugHint {
  instanceId: string;
  /** The lab evidence step the hint was served at. */
  step: DebugLabStep;
  /** The effective assistance level the hint was served under. */
  level: LearningAssistance;
  /** `mentor` = settled mentor ladder; `deterministic` = scripted host data. */
  origin: 'mentor' | 'deterministic';
  /** The ladder rung served; `null` for deterministic scripted hints. */
  rung: HintLevel | null;
  text: string;
  label: typeof DEBUG_LAB_LABEL;
}

export type DebugHintOutcome =
  | { status: 'ok'; hint: DebugHint }
  | { status: 'refused'; reason: DebugHintRefusalReason; detail: string };

export interface DebugHintOptions {
  /** Settled instance store port (level/attempt derivation reads). */
  instances: LearningInstances;
  /** The 2.1 debug-lab lifecycle port (step snapshots; `assess` reads only). */
  labs: DebugLab;
  /** Settled assistance port: the per-level gates and the mentor ladder. */
  assistance: Assistance;
}

/** The debug-hint port the learning runtime consumes. Outcomes are values. */
export interface DebugHints {
  /** The next generative hint up the settled ladder at the effective
   *  level; refused before any model call at `independent`, and the
   *  walkthrough rung is withheld at `challenge` until an attempt is
   *  recorded. An explicit `rung` above the next rung refuses
   *  (`hint-level-skipped`, settled mentor rule). */
  requestHint(instanceId: string, options?: { rung?: HintLevel } | undefined): Promise<DebugHintOutcome>;
  /** Direct help: jump to the walkthrough rung, gated exactly as above. */
  requestDirectHelp(instanceId: string): Promise<DebugHintOutcome>;
  /** Scripted deterministic guidance for the current lab step — host
   *  data, zero model calls at every level, and the only guidance at
   *  `independent`. Never names the seeded defect or its root cause. */
  requestDeterministicHint(instanceId: string): DebugHintOutcome;
}

/** Per-level debug hint policy, derived from the settled assistance
 *  policies (`assistance.ts`) rather than restated: whatever `policyFor`
 *  settles for generative assistance, the hint ladder, and the
 *  walkthrough gate is what this lab sees. `maxRungWithoutAttempt` is the
 *  highest generative rung servable before any recorded attempt (`null`
 *  when no generative rung serves at all). */
export interface DebugHintPolicy {
  level: LearningAssistance;
  allowsGenerativeHints: boolean;
  /** True only at `independent`: every ask is deterministic/scripted. */
  deterministicChecksOnly: boolean;
  walkthroughGate: 'none' | 'recorded-attempt' | 'never';
  maxRungWithoutAttempt: HintLevel | null;
}

export function debugHintPolicyFor(level: LearningAssistance): DebugHintPolicy {
  const policy = policyFor(level);
  let maxRungWithoutAttempt: HintLevel | null;
  if (!policy.allowsGenerativeAssistance || !policy.allowsHintLadder) {
    maxRungWithoutAttempt = null;
  } else if (policy.walkthroughGate === 'recorded-attempt') {
    // Every rung below the walkthrough serves before an attempt.
    maxRungWithoutAttempt = HINT_LEVELS[HINT_LEVELS.length - 2] as HintLevel;
  } else {
    maxRungWithoutAttempt = HINT_LEVELS[HINT_LEVELS.length - 1] as HintLevel;
  }
  return {
    level,
    allowsGenerativeHints: policy.allowsGenerativeAssistance && policy.allowsHintLadder,
    deterministicChecksOnly: !policy.allowsGenerativeAssistance,
    walkthroughGate: policy.walkthroughGate,
    maxRungWithoutAttempt,
  };
}

/** Scripted deterministic hints, keyed to the fixed evidence order
 *  (design D2). Host data only: steps, never defect content — no text
 *  here names the seeded defect or its root cause at any level. */
export const DEBUG_DETERMINISTIC_HINTS: Record<DebugLabStep, string> = {
  seeded:
    'Start with the logs in the lab copy: read the lab logs and say what you found in them — examining the logs is the first evidence step.',
  investigating:
    'Reproduce the failure next: run the regression test over the seeded code and keep the failed run as evidence before you fix anything.',
  reproduced:
    'Isolate the root cause next: state the smallest cause your reproduction proves, in the lab copy only.',
  isolated:
    'Apply the smallest fix next, inside the lab copy only, then re-run the same regression test.',
  fixed:
    'Run the regression test again over the fixed code: the lab needs a passed run after the fix, beside the failed run recorded before it.',
  'regression-verified':
    'The lab is verified on recorded evidence (failed before, passed after). Reset restores only this lab snapshot.',
};

const HINT_SET: ReadonlySet<string> = new Set<string>(HINT_LEVELS);

function nonEmpty(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '';
}

function ok(hint: DebugHint): DebugHintOutcome {
  return { status: 'ok', hint };
}

function refused(reason: DebugHintRefusalReason, detail: string): DebugHintOutcome {
  return { status: 'refused', reason, detail };
}

/** Create the debug-hint port over the settled lab/assistance seams. */
export function createDebugHints(deps: DebugHintOptions): DebugHints {
  if (!deps?.instances || !deps?.labs || !deps?.assistance) {
    throw new Error('createDebugHints: instances, labs and assistance are required');
  }
  const { instances, labs, assistance } = deps;

  interface LabContext {
    step: DebugLabStep;
    level: LearningAssistance;
    attemptRecorded: boolean;
  }

  /** Resolve the lab + effective level, or the honest refusal. Reads
   *  only: no attempt, hint event or step row is written here. The
   *  internal union uses its own discriminator (`found`) so it never
   *  collides with the public outcome union's `ok`. */
  function contextOf(
    instanceId: string,
  ): { found: true; context: LabContext } | { found: false; outcome: DebugHintOutcome } {
    if (!nonEmpty(instanceId)) {
      return { found: false, outcome: refused('invalid-input', 'a debug hint needs a non-empty instance id') };
    }
    const snap = instances.getInstance(instanceId);
    if (snap.status !== 'ok') {
      return { found: false, outcome: refused('no-instance', `no learning instance "${instanceId}"`) };
    }
    const lab = labs.snapshot(instanceId);
    if (lab.status !== 'ok') {
      return {
        found: false,
        outcome: refused('unknown-lab', `no debug lab is seeded for instance "${instanceId}" (${lab.reason}: ${lab.detail})`),
      };
    }
    const step: DebugLabStep = (DEBUG_LAB_STEPS as readonly string[]).includes(lab.value.step)
      ? (lab.value.step as DebugLabStep)
      : 'seeded';
    return {
      found: true,
      context: {
        step,
        level: assistance.effectiveLevel(instanceId),
        attemptRecorded: snap.value.attempts.some((a) => a.primitiveId === DEBUG_LAB_PRIMITIVE_ID),
      },
    };
  }

  /** Pre-model gates, in settled order: the `independent` refusal fires
   *  before any model seam is touched (zero provider calls), and the
   *  `challenge` walkthrough withhold fires before the mentor ladder is
   *  consulted — the same gates `assistance.ts` enforces, applied at
   *  this seam so the debug lab's no-reveal rule (2.1) holds by
   *  construction as well as by the settled gate behind it. */
  function generativeGate(
    ctx: LabContext,
    instanceId: string,
    rung: HintLevel | undefined,
  ): DebugHintOutcome | null {
    const policy = debugHintPolicyFor(ctx.level);
    if (!policy.allowsGenerativeHints) {
      return refused(
        'independent-mode',
        `${INDEPENDENT_ASSISTANCE_LABEL}: no generative debug hint runs at this level in-app (zero provider calls); ask for a deterministic hint or run a deterministic check instead`,
      );
    }
    const needsWalkthrough = rung === 'walkthrough';
    if (needsWalkthrough && !canOfferWalkthrough(ctx.level, ctx.attemptRecorded)) {
      return refused(
        'root-cause-withheld',
        `challenge level withholds the walkthrough — and with it any root-cause reveal — until an attempt is recorded on "${DEBUG_LAB_PRIMITIVE_ID}"; examine the logs or reproduce the failure first (the 2.1 attempt-first rule; no sandbox or spend setting changes)`,
      );
    }
    void instanceId;
    return null;
  }

  async function serveGenerative(
    instanceId: string,
    kind: 'hint' | 'direct-help',
    rung?: HintLevel,
  ): Promise<DebugHintOutcome> {
    const resolved = contextOf(instanceId);
    if (!resolved.found) return resolved.outcome;
    const ctx = resolved.context;
    const gated = generativeGate(ctx, instanceId, kind === 'direct-help' ? 'walkthrough' : rung);
    if (gated !== null) return gated;

    const outcome =
      kind === 'direct-help'
        ? await assistance.requestDirectHelp({ instanceId, primitiveId: DEBUG_LAB_PRIMITIVE_ID })
        : await assistance.requestHint({
            instanceId,
            primitiveId: DEBUG_LAB_PRIMITIVE_ID,
            ...(rung !== undefined ? { level: rung } : {}),
          });
    if (outcome.status !== 'ok') {
      // Map the settled refusal vocabulary onto this seam's closed set.
      // `walkthrough-withheld` is the settled gate firing behind the
      // pre-check above (defense in depth); it maps to the same
      // `root-cause-withheld` reason the 2.1 reveal uses.
      const reason: DebugHintRefusalReason =
        outcome.reason === 'independent-mode' ? 'independent-mode'
        : outcome.reason === 'walkthrough-withheld' ? 'root-cause-withheld'
        : outcome.reason === 'hint-level-skipped' ? 'hint-level-skipped'
        : outcome.reason === 'model-unavailable' ? 'model-unavailable'
        : outcome.reason === 'no-instance' ? 'no-instance'
        : outcome.reason === 'unknown-primitive' ? 'unknown-primitive'
        : 'invalid-input';
      return refused(reason, outcome.detail);
    }
    return ok({
      instanceId,
      step: ctx.step,
      level: outcome.level,
      origin: 'mentor',
      rung: outcome.output.level ?? (kind === 'direct-help' ? 'walkthrough' : null),
      text: outcome.output.text,
      label: DEBUG_LAB_LABEL,
    });
  }

  async function requestHint(
    instanceId: string,
    options?: { rung?: HintLevel } | undefined,
  ): Promise<DebugHintOutcome> {
    if (options?.rung !== undefined && !HINT_SET.has(options.rung as string)) {
      return refused('invalid-input', `requestHint: unknown hint rung "${String(options.rung)}"; the ladder is ${HINT_LEVELS.join(' → ')}`);
    }
    return serveGenerative(instanceId, 'hint', options?.rung);
  }

  async function requestDirectHelp(instanceId: string): Promise<DebugHintOutcome> {
    return serveGenerative(instanceId, 'direct-help');
  }

  function requestDeterministicHint(instanceId: string): DebugHintOutcome {
    const resolved = contextOf(instanceId);
    if (!resolved.found) return resolved.outcome;
    const ctx: LabContext = resolved.context;
    return ok({
      instanceId,
      step: ctx.step,
      level: ctx.level,
      origin: 'deterministic',
      rung: null,
      text: DEBUG_DETERMINISTIC_HINTS[ctx.step as DebugLabStep],
      label: DEBUG_LAB_LABEL,
    });
  }

  return { requestHint, requestDirectHelp, requestDeterministicHint };
}
