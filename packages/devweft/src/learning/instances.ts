// Learning instance store (R-Q04c task 2.3, DW-026; ADR-017; design D3/D4).
// An instance pins pack id/version/digest/lock/locale/goals/assistance/
// project/branch/rubric/checkpoint and wraps the chapter/primitive states;
// its lifecycle is *derived* from per-primitive evidence rows only —
// attempts and hint events are recorded history and never advance progress
// (ECO-05). Learner rows live in the Store (migration 22), never inside
// removable pack directories; reset deletes only that instance's rows.
// Outcomes are values, never throws, mirroring progress.ts.
//
// Scale pin (R-Q08a1 task 2.1, EDU-02; learning-scales design D2): the
// pack's declared scale and its advisory estimate ride the pin beside the
// pack version (stored in the migration-22 checkpoint JSON column — no new
// migration). `derive()` reads neither into state or progress: progress is
// still evidence-only, so estimated/elapsed time can never advance or
// penalise it (AC-42). The derived view merely surfaces the pinned values,
// the estimate labelled `advisory: true`, for display.
import type {
  LearningAssistanceMode,
  LearningScaleMode,
  Store,
  StoredLearningAttempt,
  StoredLearningHintEvent,
  StoredLearningInstance,
  StoredLearningInstancePrimitive,
  StoredLearningPrimitiveEvidence,
} from '../store/index.ts';
import { LEARNING_SCALES, isLearningScale, type LearningScale } from './primitives.ts';

/** Instance lifecycle states (design D3 / brief §7.1) — the closed set. */
export const INSTANCE_LIFECYCLE_STATES = [
  'not-started',
  'active',
  'awaiting-evidence',
  'checkpoint-complete',
  'complete',
  'paused',
  'blocked',
  'failed-attempt',
  'needs-reassessment',
  'archived',
] as const;

export type InstanceLifecycleState = (typeof INSTANCE_LIFECYCLE_STATES)[number];

/** Assistance levels (design D5 / brief §7.2) — the closed set. */
export const LEARNING_ASSISTANCE_MODES = [
  'full-guidance',
  'practice-with-hints',
  'challenge',
  'independent',
  'professional-collaboration',
] as const;

export type LearningAssistance = (typeof LEARNING_ASSISTANCE_MODES)[number];

const ASSISTANCE_SET: ReadonlySet<string> = new Set(LEARNING_ASSISTANCE_MODES);

/** The three scales an instance may pin (closed set, design D2). */
export const LEARNING_INSTANCE_SCALES = LEARNING_SCALES;

export type { LearningScale };

/** Why an instance operation refused — closed set, stable for callers. */
export type InstanceRefusalReason =
  | 'invalid-input'
  | 'no-instance'
  | 'version-conflict'
  | 'unknown-primitive'
  | 'invalid-transition';

/** Outcome of an instance operation: a value, or a refusal with its reason. */
export type LearningInstanceOutcome<T> =
  | { status: 'ok'; value: T }
  | { status: 'refused'; reason: InstanceRefusalReason; detail: string };

/** One required (or optional) primitive of the pin, in pack order. */
export interface InstancePrimitivePin {
  id: string;
  kind: string;
  required?: boolean;
  checkpoint?: boolean;
}

/** The pin written at instance creation (design D3). */
export interface CreateInstancePin {
  instanceId: string;
  packId: string;
  packVersion: string;
  packDigest: string;
  lockRef: string;
  locale: string;
  goals: readonly string[];
  assistanceMode: LearningAssistance;
  projectRef: string;
  branchRef?: string | null;
  rubricVersion: string;
  /**
   * Declared pack scale (design D2), carried from the validated pack and
   * pinned with its version. Absent/`null` = legacy unscaled pack. An
   * unknown scale refuses fail-closed. Never a progress/check input.
   */
  scale?: LearningScale | null;
  /**
   * Advisory estimate in minutes carried from the pack. Display metadata
   * only — stored and shown, excluded from every derivation. Only
   * meaningful beside a declared scale; a lone estimate refuses.
   */
  estimateMinutes?: number | null;
  requiredPrimitives: readonly InstancePrimitivePin[];
  checkpointPrimitiveIds?: readonly string[];
}

/** Evidence-derived progress over the pinned required primitives. */
export interface InstanceDerivedProgress {
  verifiedRequired: number;
  totalRequired: number;
  /** 0–100, computed only from verified required evidence (ECO-05). */
  percent: number;
}

/**
 * The pinned advisory estimate as displayed (design D2): minutes plus the
 * `advisory: true` label. `null` when the pack declared no estimate. This
 * shape carries no path into progress — `derive()` never reads it.
 */
export interface InstanceAdvisoryEstimate {
  minutes: number;
  advisory: true;
}

/** The derived lifecycle view of one instance (design D3). */
export interface InstanceDerived {
  state: InstanceLifecycleState;
  detail: string | null;
  nextEligiblePrimitiveId: string | null;
  checkpointPrimitiveIds: string[];
  /** Primitives whose completed checkpoint evidence was undermined. */
  needsReassessmentPrimitiveIds: string[];
  progress: InstanceDerivedProgress;
  /**
   * The scale pinned at creation (design D2), or `null` for a legacy
   * unscaled instance. Surfaced for composition/guidance display only;
   * derivation above never branches on it.
   */
  scale: LearningScale | null;
  /**
   * The pinned advisory estimate for display, labelled advisory, or
   * `null`. Never an input to `state`/`progress` above (EDU-02/AC-42).
   */
  estimate: InstanceAdvisoryEstimate | null;
}

/** A full instance snapshot: pin, derived lifecycle, recorded history. */
export interface LearningInstanceSnapshot {
  instance: StoredLearningInstance;
  derived: InstanceDerived;
  primitives: StoredLearningInstancePrimitive[];
  evidence: StoredLearningPrimitiveEvidence[];
  attempts: StoredLearningAttempt[];
  hintEvents: StoredLearningHintEvent[];
}

export interface RecordAttemptInput {
  instanceId: string;
  primitiveId: string;
  assistanceMode?: LearningAssistance;
  outcome: 'attempted' | 'passed' | 'failed';
  evidenceRefs?: readonly string[];
  detail?: string | null;
}

export interface RecordHintEventInput {
  instanceId: string;
  primitiveId: string;
  hintLevel: string;
  kind: string;
}

export interface RecordVerificationInput {
  instanceId: string;
  primitiveId: string;
  verified: boolean;
  awaitingEvidence?: boolean;
  evidenceRefs?: readonly string[];
  detail?: string | null;
}

/** The instance port the learning runtime and API consume. */
export interface LearningInstances {
  createInstance(pin: CreateInstancePin): LearningInstanceOutcome<LearningInstanceSnapshot>;
  getInstance(instanceId: string): LearningInstanceOutcome<LearningInstanceSnapshot>;
  recordAttempt(input: RecordAttemptInput): LearningInstanceOutcome<{
    attempt: StoredLearningAttempt;
    derived: InstanceDerived;
  }>;
  recordHintEvent(input: RecordHintEventInput): LearningInstanceOutcome<StoredLearningHintEvent>;
  recordPrimitiveVerification(
    input: RecordVerificationInput,
  ): LearningInstanceOutcome<LearningInstanceSnapshot>;
  closeInstance(instanceId: string): LearningInstanceOutcome<LearningInstanceSnapshot>;
  setLifecycleOverlay(
    instanceId: string,
    overlay: 'paused' | 'blocked' | 'archived' | 'active',
  ): LearningInstanceOutcome<LearningInstanceSnapshot>;
  resetInstance(instanceId: string): LearningInstanceOutcome<boolean>;
}

const DETAIL_MAX = 2000;

function ok<T>(value: T): LearningInstanceOutcome<T> {
  return { status: 'ok', value };
}

function refused<T>(reason: InstanceRefusalReason, detail: string): LearningInstanceOutcome<T> {
  return { status: 'refused', reason, detail };
}

function errText(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function truncate(text: string): string {
  return text.length > DETAIL_MAX ? `…${text.slice(-DETAIL_MAX)}` : text;
}

function isAssistanceMode(v: unknown): v is LearningAssistance {
  return typeof v === 'string' && ASSISTANCE_SET.has(v);
}

/** Advisory-estimate shape at the pin: a positive safe-integer minute count. */
function isAdvisoryEstimateMinutes(v: unknown): v is number {
  return typeof v === 'number' && Number.isSafeInteger(v) && v >= 1;
}

function nonEmpty(v: unknown): v is string {
  return typeof v === 'string' && v.trim() !== '';
}

/** Derive the lifecycle from evidence rows + recorded attempts + pin overlays. */
function derive(
  instance: StoredLearningInstance,
  primitives: readonly StoredLearningInstancePrimitive[],
  evidence: readonly StoredLearningPrimitiveEvidence[],
  attempts: readonly StoredLearningAttempt[],
): InstanceDerived {
  const ordered = [...primitives].sort((a, b) => a.position - b.position || (a.primitiveId < b.primitiveId ? -1 : 1));
  const required = ordered.filter((p) => p.isRequired);
  const byId = new Map(evidence.map((e) => [e.primitiveId, e] as const));
  const verifiedRequired = required.filter((p) => byId.get(p.primitiveId)?.verified === true).length;
  const percent = required.length === 0 ? 0 : Math.round((verifiedRequired / required.length) * 100);
  const progress: InstanceDerivedProgress = { verifiedRequired, totalRequired: required.length, percent };

  const checkpointIds = ordered.filter((p) => p.isCheckpoint).map((p) => p.primitiveId);
  // A checkpoint whose evidence row exists but is no longer verified was
  // undermined: it propagates needs-reassessment upward (design D3).
  const undermined = checkpointIds.filter((id) => {
    const row = byId.get(id);
    return row !== undefined && !row.verified && (row.detail !== null || row.evidenceRefs.length === 0);
  });
  const checkpointComplete = checkpointIds.length > 0 && checkpointIds.every((id) => byId.get(id)?.verified === true);
  const allVerified = required.length > 0 && required.every((p) => byId.get(p.primitiveId)?.verified === true);
  const next = ordered.find((p) => p.isRequired && byId.get(p.primitiveId)?.verified !== true);
  const nextEligiblePrimitiveId = next ? next.primitiveId : null;

  const overlay = instance.lifecycleOverlay;
  let state: InstanceLifecycleState;
  let detail: string | null = null;
  if (overlay === 'archived') {
    state = 'archived';
  } else if (overlay === 'paused') {
    state = 'paused';
  } else if (overlay === 'blocked') {
    state = 'blocked';
  } else if (instance.closedComplete && allVerified) {
    state = 'complete';
  } else if (undermined.length > 0) {
    state = 'needs-reassessment';
    detail = truncate(`needs reassessment: ${undermined.join(', ')}`);
  } else {
    const latest = attempts.length > 0 ? attempts[attempts.length - 1] : undefined;
    if (latest && latest.outcome === 'failed') {
      state = 'failed-attempt';
      detail = latest.detail;
    } else if (next && byId.get(next.primitiveId)?.awaitingEvidence === true) {
      state = 'awaiting-evidence';
      detail = byId.get(next.primitiveId)?.detail ?? null;
    } else if (checkpointComplete) {
      state = 'checkpoint-complete';
    } else if (verifiedRequired > 0 || attempts.length > 0) {
      state = 'active';
    } else {
      state = 'not-started';
    }
  }
  // Scale/estimate are pinned display metadata (design D2): surfaced here
  // for composition/guidance and labelled advisory, but deliberately read
  // only *after* the derivation above, which never consults them — so no
  // estimate, however large or small, can move state or progress (AC-42).
  const pinnedScale = instance.scale;
  const scale: LearningScale | null = isLearningScale(pinnedScale) ? pinnedScale : null;
  const estimate: InstanceAdvisoryEstimate | null =
    scale !== null && isAdvisoryEstimateMinutes(instance.estimateMinutes)
      ? { minutes: instance.estimateMinutes, advisory: true }
      : null;
  return {
    state,
    detail,
    nextEligiblePrimitiveId,
    checkpointPrimitiveIds: checkpointIds,
    needsReassessmentPrimitiveIds: undermined,
    progress,
    scale,
    estimate,
  };
}

function samePin(a: StoredLearningInstance, pin: CreateInstancePin): boolean {
  return (
    a.packId === pin.packId &&
    a.packVersion === pin.packVersion &&
    a.packDigest === pin.packDigest &&
    a.lockRef === pin.lockRef &&
    a.locale === pin.locale &&
    a.assistanceMode === pin.assistanceMode &&
    a.projectRef === pin.projectRef &&
    (a.branchRef ?? null) === (pin.branchRef ?? null) &&
    a.rubricVersion === pin.rubricVersion &&
    // The scale pin is part of the identity: re-scaling content is a new
    // pack version/instance, never a mutated pin (design D2).
    (a.scale ?? null) === (pin.scale ?? null) &&
    (a.estimateMinutes ?? null) === (pin.estimateMinutes ?? null)
  );
}

/** Create the instance port over one durable store (ADR-017). */
export function createLearningInstances(store: Store): LearningInstances {
  function snapshotOf(instanceId: string): LearningInstanceSnapshot | null {
    const instance = store.getLearningInstance(instanceId);
    if (!instance) return null;
    const primitives = store.listLearningInstancePrimitives(instanceId);
    const evidence = store.listLearningPrimitiveEvidence(instanceId);
    const attempts = store.listLearningAttempts(instanceId);
    const hintEvents = store.listLearningHintEvents(instanceId);
    return {
      instance,
      derived: derive(instance, primitives, evidence, attempts),
      primitives,
      evidence,
      attempts,
      hintEvents,
    };
  }

  function createInstance(pin: CreateInstancePin): LearningInstanceOutcome<LearningInstanceSnapshot> {
    if (!pin || typeof pin !== 'object') return refused('invalid-input', 'createInstance needs a pin');
    for (const field of ['instanceId', 'packId', 'packVersion', 'packDigest', 'lockRef', 'locale', 'projectRef', 'rubricVersion'] as const) {
      if (!nonEmpty(pin[field])) return refused('invalid-input', `createInstance needs a non-empty ${field}`);
    }
    if (!isAssistanceMode(pin.assistanceMode)) {
      return refused('invalid-input', `createInstance: unknown assistance mode "${String(pin.assistanceMode)}"`);
    }
    // Scale pin (design D2): closed set, refused fail-closed; the advisory
    // estimate must be a positive minute count beside a declared scale.
    const pinnedScale = pin.scale ?? null;
    if (pinnedScale !== null && !isLearningScale(pinnedScale)) {
      return refused('invalid-input', `createInstance: unknown scale "${String(pinnedScale)}" (closed set: ${LEARNING_SCALES.join(', ')})`);
    }
    const pinnedEstimate = pin.estimateMinutes ?? null;
    if (pinnedEstimate !== null && !isAdvisoryEstimateMinutes(pinnedEstimate)) {
      return refused('invalid-input', 'createInstance: estimateMinutes must be a positive integer (advisory display metadata only; it never moves progress)');
    }
    if (pinnedEstimate !== null && pinnedScale === null) {
      return refused('invalid-input', 'createInstance: estimateMinutes declares an advisory estimate but the pin declares no scale');
    }
    if (!Array.isArray(pin.goals) || pin.goals.some((g) => typeof g !== 'string')) {
      return refused('invalid-input', 'createInstance needs goals as strings');
    }
    if (!Array.isArray(pin.requiredPrimitives) || pin.requiredPrimitives.length === 0) {
      return refused('invalid-input', 'createInstance needs at least one required primitive');
    }
    const seen = new Set<string>();
    for (const p of pin.requiredPrimitives) {
      if (!p || !nonEmpty(p.id) || !nonEmpty(p.kind)) {
        return refused('invalid-input', 'createInstance primitives need an id and a kind');
      }
      if (seen.has(p.id)) return refused('invalid-input', `createInstance: duplicate primitive "${p.id}"`);
      seen.add(p.id);
    }
    const checkpointSet = new Set(pin.checkpointPrimitiveIds ?? []);
    for (const id of checkpointSet) {
      if (!seen.has(id)) return refused('invalid-input', `createInstance: checkpoint primitive "${id}" is not in the pin`);
    }
    try {
      store.insertLearningInstance({
        instanceId: pin.instanceId,
        packId: pin.packId,
        packVersion: pin.packVersion,
        packDigest: pin.packDigest,
        lockRef: pin.lockRef,
        locale: pin.locale,
        goals: [...pin.goals],
        assistanceMode: pin.assistanceMode as LearningAssistanceMode,
        projectRef: pin.projectRef,
        branchRef: pin.branchRef ?? null,
        rubricVersion: pin.rubricVersion,
        scale: pinnedScale as LearningScaleMode | null,
        estimateMinutes: pinnedEstimate,
        primitives: pin.requiredPrimitives.map((p, i) => ({
          id: p.id,
          kind: p.kind,
          position: i,
          isCheckpoint: p.checkpoint === true || checkpointSet.has(p.id),
          isRequired: p.required !== false,
        })),
      });
    } catch (err) {
      const existing = store.getLearningInstance(pin.instanceId);
      if (existing && samePin(existing, pin)) {
        const snapshot = snapshotOf(pin.instanceId);
        if (snapshot) return ok(snapshot);
      }
      if (existing) {
        return refused(
          'version-conflict',
          `instance "${pin.instanceId}" is already pinned to ${existing.packId}@${existing.packVersion} (${existing.packDigest}); refusing a different pin`,
        );
      }
      return refused('invalid-input', `createInstance failed: ${errText(err)}`);
    }
    const snapshot = snapshotOf(pin.instanceId);
    if (!snapshot) return refused('invalid-input', `createInstance failed: instance "${pin.instanceId}" was not recorded`);
    return ok(snapshot);
  }

  function getInstance(instanceId: string): LearningInstanceOutcome<LearningInstanceSnapshot> {
    if (!nonEmpty(instanceId)) return refused('invalid-input', 'getInstance needs an instance id');
    const snapshot = snapshotOf(instanceId);
    if (!snapshot) return refused('no-instance', `no learning instance "${instanceId}"`);
    return ok(snapshot);
  }

  function knownPrimitive(instanceId: string, primitiveId: string): boolean {
    return store.listLearningInstancePrimitives(instanceId).some((p) => p.primitiveId === primitiveId);
  }

  function recordAttempt(input: RecordAttemptInput): LearningInstanceOutcome<{
    attempt: StoredLearningAttempt;
    derived: InstanceDerived;
  }> {
    if (!input || !nonEmpty(input.instanceId) || !nonEmpty(input.primitiveId)) {
      return refused('invalid-input', 'recordAttempt needs an instance id and a primitive id');
    }
    const mode: LearningAssistance = input.assistanceMode ?? 'practice-with-hints';
    if (!isAssistanceMode(mode)) return refused('invalid-input', `recordAttempt: unknown assistance mode "${String(mode)}"`);
    if (input.outcome !== 'attempted' && input.outcome !== 'passed' && input.outcome !== 'failed') {
      return refused('invalid-input', `recordAttempt: unknown outcome "${String(input.outcome)}"`);
    }
    const instance = store.getLearningInstance(input.instanceId);
    if (!instance) return refused('no-instance', `no learning instance "${input.instanceId}"`);
    if (instance.lifecycleOverlay === 'archived') {
      return refused('invalid-transition', `instance "${input.instanceId}" is archived and read-only`);
    }
    if (!knownPrimitive(input.instanceId, input.primitiveId)) {
      return refused('unknown-primitive', `primitive "${input.primitiveId}" is not pinned in instance "${input.instanceId}"`);
    }
    try {
      const attempt = store.recordLearningAttempt({
        instanceId: input.instanceId,
        primitiveId: input.primitiveId,
        assistanceMode: mode,
        outcome: input.outcome,
        evidenceRefs: input.evidenceRefs ?? [],
        detail: input.detail != null ? truncate(input.detail) : null,
      });
      const snapshot = snapshotOf(input.instanceId);
      if (!snapshot) return refused('no-instance', `no learning instance "${input.instanceId}"`);
      return ok({ attempt, derived: snapshot.derived });
    } catch (err) {
      return refused('invalid-input', errText(err));
    }
  }

  function recordHintEvent(input: RecordHintEventInput): LearningInstanceOutcome<StoredLearningHintEvent> {
    if (!input || !nonEmpty(input.instanceId) || !nonEmpty(input.primitiveId) || !nonEmpty(input.hintLevel) || !nonEmpty(input.kind)) {
      return refused('invalid-input', 'recordHintEvent needs instance, primitive, hint level and kind');
    }
    const instance = store.getLearningInstance(input.instanceId);
    if (!instance) return refused('no-instance', `no learning instance "${input.instanceId}"`);
    if (instance.lifecycleOverlay === 'archived') {
      return refused('invalid-transition', `instance "${input.instanceId}" is archived and read-only`);
    }
    if (!knownPrimitive(input.instanceId, input.primitiveId)) {
      return refused('unknown-primitive', `primitive "${input.primitiveId}" is not pinned in instance "${input.instanceId}"`);
    }
    try {
      return ok(store.recordLearningHintEvent({ ...input, hintLevel: truncate(input.hintLevel), kind: truncate(input.kind) }));
    } catch (err) {
      return refused('invalid-input', errText(err));
    }
  }

  function recordPrimitiveVerification(
    input: RecordVerificationInput,
  ): LearningInstanceOutcome<LearningInstanceSnapshot> {
    if (!input || !nonEmpty(input.instanceId) || !nonEmpty(input.primitiveId)) {
      return refused('invalid-input', 'recordPrimitiveVerification needs an instance id and a primitive id');
    }
    if (typeof input.verified !== 'boolean') {
      return refused('invalid-input', 'recordPrimitiveVerification needs a verified boolean');
    }
    const instance = store.getLearningInstance(input.instanceId);
    if (!instance) return refused('no-instance', `no learning instance "${input.instanceId}"`);
    if (instance.lifecycleOverlay === 'archived') {
      return refused('invalid-transition', `instance "${input.instanceId}" is archived and read-only`);
    }
    if (!knownPrimitive(input.instanceId, input.primitiveId)) {
      return refused('unknown-primitive', `primitive "${input.primitiveId}" is not pinned in instance "${input.instanceId}"`);
    }
    if (input.verified && (input.evidenceRefs ?? []).length === 0) {
      return refused('invalid-input', `primitive "${input.primitiveId}" cannot verify without evidence refs`);
    }
    try {
      store.upsertLearningPrimitiveEvidence({
        instanceId: input.instanceId,
        primitiveId: input.primitiveId,
        verified: input.verified,
        awaitingEvidence: input.verified ? false : input.awaitingEvidence === true,
        evidenceRefs: input.evidenceRefs ?? [],
        detail: input.detail != null ? truncate(input.detail) : null,
      });
      // Keep the recovery checkpoint honest: it names the next eligible
      // primitive after this evidence lands.
      const snapshot = snapshotOf(input.instanceId);
      if (!snapshot) return refused('no-instance', `no learning instance "${input.instanceId}"`);
      try {
        store.setLearningInstanceCheckpoint(input.instanceId, {
          nextPrimitiveId: snapshot.derived.nextEligiblePrimitiveId,
          derivedState: snapshot.derived.state,
        });
      } catch {
        // The checkpoint is advisory resume state; derivation above is the
        // authority and must not be masked by this bookkeeping write.
      }
      const refreshed = snapshotOf(input.instanceId);
      return ok(refreshed ?? snapshot);
    } catch (err) {
      return refused('invalid-input', errText(err));
    }
  }

  function closeInstance(instanceId: string): LearningInstanceOutcome<LearningInstanceSnapshot> {
    if (!nonEmpty(instanceId)) return refused('invalid-input', 'closeInstance needs an instance id');
    const snapshot = snapshotOf(instanceId);
    if (!snapshot) return refused('no-instance', `no learning instance "${instanceId}"`);
    if (!snapshot.primitives.filter((p) => p.isRequired).every((p) =>
      snapshot.evidence.find((e) => e.primitiveId === p.primitiveId)?.verified === true,
    )) {
      return refused(
        'invalid-transition',
        `instance "${instanceId}" cannot complete until every required primitive is verified; next eligible: ${snapshot.derived.nextEligiblePrimitiveId ?? 'none'}`,
      );
    }
    try {
      store.setLearningInstanceClosed(instanceId, true);
      const refreshed = snapshotOf(instanceId);
      if (!refreshed) return refused('no-instance', `no learning instance "${instanceId}"`);
      return ok(refreshed);
    } catch (err) {
      return refused('invalid-input', errText(err));
    }
  }

  function setLifecycleOverlay(
    instanceId: string,
    overlay: 'paused' | 'blocked' | 'archived' | 'active',
  ): LearningInstanceOutcome<LearningInstanceSnapshot> {
    if (!nonEmpty(instanceId)) return refused('invalid-input', 'setLifecycleOverlay needs an instance id');
    if (overlay !== 'paused' && overlay !== 'blocked' && overlay !== 'archived' && overlay !== 'active') {
      return refused('invalid-input', `setLifecycleOverlay: unknown overlay "${String(overlay)}"`);
    }
    const existing = store.getLearningInstance(instanceId);
    if (!existing) return refused('no-instance', `no learning instance "${instanceId}"`);
    try {
      store.setLearningInstanceOverlay(instanceId, overlay === 'active' ? null : overlay);
      const refreshed = snapshotOf(instanceId);
      if (!refreshed) return refused('no-instance', `no learning instance "${instanceId}"`);
      return ok(refreshed);
    } catch (err) {
      return refused('invalid-input', errText(err));
    }
  }

  function resetInstance(instanceId: string): LearningInstanceOutcome<boolean> {
    if (!nonEmpty(instanceId)) return refused('invalid-input', 'resetInstance needs an instance id');
    try {
      return ok(store.deleteLearningInstance(instanceId));
    } catch (err) {
      return refused('invalid-input', errText(err));
    }
  }

  return {
    createInstance,
    getInstance,
    recordAttempt,
    recordHintEvent,
    recordPrimitiveVerification,
    closeInstance,
    setLifecycleOverlay,
    resetInstance,
  };
}
