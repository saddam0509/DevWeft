// Assistance levels as recorded per-attempt policy
// (learning-primitives-and-progress task 3.1, DW-026/DW-021; ADR-021/022/041;
// design D5; brief §7.2). The five §7.2 levels govern *guidance only*: they
// are recorded per attempt and per instance, distinct from the presentation
// presets (`presets.ts`), and they never change sandbox level, spend policy,
// permissions or eligibility — no such field exists on an assistance policy
// to widen by mistake. `independent` is honest about its scope: it disables
// in-app generative assistance (zero provider calls, proven with a counting
// fake in the tests) while deterministic checks, scripted content and
// non-model aids continue; it claims nothing about external AI use.
//
// All generative asks route through the settled mentor port (`mentor.ts`,
// whose output is labelled and proposal-only) *after* the level gate refuses
// what the level forbids — a refused ask never reaches the model. Deterministic
// checks route through the host-only execution seam (`primitives-exec.ts`):
// only registered checks run, params are host-supplied, and the outcome is
// recorded through the instance store as an attempt at the effective level.
// The level switch itself mutates only the instance's recovery checkpoint:
// progress, evidence, attempt and hint rows are untouched by construction,
// and the creation pin is preserved.
import { resolveValidatorRef } from './primitives-exec.ts';
import type { CheckResult, CheckRunContext, RegisteredCheckParams } from './checks.ts';
import type {
  LearningInstanceOutcome,
  LearningInstanceSnapshot,
  LearningInstances,
  LearningAssistance,
} from './instances.ts';
import { LEARNING_ASSISTANCE_MODES } from './instances.ts';
import type { HintLevel, Mentor, MentorOutput, RewriteSuggestion } from './mentor.ts';

export { LEARNING_ASSISTANCE_MODES };
export type { LearningAssistance };

/** The five brief-§7.2 levels, closed set (from the instance store port). */
export const ASSISTANCE_LEVELS = LEARNING_ASSISTANCE_MODES;

/** Honest label for in-app `independent` restrictions (AC-29): in-app only,
 *  never a claim that external AI use is prevented or detected. */
export const INDEPENDENT_ASSISTANCE_LABEL = 'independent (in-app restrictions only)' as const;

/** How a level treats walkthrough-on-request (design D5). */
export type WalkthroughGate = 'none' | 'recorded-attempt' | 'never';

/** The guidance policy of one assistance level. Deliberately free of any
 *  sandbox/spend/permission/eligibility field: assistance is not a security
 *  role (ADR-021/022). */
export interface AssistancePolicy {
  level: LearningAssistance;
  label: string;
  /** Generative assistance (mentor inference) may run at this level. */
  allowsGenerativeAssistance: boolean;
  /** The graduated hint ladder may run (walkthrough aside). */
  allowsHintLadder: boolean;
  /** Walkthrough/direct-help availability relative to a recorded attempt. */
  walkthroughGate: WalkthroughGate;
  /** Convenience for the `none` gate only; use `canOfferWalkthrough` for the
   *  attempt-dependent `recorded-attempt` gate (challenge). */
  allowsWalkthroughOnRequest: boolean;
  /** The mentor may propose implementation tasks at milestones (proposal
   *  only; still eligible-only and behind existing approvals/fences). */
  mayProposeMilestoneTasks: boolean;
  /** Present only at `independent`, with the honest in-app-only note. */
  restrictionNote?: string;
}

const POLICIES: Record<LearningAssistance, AssistancePolicy> = {
  'full-guidance': {
    level: 'full-guidance',
    label: 'full guidance',
    allowsGenerativeAssistance: true,
    allowsHintLadder: true,
    walkthroughGate: 'none',
    allowsWalkthroughOnRequest: true,
    mayProposeMilestoneTasks: false,
  },
  'practice-with-hints': {
    level: 'practice-with-hints',
    label: 'practice with hints',
    allowsGenerativeAssistance: true,
    allowsHintLadder: true,
    walkthroughGate: 'none',
    allowsWalkthroughOnRequest: true,
    mayProposeMilestoneTasks: false,
  },
  challenge: {
    level: 'challenge',
    label: 'challenge',
    allowsGenerativeAssistance: true,
    allowsHintLadder: true,
    walkthroughGate: 'recorded-attempt',
    allowsWalkthroughOnRequest: false,
    mayProposeMilestoneTasks: false,
  },
  independent: {
    level: 'independent',
    label: INDEPENDENT_ASSISTANCE_LABEL,
    allowsGenerativeAssistance: false,
    allowsHintLadder: false,
    walkthroughGate: 'never',
    allowsWalkthroughOnRequest: false,
    mayProposeMilestoneTasks: false,
    restrictionNote:
      'independent mode disables generative assistance inside DevWeft only; it does not prevent or detect external AI use',
  },
  'professional-collaboration': {
    level: 'professional-collaboration',
    label: 'professional collaboration',
    allowsGenerativeAssistance: true,
    allowsHintLadder: true,
    walkthroughGate: 'none',
    allowsWalkthroughOnRequest: true,
    mayProposeMilestoneTasks: true,
  },
};

/** The settled guidance policy for one level. */
export function policyFor(level: LearningAssistance): AssistancePolicy {
  return POLICIES[level];
}

/** Whether a walkthrough may be offered: `full-guidance` /
 *  `practice-with-hints` / `professional-collaboration` on request;
 *  `challenge` only once an attempt is recorded on the primitive;
 *  `independent` never. */
export function canOfferWalkthrough(level: LearningAssistance, attemptRecorded: boolean): boolean {
  const gate = POLICIES[level].walkthroughGate;
  if (gate === 'none') return true;
  if (gate === 'recorded-attempt') return attemptRecorded;
  return false;
}

/** Why an assistance-gated guidance ask refused — closed set. */
export type AssistanceGuidanceRefusalReason =
  | 'independent-mode'
  | 'walkthrough-withheld'
  | 'hint-level-skipped'
  | 'rewrite-already-offered'
  | 'model-unavailable'
  | 'no-instance'
  | 'unknown-primitive'
  | 'invalid-input';

export type AssistanceGuidanceOutcome =
  | { status: 'ok'; output: MentorOutput; level: LearningAssistance }
  | {
      status: 'refused';
      reason: AssistanceGuidanceRefusalReason;
      detail: string;
      /** The effective level the refusal was decided under. */
      level: LearningAssistance | null;
    };

/** Why a validator-ref run refused — closed set. */
export type AssistanceValidatorRefusalReason =
  | 'no-instance'
  | 'unknown-primitive'
  | 'invalid-input'
  | 'unregistered-validator'
  | 'invalid-ref'
  | 'arbitrary-code';

export type AssistanceValidatorOutcome =
  | {
      status: 'ok';
      /** The level recorded on the attempt this run produced. */
      level: LearningAssistance;
      /** True when the deterministic check passed (evidence recorded). */
      verified: boolean;
      check: CheckResult;
      derived: LearningInstanceSnapshot['derived'];
    }
  | { status: 'refused'; reason: AssistanceValidatorRefusalReason; detail: string };

/** One attempt-history row: the recorded level plus the hint depth consumed
 *  before it (the assessment view displays these verbatim, design D5). */
export interface AssistanceAttemptRecord {
  attemptId: number;
  primitiveId: string;
  assistanceMode: LearningAssistance;
  outcome: string;
  evidenceRefs: string[];
  detail: string | null;
  createdAt: number;
  hintLevels: string[];
}

export interface AssistanceSwitchResult {
  instanceId: string;
  previousLevel: LearningAssistance;
  level: LearningAssistance;
  /** Evidence-derived progress at the moment of the switch (unchanged by it). */
  progress: LearningInstanceSnapshot['derived']['progress'];
}

export interface AssistanceRequestHintInput {
  instanceId: string;
  primitiveId: string;
  level?: HintLevel;
}

export interface AssistanceRequestPrimitiveInput {
  instanceId: string;
  primitiveId: string;
}

export interface AssistanceRequestRewriteInput {
  instanceId: string;
  primitiveId: string;
  text: string;
}

export interface AssistanceSubmitAttemptInput {
  instanceId: string;
  primitiveId: string;
  outcome: 'attempted' | 'passed' | 'failed';
  evidenceRefs?: readonly string[];
  detail?: string | null;
}

export interface AssistanceRunValidatorInput {
  instanceId: string;
  primitiveId: string;
  ref: string;
  /** Host-supplied check params, never pack data (same rule as the seam). */
  params?: RegisteredCheckParams;
}

/** Checkpoint writer for level switches: hosts inject the store's
 *  `setLearningInstanceCheckpoint` (the patch merges into the recovery
 *  checkpoint JSON; the pin columns are never touched). */
export type AssistanceCheckpointWriter = (instanceId: string, patch: Record<string, unknown>) => void;

export interface AssistanceDeps {
  instances: LearningInstances;
  /** The settled mentor port; absent means no generative guidance is
   *  configured (`model-unavailable` at allowing levels). */
  mentor?: Mentor;
  /** Level-switch persistence. Absent means `switchLevel` refuses honestly. */
  checkpoint?: AssistanceCheckpointWriter;
  /** Deterministic-check deps the host injects; a run may override per call. */
  checkContext?: CheckRunContext;
}

/** The assistance port callers consume. Outcomes are values mirroring the
 *  instance port; the only throw is `effectiveLevel` on a missing instance
 *  (a programming error in the caller, like the presets' `get` contract). */
export interface Assistance {
  /** The level in force for an instance: the checkpoint switch if present,
   *  else the creation pin. Throws when the instance does not exist. */
  effectiveLevel(instanceId: string): LearningAssistance;
  /** Switch the instance's assistance level. Mutates only the recovery
   *  checkpoint (progress/evidence/attempt rows and the pin untouched) and
   *  resets this instance's mentor ladder positions, so guidance state
   *  accumulated under the old level never leaks into the new one. */
  switchLevel(instanceId: string, level: LearningAssistance): LearningInstanceOutcome<AssistanceSwitchResult>;
  /** Record an attempt at the instance's effective level. */
  submitAttempt(input: AssistanceSubmitAttemptInput): LearningInstanceOutcome<{
    attempt: LearningInstanceSnapshot['attempts'][number];
    derived: LearningInstanceSnapshot['derived'];
  }>;
  /** Per-attempt recorded history (level + hint depth consumed before each). */
  attemptHistory(instanceId: string): LearningInstanceOutcome<AssistanceAttemptRecord[]>;
  /** A mentor hint at the effective level; refused before any model call
   *  when the level forbids it (independent) or the rung is the withheld
   *  walkthrough (challenge without a recorded attempt). */
  requestHint(input: AssistanceRequestHintInput): Promise<AssistanceGuidanceOutcome>;
  /** Direct help (walkthrough on request) at the effective level. */
  requestDirectHelp(input: AssistanceRequestPrimitiveInput): Promise<AssistanceGuidanceOutcome>;
  /** The mentor's single rewrite suggestion, gated the same way. */
  requestRewrite(input: AssistanceRequestRewriteInput): Promise<AssistanceGuidanceOutcome>;
  /** Run a host validator-ref through the execution seam (deterministic
   *  checks run at every level, zero provider calls) and record the outcome
   *  as an attempt at the effective level. */
  runValidatorRef(
    input: AssistanceRunValidatorInput & { checkContext?: CheckRunContext },
  ): Promise<AssistanceValidatorOutcome>;
}

const ASSISTANCE_SET: ReadonlySet<string> = new Set<string>(ASSISTANCE_LEVELS);
const CHECKPOINT_LEVEL_KEY = 'assistanceLevel';

function isAssistanceLevel(value: unknown): value is LearningAssistance {
  return typeof value === 'string' && ASSISTANCE_SET.has(value);
}

function nonEmpty(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '';
}

function errText(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

/** Instance-scoped mentor key: the ladder position belongs to this instance
 *  and primitive, never to a bare chapter shared across instances. */
function mentorKey(instanceId: string, primitiveId: string): string {
  return `${instanceId}::${primitiveId}`;
}

/** Refuse a generative ask before the model is touched: `independent`
 *  refuses every kind. The `challenge` attempt gate is applied by the
 *  caller (`gated`), which knows whether an attempt is recorded. */
function generativeRefusal(level: LearningAssistance): string | null {
  if (!POLICIES[level].allowsGenerativeAssistance) {
    return `${INDEPENDENT_ASSISTANCE_LABEL}: this instance is independent, so no mentor inference, explanation or persona generation runs in-app; deterministic checks and scripted content still work`;
  }
  return null;
}

/** Create the assistance port over the landed instance store and mentor seam. */
export function createAssistance(deps: AssistanceDeps): Assistance {
  const { instances, mentor } = deps;

  function snapshot(instanceId: string): LearningInstanceSnapshot | null {
    const outcome = instances.getInstance(instanceId);
    return outcome.status === 'ok' ? outcome.value : null;
  }

  function effectiveLevelOf(snap: LearningInstanceSnapshot): LearningAssistance {
    const switched = snap.instance.recoveryCheckpoint[CHECKPOINT_LEVEL_KEY];
    return isAssistanceLevel(switched) ? switched : snap.instance.assistanceMode;
  }

  function effectiveLevel(instanceId: string): LearningAssistance {
    const snap = snapshot(instanceId);
    if (!snap) throw new Error(`no learning instance "${instanceId}"`);
    return effectiveLevelOf(snap);
  }

  function knownPrimitive(snap: LearningInstanceSnapshot, primitiveId: string): boolean {
    return snap.primitives.some((p) => p.primitiveId === primitiveId);
  }

  function attemptRecordedOn(snap: LearningInstanceSnapshot, primitiveId: string): boolean {
    return snap.attempts.some((a) => a.primitiveId === primitiveId);
  }

  function guidanceRefused(
    reason: AssistanceGuidanceRefusalReason,
    detail: string,
    level: LearningAssistance | null,
  ): AssistanceGuidanceOutcome {
    return { status: 'refused', reason, detail, level };
  }

  /** Gate a generative ask by the effective level *before* the model seam,
   *  then delegate to the settled mentor port. */
  async function gated(
    input: AssistanceRequestPrimitiveInput,
    kind: 'hint' | 'direct-help' | 'rewrite',
    rung?: HintLevel,
    text?: string,
  ): Promise<AssistanceGuidanceOutcome> {
    if (!input || !nonEmpty(input.instanceId) || !nonEmpty(input.primitiveId)) {
      return guidanceRefused('invalid-input', 'guidance needs an instance id and a primitive id', null);
    }
    const snap = snapshot(input.instanceId);
    if (!snap) {
      return guidanceRefused('no-instance', `no learning instance "${input.instanceId}"`, null);
    }
    const level = effectiveLevelOf(snap);
    if (!knownPrimitive(snap, input.primitiveId)) {
      return guidanceRefused(
        'unknown-primitive',
        `primitive "${input.primitiveId}" is not pinned in instance "${input.instanceId}"`,
        level,
      );
    }
    const withholdWalkthrough =
      level === 'challenge' &&
      !attemptRecordedOn(snap, input.primitiveId) &&
      (kind === 'direct-help' || (kind === 'hint' && rung === 'walkthrough'));
    if (withholdWalkthrough) {
      return guidanceRefused(
        'walkthrough-withheld',
        `challenge level withholds walkthrough jumps until an attempt is recorded on "${input.primitiveId}"; submit an attempt first`,
        level,
      );
    }
    const refused = generativeRefusal(level);
    if (refused !== null) {
      return guidanceRefused('independent-mode', refused, level);
    }
    if (!mentor) {
      return guidanceRefused(
        'model-unavailable',
        'no mentor is configured for this host (scripted fallback applies)',
        level,
      );
    }
    const key = mentorKey(input.instanceId, input.primitiveId);
    if (kind === 'rewrite') {
      const outcome = await mentor.suggestRewrite(key, text ?? '');
      if (outcome.status === 'refused') return guidanceRefused(outcome.reason, outcome.detail, level);
      const suggestion: RewriteSuggestion | null = outcome.suggestion;
      const output: MentorOutput = suggestion !== null
        ? {
            label: 'ai-suggestion',
            kind: 'rewrite',
            chapterId: key,
            text: suggestion.suggested,
            proposalOnly: true,
          }
        : {
            label: 'ai-suggestion',
            kind: 'rewrite',
            chapterId: key,
            text: '',
            proposalOnly: true,
          };
      return { status: 'ok', output, level };
    }
    const outcome = kind === 'direct-help'
      ? await mentor.directHelp(key)
      : await mentor.hint(key, rung !== undefined ? { level: rung } : undefined);
    if (outcome.status === 'refused') return guidanceRefused(outcome.reason, outcome.detail, level);
    // Record the consumed hint depth on the instance (never advances
    // progress — ECO-05): the per-attempt history attributes it to the next
    // attempt on this primitive. Advisory: a failed bookkeeping write must
    // not mask guidance already served.
    instances.recordHintEvent({
      instanceId: input.instanceId,
      primitiveId: input.primitiveId,
      hintLevel: outcome.output.level ?? 'hint',
      kind: kind === 'direct-help' ? 'direct-help' : 'mentor-hint',
    });
    return { status: 'ok', output: outcome.output, level };
  }

  function switchLevel(instanceId: string, level: LearningAssistance): LearningInstanceOutcome<AssistanceSwitchResult> {
    if (!nonEmpty(instanceId)) {
      return { status: 'refused', reason: 'invalid-input', detail: 'switchLevel needs an instance id' };
    }
    if (!isAssistanceLevel(level)) {
      return { status: 'refused', reason: 'invalid-input', detail: `switchLevel: unknown assistance level "${String(level)}"` };
    }
    const before = snapshot(instanceId);
    if (!before) {
      return { status: 'refused', reason: 'no-instance', detail: `no learning instance "${instanceId}"` };
    }
    if (before.instance.lifecycleOverlay === 'archived') {
      return {
        status: 'refused',
        reason: 'invalid-transition',
        detail: `instance "${instanceId}" is archived and read-only`,
      };
    }
    if (!deps.checkpoint) {
      return {
        status: 'refused',
        reason: 'invalid-input',
        detail: 'switchLevel needs a checkpoint writer (inject the store checkpoint seam)',
      };
    }
    const previousLevel = effectiveLevelOf(before);
    try {
      deps.checkpoint(instanceId, { [CHECKPOINT_LEVEL_KEY]: level });
    } catch (err) {
      return { status: 'refused', reason: 'invalid-input', detail: `switchLevel failed: ${errText(err)}` };
    }
    // A level switch restarts this instance's mentor ladders: guidance state
    // accumulated under the old level must not leak into the new one.
    if (mentor) {
      for (const p of before.primitives) {
        mentor.resetChapter(mentorKey(instanceId, p.primitiveId));
      }
    }
    return {
      status: 'ok',
      value: { instanceId, previousLevel, level, progress: before.derived.progress },
    };
  }

  function submitAttempt(input: AssistanceSubmitAttemptInput): LearningInstanceOutcome<{
    attempt: LearningInstanceSnapshot['attempts'][number];
    derived: LearningInstanceSnapshot['derived'];
  }> {
    if (!input || !nonEmpty(input.instanceId) || !nonEmpty(input.primitiveId)) {
      return { status: 'refused', reason: 'invalid-input', detail: 'submitAttempt needs an instance id and a primitive id' };
    }
    if (input.outcome !== 'attempted' && input.outcome !== 'passed' && input.outcome !== 'failed') {
      return { status: 'refused', reason: 'invalid-input', detail: `submitAttempt: unknown outcome "${String(input.outcome)}"` };
    }
    const snap = snapshot(input.instanceId);
    if (!snap) return { status: 'refused', reason: 'no-instance', detail: `no learning instance "${input.instanceId}"` };
    return instances.recordAttempt({
      instanceId: input.instanceId,
      primitiveId: input.primitiveId,
      assistanceMode: effectiveLevelOf(snap),
      outcome: input.outcome,
      evidenceRefs: input.evidenceRefs ?? [],
      detail: input.detail ?? null,
    });
  }

  function attemptHistory(instanceId: string): LearningInstanceOutcome<AssistanceAttemptRecord[]> {
    if (!nonEmpty(instanceId)) {
      return { status: 'refused', reason: 'invalid-input', detail: 'attemptHistory needs an instance id' };
    }
    const snap = snapshot(instanceId);
    if (!snap) return { status: 'refused', reason: 'no-instance', detail: `no learning instance "${instanceId}"` };
    // Cumulative hint depth at each attempt: every hint level consumed on
    // the primitive up to that attempt. Same-millisecond hint+attempt
    // pairs are common (one flow, one tick), and cross-table ids are not
    // comparable, so same-timestamp hints pair with attempts by ordinal:
    // the k-th hint at time T belongs to the k-th attempt at T (a lone
    // attempt at T takes all of T's hints). Documented approximation for
    // the equal-tick case; distinct timestamps attribute exactly.
    const value = snap.attempts.map((a) => {
      const hints = snap.hintEvents.filter((e) => e.primitiveId === a.primitiveId);
      const before = hints.filter((e) => e.createdAt < a.createdAt).map((e) => e.hintLevel);
      const atSameTick = hints.filter((e) => e.createdAt === a.createdAt).map((e) => e.hintLevel);
      const attemptsAtTick = snap.attempts.filter(
        (x) => x.primitiveId === a.primitiveId && x.createdAt === a.createdAt,
      );
      const ordinal = attemptsAtTick.findIndex((x) => x.id === a.id);
      const paired = attemptsAtTick.length <= 1 ? atSameTick : atSameTick.slice(0, Math.max(ordinal, 0) + 1);
      const slice = [...before, ...paired];
      return {
        attemptId: a.id,
        primitiveId: a.primitiveId,
        assistanceMode: a.assistanceMode,
        outcome: a.outcome,
        evidenceRefs: [...a.evidenceRefs],
        detail: a.detail,
        createdAt: a.createdAt,
        hintLevels: slice,
      };
    });
    return { status: 'ok', value };
  }

  async function runValidatorRef(
    input: AssistanceRunValidatorInput & { checkContext?: CheckRunContext },
  ): Promise<AssistanceValidatorOutcome> {
    if (!input || !nonEmpty(input.instanceId) || !nonEmpty(input.primitiveId) || !nonEmpty(input.ref)) {
      return { status: 'refused', reason: 'invalid-input', detail: 'runValidatorRef needs an instance id, a primitive id and a validator ref' };
    }
    const snap = snapshot(input.instanceId);
    if (!snap) return { status: 'refused', reason: 'no-instance', detail: `no learning instance "${input.instanceId}"` };
    if (!knownPrimitive(snap, input.primitiveId)) {
      return {
        status: 'refused',
        reason: 'unknown-primitive',
        detail: `primitive "${input.primitiveId}" is not pinned in instance "${input.instanceId}"`,
      };
    }
    const level = effectiveLevelOf(snap);
    const checkContext = input.checkContext ?? deps.checkContext;
    if (!checkContext) {
      return { status: 'refused', reason: 'invalid-input', detail: 'runValidatorRef needs a check context (host-injected)' };
    }
    // Deterministic checks run at *every* level — including independent,
    // where they make zero provider calls. The seam refuses anything that
    // is not a registered check or host validator, fail-closed.
    const resolved = await resolveValidatorRef({ ref: input.ref }, {
      checkContext,
      params: input.params,
    });
    if (!resolved.ok) {
      const reason: AssistanceValidatorRefusalReason =
        resolved.reason === 'unregistered-validator' ? 'unregistered-validator'
        : resolved.reason === 'arbitrary-code' ? 'arbitrary-code'
        : 'invalid-ref';
      return { status: 'refused', reason, detail: resolved.detail };
    }
    const check = resolved.result;
    const outcome = check.passed ? 'passed' : 'failed';
    const recorded = instances.recordAttempt({
      instanceId: input.instanceId,
      primitiveId: input.primitiveId,
      assistanceMode: level,
      outcome,
      evidenceRefs: check.passed ? [`validator:${resolved.ref}`] : [],
      detail: check.passed ? null : check.detail,
    });
    if (recorded.status === 'refused') {
      return { status: 'refused', reason: 'invalid-input', detail: recorded.detail };
    }
    if (check.passed) {
      const verified = instances.recordPrimitiveVerification({
        instanceId: input.instanceId,
        primitiveId: input.primitiveId,
        evidenceRefs: [`validator:${resolved.ref}`],
        verified: true,
      });
      if (verified.status === 'refused') {
        return { status: 'refused', reason: 'invalid-input', detail: verified.detail };
      }
      return { status: 'ok', level, verified: true, check, derived: verified.value.derived };
    }
    return { status: 'ok', level, verified: false, check, derived: recorded.value.derived };
  }

  return {
    effectiveLevel,
    switchLevel,
    submitAttempt,
    attemptHistory,
    requestHint: (input) => gated(input, 'hint', input?.level),
    requestDirectHelp: (input) => gated(input, 'direct-help'),
    requestRewrite: (input) => {
      if (!nonEmpty(input?.text)) {
        return Promise.resolve(guidanceRefused('invalid-input', 'requestRewrite needs instruction text', null));
      }
      return gated(input, 'rewrite', undefined, input.text);
    },
    runValidatorRef,
  };
}
