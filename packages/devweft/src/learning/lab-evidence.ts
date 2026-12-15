// Lab evidence wiring (learning-debug-and-failure-labs task 5.1, DW-026/
// DW-022/DW-021; EDU-05/07/08; ADR-026/041; design D6): the three labs'
// verified records flow into the EvidenceStore and the R-P06 assessment
// view as seeded/simulated evidence with learner/AI/tool attribution.
//
// Composition over settled seams, extending none of them:
// - `debug-lab.ts` / `failure-academy.ts` / `architecture-lab.ts`: the
//   verified lab records (regression runs, fault + recovery verification,
//   topology decision + labelled figures) read here — never restated.
// - the EvidenceStore (`evidence/evidence.ts`, ADR-026): recorded lab
//   artefacts are ordinary content-hashed evidence rows; the assessment
//   cap rule (`assessment.ts`) is untouched — this wiring only supplies
//   evidence hashes, and the assessment seam enforces its own caps.
// - contribution attribution (`attribution.ts`, R-P06): learner / AI /
//   tool parts are attributed from provenance records only; unknown
//   provenance stays `unattributed`, never guessed as learner work.
// - the instance store (`instances.ts`): attempt history is read for
//   attribution context; viewing writes nothing anywhere (ECO-05).
//
// Honest labels come from provenance, never from guessing: a debug-lab
// record carries its standing `DEBUG_LAB_LABEL`, a fault record its
// `FAILURE_ACADEMY_LABEL`, and architecture figures their recorded
// `measured`/`simulated` basis — all are copied verbatim, and any part
// whose provenance proves no origin stays unattributed. Viewing a lab
// (the `view*Evidence` derivation) records no progress evidence: it is
// pure over the settled records. Recording is verified-only — an
// unverified lab records nothing and names its missing evidence.
//
// The EvidenceStore is task-scoped (`record(taskId, attempt, …)`), so
// wired lab evidence is recorded under a reserved lab task id derived
// from the lab instance/variant id (the `learning-imports` precedent in
// `imports.ts`); the caller (serve) owns the task row, as there.
// Outcomes are values, never throws, mirroring the lab seams composed.
import { createHash } from 'node:crypto';
import type { EvidenceStore } from '../evidence/index.ts';
import type { Store } from '../store/index.ts';
import { attributeArtefact } from './attribution.ts';
import type { ArtefactAttribution, ProvenancePart } from './attribution.ts';
import { createLearningAssessments } from './assessment.ts';
import type { RubricLevel } from './assessment.ts';
import { DEBUG_LAB_LABEL } from './debug-lab.ts';
import type { DebugLab, DebugLabRecord } from './debug-lab.ts';
import { FAILURE_ACADEMY_LABEL } from './failure-academy.ts';
import type { FailureAcademy, FaultRecord } from './failure-academy.ts';
import type { TopologyVariant } from './architecture-lab.ts';
import { validateTopologyFigure } from './architecture-lab.ts';
import type { LearningInstances } from './instances.ts';

/** Standing origin label carried by every wired lab evidence entry. */
export const LAB_EVIDENCE_ORIGIN_LABEL = 'seeded/simulated evidence' as const;

/** Prefix of the reserved EvidenceStore task id wired lab rows record under. */
export const LAB_EVIDENCE_TASK_ID_PREFIX = 'lab-evidence:' as const;

/** Why a lab-evidence operation refused — closed set, stable for callers. */
export type LabEvidenceRefusalReason =
  | 'invalid-input'
  | 'unknown-lab'
  | 'unknown-variant'
  | 'unverified-lab'
  | 'unlabelled-figure'
  | 'duplicate-evidence'
  | 'evidence-refused'
  | 'assessment-refused';

/** Outcome of a lab-evidence operation: a value, or an honest refusal. */
export type LabEvidenceOutcome<T> =
  | { status: 'ok'; value: T }
  | { status: 'refused'; reason: LabEvidenceRefusalReason; detail: string };

/** Which lab part one recorded entry evidences. */
export type LabEvidencePart = 'regression' | 'fix' | 'fault' | 'recovery' | 'decision' | 'figure';

/** One wired evidence entry: what it evidences, its provenance label, its hash. */
export interface LabEvidenceEntry {
  part: LabEvidencePart;
  /** Provenance label the entry's text carries (recorded labels, verbatim). */
  provenanceLabel: string;
  /** The EvidenceStore content hash of the recorded artefact. */
  sha256: string;
  /** The recorded artefact text (the exact bytes hashed and stored). */
  text: string;
}

/** The assessment record this wiring links the lab evidence hashes into. */
export interface LabEvidenceAssessmentInput {
  assessmentId: string;
  competencyId: string;
  criterionId: string;
  level: RubricLevel;
  explainBackRef?: string | null;
  learnerAuthoredChange?: boolean;
  productCheckStatus?: 'passed' | 'failed' | 'unsupported' | null;
  gapReason?: string | null;
}

/** The result of wiring one verified lab record into both stores. */
export interface WiredLabEvidence {
  instanceId: string;
  /** The lab's own standing label, copied from its record verbatim. */
  label: string;
  /** Standing origin label: seeded/simulated evidence. */
  originLabel: typeof LAB_EVIDENCE_ORIGIN_LABEL;
  /** Every recorded entry, in evidence order (failed run before passed). */
  entries: LabEvidenceEntry[];
  /** The EvidenceStore hash of every entry, in the same order. */
  evidenceHashes: string[];
  /** The R-P06 assessment id the hashes were linked into. */
  assessmentId: string;
  /** Text alternative naming the origin and the no-real-claim rule. */
  textAlternative: string;
}

/** The pure view of one lab's wired/unwired evidence (viewing advances nothing). */
export interface LabEvidenceView {
  instanceId: string;
  label: string;
  originLabel: typeof LAB_EVIDENCE_ORIGIN_LABEL;
  /** True exactly when the lab record itself is verified. */
  ready: boolean;
  /** What would be recorded, named in words (never hashes of unwritten rows). */
  wouldRecord: string[];
  /** Named evidence still missing; empty exactly when `ready`. */
  missingEvidence: string[];
  textAlternative: string;
}

/**
 * A lab record snapshot the wiring reads. Structural so the settled lab
 * ports' records satisfy it without this module importing their factories.
 */
export interface LabEvidenceRecordInput {
  instanceId: string;
  label: string;
  verified: boolean;
  missingEvidence: readonly string[];
  /** Entries the record evidences, in order (text built by the caller seam). */
  entries: readonly { part: LabEvidencePart; text: string }[];
}

export interface LabEvidenceOptions {
  /** Settled EvidenceStore port (ADR-026); lab artefacts record through it. */
  evidence: EvidenceStore;
  /** Open store (ADR-017) the R-P06 assessment record is stored in. */
  store: Store;
  /**
   * Settled instance store port, read for attribution context only
   * (attempt history). Optional: without it, attribution rests solely on
   * the provenance parts the caller supplies.
   */
  instances?: LearningInstances | null;
  /** Settled debug-lab port; `assess` rides it for the record (precedent:
   *  `instances` above — the wiring reads through the settled ports). */
  debugLab?: DebugLab | null;
  /** Settled Failure Academy port; `assess` rides it for the record. */
  failureAcademy?: FailureAcademy | null;
  /** Lab records keyed by instance id (debug/failure). Architecture variants
   *  ride `architecture` instead (they are not instance records). */
  debugRecords?: ReadonlyMap<string, DebugLabRecord> | null;
  faultRecords?: ReadonlyMap<string, FaultRecord> | null;
  architecture?: { getVariant(variantId: string): { status: string; value?: TopologyVariant } } | null;
  /** Evidence attempt number for wired rows; default 0 (imports precedent). */
  evidenceAttempt?: number;
}

export interface RecordLabEvidenceInput {
  instanceId: string;
  assessment: LabEvidenceAssessmentInput;
}

export interface RecordArchitectureLabEvidenceInput {
  variantId: string;
  assessment: LabEvidenceAssessmentInput;
}

/** The lab-evidence port the learning runtime consumes. Outcomes are values. */
export interface LabEvidence {
  /**
   * Pure derivation over the settled lab record: what wired evidence
   * exists/would be recorded, labelled, with missing evidence named.
   * Writes nothing — no EvidenceStore row, no assessment, no attempt.
   */
  viewDebugLabEvidence(instanceId: string): LabEvidenceOutcome<LabEvidenceView>;
  /** Pure derivation for a Failure Academy record; writes nothing. */
  viewFailureLabEvidence(instanceId: string): LabEvidenceOutcome<LabEvidenceView>;
  /** Record one verified debug lab's evidence and link it into an
   *  R-P06 assessment record. Unverified labs refuse naming missing
   *  evidence and record nothing. */
  recordDebugLabEvidence(input: RecordLabEvidenceInput): LabEvidenceOutcome<WiredLabEvidence>;
  /** Record one verified fault lab's evidence and link it into an
   *  assessment record. Unverified labs refuse naming missing evidence. */
  recordFailureLabEvidence(input: RecordLabEvidenceInput): LabEvidenceOutcome<WiredLabEvidence>;
  /** Record one architecture variant's decision + labelled figures and
   *  link them into an assessment record. An unlabelled figure refuses
   *  naming it and records nothing. */
  recordArchitectureLabEvidence(input: RecordArchitectureLabEvidenceInput): LabEvidenceOutcome<WiredLabEvidence>;
}

const DETAIL_MAX = 2000;

function ok<T>(value: T): LabEvidenceOutcome<T> {
  return { status: 'ok', value };
}

function refused<T>(reason: LabEvidenceRefusalReason, detail: string): LabEvidenceOutcome<T> {
  return { status: 'refused', reason, detail };
}

function errText(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function truncate(text: string): string {
  return text.length > DETAIL_MAX ? `…${text.slice(-DETAIL_MAX)}` : text;
}

function nonEmpty(v: unknown): v is string {
  return typeof v === 'string' && v.trim() !== '';
}

/**
 * Origin labels derived from a lab record — provenance only, never
 * guessed: the debug/fault standing labels, and a topology variant's
 * recorded figure bases. An empty/unprovenanced input derives none.
 */
export function labEvidenceOrigins(record: {
  label?: string | null;
  figures?: readonly { basis?: unknown }[] | null;
} | null | undefined): string[] {
  if (!record || typeof record !== 'object') return [];
  const origins: string[] = [];
  if (record.label === DEBUG_LAB_LABEL) origins.push(DEBUG_LAB_LABEL);
  if (record.label === FAILURE_ACADEMY_LABEL) origins.push(FAILURE_ACADEMY_LABEL);
  for (const figure of record.figures ?? []) {
    if (figure?.basis === 'measured' || figure?.basis === 'simulated') {
      const label = `${LAB_EVIDENCE_ORIGIN_LABEL} (${figure.basis})`;
      if (!origins.includes(label)) origins.push(label);
    }
  }
  return origins;
}

/**
 * Attribute one artefact from provenance parts through the settled
 * R-P06 attribution (`attribution.ts`): learner / AI / tool kept apart,
 * unknown provenance `unattributed` — never guessed as learner work.
 */
export function labEvidenceAttributions(
  artefactId: string,
  parts: readonly ProvenancePart[],
): ArtefactAttribution[] {
  return [attributeArtefact(artefactId, parts)];
}

function debugEntries(record: DebugLabRecord): { part: LabEvidencePart; text: string }[] {
  const entries: { part: LabEvidencePart; text: string }[] = [];
  const r = record.regression;
  if (r.failedBefore) {
    entries.push({
      part: 'regression',
      text: [
        `Debug Lab regression evidence — ${DEBUG_LAB_LABEL}`,
        `origin: ${LAB_EVIDENCE_ORIGIN_LABEL}`,
        `defect: ${record.defectId}`,
        `test: ${r.testId}`,
        `result: failed on the seeded code (recorded at ${r.failedAt ?? 'unknown'})`,
        'this is seeded/simulated evidence from a disposable lab copy, never a real incident or deployment',
      ].join('\n'),
    });
  }
  if (r.passedAfter) {
    entries.push({
      part: 'regression',
      text: [
        `Debug Lab regression evidence — ${DEBUG_LAB_LABEL}`,
        `origin: ${LAB_EVIDENCE_ORIGIN_LABEL}`,
        `defect: ${record.defectId}`,
        `test: ${r.testId}`,
        `result: passed after the fix (recorded at ${r.passedAt ?? 'unknown'})`,
        'this is seeded/simulated evidence from a disposable lab copy, never a real incident or deployment',
      ].join('\n'),
    });
  }
  entries.push({
    part: 'fix',
    text: [
      `Debug Lab fix evidence — ${DEBUG_LAB_LABEL}`,
      `origin: ${LAB_EVIDENCE_ORIGIN_LABEL}`,
      `defect: ${record.defectId}`,
      `root cause isolated: ${record.isolatedRootCause ?? 'not recorded'}`,
      `snapshotSha256: ${record.snapshotSha256}`,
      'the fix was applied in the disposable lab copy only; the real project was never touched',
    ].join('\n'),
  });
  return entries;
}

function faultEntries(record: FaultRecord): { part: LabEvidencePart; text: string }[] {
  const entries: { part: LabEvidencePart; text: string }[] = [];
  entries.push({
    part: 'fault',
    text: [
      `Failure Academy fault evidence — ${record.family}`,
      `label: ${FAILURE_ACADEMY_LABEL}`,
      `origin: ${LAB_EVIDENCE_ORIGIN_LABEL}`,
      `status: ${record.status}`,
      `snapshotSha256: ${record.snapshotSha256}`,
      'the fault was injected only into the disposable lab copy; no real data was touched',
    ].join('\n'),
  });
  if (record.recovery) {
    entries.push({
      part: 'recovery',
      text: [
        `Failure Academy recovery verification — ${record.family}`,
        `label: ${FAILURE_ACADEMY_LABEL}`,
        `origin: ${LAB_EVIDENCE_ORIGIN_LABEL}`,
        `recovery kind: ${record.recovery.kind}`,
        `check: ${record.recovery.check}`,
        'recovery is verified evidence, never a claim; this is simulated evidence, never a real incident',
      ].join('\n'),
    });
  }
  if (record.leak) {
    entries.push({
      part: 'recovery',
      text: [
        `Failure Academy secret-leak record — pattern ${record.leak.patternKind}`,
        `at ${record.leak.file}:${record.leak.line} (the value is never recorded or exported)`,
        `rotationRecord: ${record.leak.rotationRecordId ?? 'none recorded'}`,
        `label: ${FAILURE_ACADEMY_LABEL}`,
        `origin: ${LAB_EVIDENCE_ORIGIN_LABEL}`,
      ].join('\n'),
    });
  }
  return entries;
}

function architectureEntries(variant: TopologyVariant): { part: LabEvidencePart; text: string }[] {
  const entries: { part: LabEvidencePart; text: string }[] = [];
  if (variant.decision) {
    entries.push({
      part: 'decision',
      text: [
        `Architecture Lab decision record — ${variant.decision.decisionId}`,
        `origin: ${LAB_EVIDENCE_ORIGIN_LABEL}`,
        `variant: ${variant.variantId}`,
        `context: ${variant.decision.context}`,
        `options: ${variant.decision.options.join(', ')}`,
        `decision: ${variant.decision.decision}`,
        `consequences: ${variant.decision.consequences}`,
        'the decision is recorded lab work under stated workload assumptions; it evidences no real deployment or capacity result',
      ].join('\n'),
    });
  }
  for (const figure of variant.figures) {
    entries.push({
      part: 'figure',
      text: [
        `Architecture Lab figure — ${figure.figureId}`,
        `origin: ${LAB_EVIDENCE_ORIGIN_LABEL} (${figure.basis})`,
        `kind: ${figure.kind}`,
        `value: ${figure.value} ${figure.unit}`,
        `basis: ${figure.basis} — ${figure.basisNote}`,
        figure.basis === 'simulated'
          ? 'simulated under the stated assumptions; never measured from a real environment and never a capacity claim about production'
          : 'locally measured as recorded; still lab evidence, not a production capacity result',
      ].join('\n'),
    });
  }
  entries.push({
    part: 'decision',
    text: [
      `Architecture Lab variant record — ${variant.variantId}`,
      `origin: ${LAB_EVIDENCE_ORIGIN_LABEL}`,
      `workload assumptions: ${variant.workloadAssumptions.requestsPerSecond} rps; ${variant.workloadAssumptions.dataSize}; ${variant.workloadAssumptions.growth}`,
      `edits: ${variant.edits.map((e) => e.description).join('; ') || 'none recorded'}`,
    ].join('\n'),
  });
  return entries;
}

/** Create the lab-evidence port over the settled seams. */
export function createLabEvidence(options: LabEvidenceOptions): LabEvidence {
  if (!options?.evidence || !options?.store) {
    throw new Error('createLabEvidence: evidence and store are required');
  }
  const evidence = options.evidence;
  const store = options.store;
  const assessments = createLearningAssessments(store, { evidence });
  const evidenceAttempt = options.evidenceAttempt ?? 0;

  function taskIdFor(instanceId: string): string {
    return `${LAB_EVIDENCE_TASK_ID_PREFIX}${instanceId}`;
  }

  function lookupDebug(instanceId: string): DebugLabRecord | null {
    if (!nonEmpty(instanceId)) return null;
    if (options.debugRecords) return options.debugRecords.get(instanceId) ?? null;
    const got = options.debugLab?.assess(instanceId);
    if (!got || got.status !== 'ok') return null;
    return got.value;
  }

  function lookupFault(instanceId: string): FaultRecord | null {
    if (!nonEmpty(instanceId)) return null;
    if (options.faultRecords) return options.faultRecords.get(instanceId) ?? null;
    const got = options.failureAcademy?.assess(instanceId);
    if (!got || got.status !== 'ok') return null;
    return got.value;
  }

  function lookupVariant(variantId: string): TopologyVariant | null {
    if (!nonEmpty(variantId)) return null;
    const got = options.architecture?.getVariant(variantId);
    if (!got || got.status !== 'ok' || !got.value) return null;
    return got.value;
  }

  function viewOf(instanceId: string, label: string, verified: boolean, missing: string[], wouldRecord: string[]): LabEvidenceView {
    const missingEvidence = [...missing];
    return Object.freeze({
      instanceId,
      label,
      originLabel: LAB_EVIDENCE_ORIGIN_LABEL,
      ready: verified,
      wouldRecord: Object.freeze([...wouldRecord]) as string[],
      missingEvidence: Object.freeze(missingEvidence) as string[],
      textAlternative:
        `Lab evidence for ${instanceId} (${label}): origin ${LAB_EVIDENCE_ORIGIN_LABEL}; ` +
        (verified
          ? 'verified lab evidence is listed as seeded/simulated; no real-incident, deployment or capacity claim is made'
          : `not yet verified — missing evidence: ${missingEvidence.join(', ') || 'verification'}; viewing advances nothing`),
    });
  }

  function viewDebugLabEvidence(instanceId: string): LabEvidenceOutcome<LabEvidenceView> {
    if (!nonEmpty(instanceId)) return refused('invalid-input', 'viewDebugLabEvidence needs an instance id');
    const record = lookupDebug(instanceId);
    if (!record) {
      return refused('unknown-lab', `no settled debug-lab record is registered for instance "${instanceId}"; nothing is viewed or recorded`);
    }
    const entries = debugEntries(record);
    return ok(viewOf(
      instanceId,
      record.label ?? DEBUG_LAB_LABEL,
      record.verified === true,
      record.verified === true ? [] : [...(record.missingEvidence ?? [])],
      entries.map((e) => `${e.part}: ${e.text.split('\n')[0]}`),
    ));
  }

  function viewFailureLabEvidence(instanceId: string): LabEvidenceOutcome<LabEvidenceView> {
    if (!nonEmpty(instanceId)) return refused('invalid-input', 'viewFailureLabEvidence needs an instance id');
    const record = lookupFault(instanceId);
    if (!record) {
      return refused('unknown-lab', `no settled failure-academy record is registered for instance "${instanceId}"; nothing is viewed or recorded`);
    }
    const entries = faultEntries(record);
    return ok(viewOf(
      instanceId,
      record.label ?? FAILURE_ACADEMY_LABEL,
      record.verified === true,
      record.verified === true ? [] : [...(record.missingEvidence ?? [])],
      entries.map((e) => `${e.part}: ${e.text.split('\n')[0]}`),
    ));
  }

  /** Record entries into the EvidenceStore and link them into one assessment. */
  function wire(
    instanceId: string,
    label: string,
    entries: readonly { part: LabEvidencePart; text: string }[],
    assessment: LabEvidenceAssessmentInput,
  ): LabEvidenceOutcome<WiredLabEvidence> {
    if (!assessment || typeof assessment !== 'object') {
      return refused('invalid-input', 'wiring needs an assessment input');
    }
    for (const field of ['assessmentId', 'competencyId', 'criterionId'] as const) {
      if (!nonEmpty(assessment[field])) return refused('invalid-input', `wiring needs a non-empty ${field}`);
    }
    if (entries.length === 0) {
      return refused('unverified-lab', 'the lab record evidences no entries; nothing is recorded');
    }
    // Duplicate wiring refuses BEFORE any write: the same label + text set
    // already recorded under this lab task is wired evidence, and wiring it
    // again would mint a second assessment over the same proof.
    const prepared = entries.map((entry) => ({ part: entry.part, text: truncate(entry.text) }));
    const plannedHashes = prepared.map(
      (entry) => createHash('sha256').update(entry.text, 'utf8').digest('hex'),
    );
    const already = store
      .listEvidenceForAttempt(taskIdFor(instanceId), evidenceAttempt)
      .map((row) => row.sha256);
    if (plannedHashes.every((hash) => already.includes(hash))) {
      return refused(
        'duplicate-evidence',
        `lab evidence for "${instanceId}" is already wired (${plannedHashes.join(', ')}); refusing to wire it again`,
      );
    }

    const recorded: LabEvidenceEntry[] = [];
    try {
      for (const entry of prepared) {
        const row = evidence.record({
          taskId: taskIdFor(instanceId),
          attempt: evidenceAttempt,
          kind: 'log',
          content: Buffer.from(entry.text, 'utf8'),
          engine: 'lab-evidence',
        });
        recorded.push({ part: entry.part, provenanceLabel: label, sha256: row.sha256, text: entry.text });
      }
    } catch (err) {
      return refused('evidence-refused', `recording lab evidence failed: ${errText(err)}; no assessment is linked`);
    }

    const hashes = recorded.map((r) => r.sha256);
    const assessed = assessments.record({
      assessmentId: assessment.assessmentId,
      competencyId: assessment.competencyId,
      criterionId: assessment.criterionId,
      level: assessment.level,
      evidenceHashes: hashes,
      explainBackRef: assessment.explainBackRef ?? null,
      learnerAuthoredChange: assessment.learnerAuthoredChange ?? false,
      productCheckStatus: assessment.productCheckStatus ?? null,
      gapReason: assessment.gapReason ?? null,
    });
    if (assessed.status !== 'ok') {
      return refused(
        'assessment-refused',
        `evidence recorded (${hashes.join(', ')}) but the assessment link refused (${assessed.reason}: ${assessed.detail}); the R-P06 cap rule stands — fix the assessment input and retry with a new assessment id`,
      );
    }

    return ok(Object.freeze({
      instanceId,
      label,
      originLabel: LAB_EVIDENCE_ORIGIN_LABEL,
      entries: Object.freeze(recorded) as LabEvidenceEntry[],
      evidenceHashes: Object.freeze(hashes) as string[],
      assessmentId: assessment.assessmentId,
      textAlternative:
        `Lab evidence wired for ${instanceId} (${label}): origin ${LAB_EVIDENCE_ORIGIN_LABEL} with learner/AI/tool attribution kept separate; ` +
        'every entry is seeded/simulated lab evidence — no real-incident, deployment or capacity claim is made',
    }) as WiredLabEvidence);
  }

  function unverifiedRefusal(kind: string, instanceId: string, missing: readonly string[]): LabEvidenceOutcome<WiredLabEvidence> {
    const named = missing.length > 0 ? missing.join(', ') : 'verification evidence';
    return refused(
      'unverified-lab',
      `the ${kind} lab for instance "${instanceId}" is not verified, so no lab evidence is recorded; missing evidence: ${named}`,
    );
  }

  function recordDebugLabEvidence(input: RecordLabEvidenceInput): LabEvidenceOutcome<WiredLabEvidence> {
    if (!input || typeof input !== 'object' || !nonEmpty(input.instanceId)) {
      return refused('invalid-input', 'recordDebugLabEvidence needs an instance id');
    }
    const record = lookupDebug(input.instanceId);
    if (!record) {
      return refused('unknown-lab', `no settled debug-lab record is registered for instance "${input.instanceId}"; nothing is recorded`);
    }
    if (record.verified !== true) {
      return unverifiedRefusal('debug', input.instanceId, record.missingEvidence ?? []);
    }
    return wire(input.instanceId, record.label ?? DEBUG_LAB_LABEL, debugEntries(record), input.assessment);
  }

  function recordFailureLabEvidence(input: RecordLabEvidenceInput): LabEvidenceOutcome<WiredLabEvidence> {
    if (!input || typeof input !== 'object' || !nonEmpty(input.instanceId)) {
      return refused('invalid-input', 'recordFailureLabEvidence needs an instance id');
    }
    const record = lookupFault(input.instanceId);
    if (!record) {
      return refused('unknown-lab', `no settled failure-academy record is registered for instance "${input.instanceId}"; nothing is recorded`);
    }
    if (record.verified !== true) {
      return unverifiedRefusal('failure-academy', input.instanceId, record.missingEvidence ?? []);
    }
    return wire(input.instanceId, record.label ?? FAILURE_ACADEMY_LABEL, faultEntries(record), input.assessment);
  }

  function recordArchitectureLabEvidence(input: RecordArchitectureLabEvidenceInput): LabEvidenceOutcome<WiredLabEvidence> {
    if (!input || typeof input !== 'object' || !nonEmpty(input.variantId)) {
      return refused('invalid-input', 'recordArchitectureLabEvidence needs a variant id');
    }
    const variant = lookupVariant(input.variantId);
    if (!variant) {
      return refused('unknown-variant', `no settled architecture variant "${input.variantId}" is registered; nothing is recorded`);
    }
    // Decision-gated (D6/AC-27): only a decided variant evidences a decision
    // record. An undecided variant records nothing and names the missing
    // decision — it never wires the variant/figures as if decided.
    if (!variant.decision) {
      return refused(
        'unverified-lab',
        `architecture variant "${input.variantId}" has no recorded decision, so no decision evidence is wired; missing evidence: recorded decision`,
      );
    }
    // Re-validate every figure through the settled validator (AC-27): an
    // unlabelled figure refuses here naming it — it can never enter the
    // EvidenceStore as evidence merely by being handed to the wiring.
    for (const figure of variant.figures) {
      const checked = validateTopologyFigure(figure);
      if (checked.status !== 'ok') {
        const issues = checked.issues.map((i) => `${i.path} (${i.reason}): ${i.detail}`).join('; ');
        return refused('unlabelled-figure', `figure "${figure.figureId}" is refused as evidence: ${issues}`);
      }
    }
    const entries = architectureEntries(variant);
    return wire(input.variantId, LAB_EVIDENCE_ORIGIN_LABEL, entries, input.assessment);
  }

  return {
    viewDebugLabEvidence,
    viewFailureLabEvidence,
    recordDebugLabEvidence,
    recordFailureLabEvidence,
    recordArchitectureLabEvidence,
  };
}
