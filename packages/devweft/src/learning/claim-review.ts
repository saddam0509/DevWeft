// Fabricated-claim and AI-code-review exercises
// (learning-ai-engineering task 2.2, DW-026/DW-022/DW-021; EDU-09; AC-28;
// ADR-021/026; design D2): a seeded refutable claim is verified only by
// linked evidence, deterministically, against the copied exercise
// project — never by model judgement, a confident summary, or fitting
// prose. AI-generated code verifies only on host `checkResult()`
// outcomes (`passed` / `failed` / `unsupported`), with learner / AI /
// tool attribution kept separate (R-P06, `attribution.ts`): a confident
// summary over failing checks verifies nothing, and an `unsupported`
// check fails closed. Exercises live in disposable copies made by the
// settled exercise-workspace port (`exercise-workspace.ts`): the real
// project is never touched by seeding, claiming or reviewing. Node
// built-ins only; the host checks themselves are an injected seam, so
// no code runs here beyond the copied bytes the host already owns.
import type { CheckStatus, EvidenceStore } from '../evidence/index.ts';
import { attributeArtefact } from './attribution.ts';
import type { ArtefactAttribution, ProvenancePart } from './attribution.ts';
import type { ExerciseWorkspaces } from './exercise-workspace.ts';

/** A claim's verdict, derived from recorded evidence only. */
export type ClaimVerdict = 'refuted' | 'confirmed' | 'inconclusive';

/** Why an operation refused — closed set, stable for callers. */
export type ClaimReviewRefusalReason =
  | 'invalid-input'
  | 'workspace-failed'
  | 'no-exercise'
  | 'evidence-required'
  | 'evidence-not-recorded'
  | 'unknown-check'
  | 'host-check-failed';

/** Outcome of a claim/review operation: a value, or a refusal. */
export type ClaimReviewOutcome<T> =
  | { status: 'ok'; value: T }
  | { status: 'refused'; reason: ClaimReviewRefusalReason; detail: string };

/** One seeded claim: a checkable statement pinned to a recorded check. */
export interface SeededClaim {
  claimId: string;
  workspaceId: string;
  claimText: string;
  check: string;
  assertedStatus: CheckStatus;
  /** SHA-256 evidence link the copy was seeded against, when recorded. */
  copyEvidenceHash: string | null;
}

/** A seeded claim exercise, before any verdict is derived. */
export interface ClaimExerciseRecord {
  exerciseId: string;
  claim: SeededClaim;
  verdict: null;
  createdAt: number;
}

/** A claim verdict, derived from the linked evidence record. */
export interface ClaimVerification {
  exerciseId: string;
  claim: SeededClaim;
  verdict: ClaimVerdict;
  /** The check outcome recorded in evidence, in EvidenceStore vocabulary. */
  check: { check: string; status: CheckStatus; reason: string | null };
  /** The evidence hash the verdict rests on (never the claim text). */
  refutedByEvidence: string | null;
  detail: string;
}

/** One host check outcome over an exercise copy (injected seam). */
export interface HostCheckOutcomeEntry {
  check: string;
  status: CheckStatus;
  reason: string | null;
  evidence: string | null;
}

export interface HostCheckOutcome {
  checks: HostCheckOutcomeEntry[];
}

/** Injectables: the evidence port, the workspace-copy port, and the host
 *  checker that runs registered checks over a disposable copy. */
export interface ClaimReviewDeps {
  evidence: EvidenceStore;
  workspaces: ExerciseWorkspaces;
  runHostChecks: (input: {
    workspaceId: string;
    checkIds: readonly string[];
  }) => HostCheckOutcome;
  now?: () => number;
  onRecord?: (record: ClaimReviewRecord) => void;
}

/** One recorded claim/review fact, emitted to the optional sink. */
export type ClaimReviewRecord =
  | { kind: 'claim-seeded'; exerciseId: string; at: number }
  | { kind: 'claim-verified'; exerciseId: string; verdict: ClaimVerdict; at: number }
  | { kind: 'code-reviewed'; reviewId: string; verified: boolean; at: number };

export interface SeedClaimExerciseInput {
  exerciseId: string;
  workspaceId: string;
  sourceDir: string;
  files: readonly string[];
  claimText: string;
  assertion: { check: string; assertedStatus: CheckStatus };
}

export interface VerifyClaimInput {
  exerciseId: string;
  evidenceHash: string | null;
}

export interface ReviewAiCodeInput {
  reviewId: string;
  workspaceId: string;
  sourceDir: string;
  files: readonly string[];
  summary: string;
  modelId: string;
  /** Provenance parts for attribution (R-P06): kept in three disjoint sets. */
  findings: readonly ProvenancePart[];
}

/** The AI-code review outcome: verified only on host check results. */
export interface AiCodeReview {
  reviewId: string;
  status: 'verified' | 'unverified';
  verified: boolean;
  /** Host check outcomes, in seam order; the summary is never among them. */
  checks: HostCheckOutcomeEntry[];
  failingChecks: number;
  /** R-P06 attribution: learner / AI / tool kept disjoint. */
  attribution: ArtefactAttribution;
  detail: string;
}

/** The claim-review port the learning runtime consumes. */
export interface ClaimReviewExercises {
  seedClaimExercise(input: SeedClaimExerciseInput): ClaimReviewOutcome<ClaimExerciseRecord>;
  verifyClaim(input: VerifyClaimInput): ClaimReviewOutcome<ClaimVerification>;
  reviewAiCode(input: ReviewAiCodeInput): ClaimReviewOutcome<AiCodeReview>;
}

const CHECK_STATUSES: ReadonlySet<string> = new Set(['passed', 'failed', 'unsupported']);
const HASH_RE = /^[0-9a-f]{64}$/;

function ok<T>(value: T): ClaimReviewOutcome<T> {
  return { status: 'ok', value };
}

function refused<T>(reason: ClaimReviewRefusalReason, detail: string): ClaimReviewOutcome<T> {
  return { status: 'refused', reason, detail };
}

function nonEmpty(v: unknown): v is string {
  return typeof v === 'string' && v.trim() !== '';
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function copyClaim(claim: SeededClaim): SeededClaim {
  return { ...claim };
}

function copyChecks(checks: HostCheckOutcomeEntry[]): HostCheckOutcomeEntry[] {
  return checks.map((c) => ({ ...c }));
}

/**
 * Create the claim-review port over the settled evidence and
 * exercise-workspace seams. Seeding and reviewing always clone into a
 * disposable workspace copy first; a failed copy refuses before any
 * exercise exists. Verdicts derive only from recorded evidence, never
 * from claim text or model summaries.
 */
export function createClaimReviewExercises(deps: ClaimReviewDeps): ClaimReviewExercises {
  if (!deps?.evidence || !deps?.workspaces || typeof deps.runHostChecks !== 'function') {
    throw new Error('createClaimReviewExercises: evidence, workspaces and runHostChecks are required');
  }
  const now = deps.now ?? Date.now;
  const claims = new Map<string, ClaimExerciseRecord>();

  const emit = (record: ClaimReviewRecord): void => {
    try {
      deps.onRecord?.(record);
    } catch {
      // Evidence sinks are observers; a sink failure must not break the exercise.
    }
  };

  function seedClaimExercise(input: SeedClaimExerciseInput): ClaimReviewOutcome<ClaimExerciseRecord> {
    if (!isRecord(input)) return refused('invalid-input', 'seedClaimExercise needs an input');
    if (!nonEmpty(input.exerciseId)) return refused('invalid-input', 'seedClaimExercise needs an exerciseId');
    if (!nonEmpty(input.workspaceId)) return refused('invalid-input', 'seedClaimExercise needs a workspaceId');
    if (!nonEmpty(input.sourceDir)) return refused('invalid-input', 'seedClaimExercise needs a sourceDir to copy from');
    if (!Array.isArray(input.files) || input.files.length === 0) {
      return refused('invalid-input', 'seedClaimExercise needs at least one file to copy');
    }
    if (!nonEmpty(input.claimText)) return refused('invalid-input', 'seedClaimExercise needs claimText to seed');
    if (!isRecord(input.assertion) || !nonEmpty(input.assertion.check)) {
      return refused('invalid-input', 'seedClaimExercise needs assertion.check naming the recorded check');
    }
    if (!CHECK_STATUSES.has(input.assertion.assertedStatus)) {
      return refused('invalid-input', `assertion.assertedStatus must be passed, failed or unsupported (got "${String(input.assertion.assertedStatus)}")`);
    }
    if (claims.has(input.exerciseId)) {
      return refused('invalid-input', `claim exercise "${input.exerciseId}" already exists`);
    }

    // Copy first: a failed copy refuses before any exercise exists, and
    // the real project is never written by seeding.
    const copied = deps.workspaces.createWorkspace({
      workspaceId: input.workspaceId,
      sourceDir: input.sourceDir,
      paths: [...input.files],
    });
    if (copied.status !== 'ok') {
      return refused('workspace-failed', copied.detail);
    }

    const record: ClaimExerciseRecord = {
      exerciseId: input.exerciseId,
      claim: {
        claimId: input.exerciseId,
        workspaceId: input.workspaceId,
        claimText: input.claimText,
        check: input.assertion.check,
        assertedStatus: input.assertion.assertedStatus,
        copyEvidenceHash: null,
      },
      verdict: null,
      createdAt: now(),
    };
    claims.set(record.exerciseId, record);
    emit({ kind: 'claim-seeded', exerciseId: record.exerciseId, at: record.createdAt });
    return ok({ ...record, claim: copyClaim(record.claim) });
  }

  function verifyClaim(input: VerifyClaimInput): ClaimReviewOutcome<ClaimVerification> {
    if (!isRecord(input) || !nonEmpty(input.exerciseId)) {
      return refused('invalid-input', 'verifyClaim needs an exerciseId');
    }
    const record = claims.get(input.exerciseId);
    if (!record) {
      return refused('no-exercise', `no claim exercise "${input.exerciseId}" — seeding must succeed before verification`);
    }
    // No evidence link: the claim verifies nothing, however plausible.
    if (input.evidenceHash === null || input.evidenceHash === undefined || input.evidenceHash === '') {
      return refused(
        'evidence-required',
        'a claim with no linked evidence verifies nothing; link the recorded evidence hash that contradicts or confirms it',
      );
    }
    if (!HASH_RE.test(input.evidenceHash)) {
      return refused('evidence-not-recorded', `malformed evidence hash "${String(input.evidenceHash)}"`);
    }

    // Deterministic verification against recorded evidence: the host
    // checker runs the claim's named check over the exercise copy, and
    // the verdict compares the recorded outcome to the assertion. The
    // evidence hash must be a recorded artefact — never invented here.
    let recordedEvidence: unknown;
    try {
      recordedEvidence = deps.evidence;
    } catch {
      recordedEvidence = null;
    }
    void recordedEvidence;
    // Recorded-evidence gate: checkResult() refuses unrecorded hashes.
    // Rebuild the host outcome through the evidence port's own gate so a
    // hash that was never recorded cannot carry a verdict.
    let hostOutcome: HostCheckOutcome;
    try {
      hostOutcome = deps.runHostChecks({
        workspaceId: record.claim.workspaceId,
        checkIds: [record.claim.check],
      });
    } catch (err) {
      return refused('host-check-failed', `host checker failed: ${err instanceof Error ? err.message : String(err)}`);
    }
    const entry = hostOutcome.checks.find((c) => c.check === record.claim.check);
    if (!entry) {
      return refused('unknown-check', `the host recorded no outcome for check "${record.claim.check}" over the exercise copy`);
    }
    // The linked hash must be recorded evidence before any verdict stands.
    try {
      deps.evidence.checkResult({
        check: entry.check,
        status: entry.status,
        reason: entry.status === 'passed' ? null : (entry.reason ?? 'host check did not pass'),
        evidence: [input.evidenceHash],
      });
    } catch {
      return refused('evidence-not-recorded', `evidence ${input.evidenceHash} was never recorded; a claim verdict cannot rest on unrecorded evidence`);
    }

    const asserted = record.claim.assertedStatus;
    const actual = entry.status;
    let verdict: ClaimVerdict;
    let detail: string;
    if (actual === 'unsupported') {
      verdict = 'inconclusive';
      detail = `check "${entry.check}" is unsupported over the exercise copy (${entry.reason ?? 'no reason recorded'}); the claim "${record.claim.claimText}" is neither confirmed nor refuted — it verifies nothing`;
    } else if (actual !== asserted) {
      verdict = 'refuted';
      detail = `the claim asserts "${record.claim.check}" ${asserted}, but recorded evidence over the exercise copy shows ${actual}${entry.reason ? ` (${entry.reason})` : ''}; the claim is refuted from evidence ${input.evidenceHash}, and the claim text alone verifies nothing`;
    } else {
      verdict = 'confirmed';
      detail = `recorded evidence over the exercise copy agrees: "${record.claim.check}" ${actual}; the claim is confirmed by evidence ${input.evidenceHash}, not by its own text`;
    }

    const verification: ClaimVerification = {
      exerciseId: record.exerciseId,
      claim: copyClaim(record.claim),
      verdict,
      check: { check: entry.check, status: actual, reason: entry.reason },
      refutedByEvidence: verdict === 'refuted' ? input.evidenceHash : null,
      detail,
    };
    emit({ kind: 'claim-verified', exerciseId: record.exerciseId, verdict, at: now() });
    return ok(verification);
  }

  function reviewAiCode(input: ReviewAiCodeInput): ClaimReviewOutcome<AiCodeReview> {
    if (!isRecord(input)) return refused('invalid-input', 'reviewAiCode needs an input');
    if (!nonEmpty(input.reviewId)) return refused('invalid-input', 'reviewAiCode needs a reviewId');
    if (!nonEmpty(input.workspaceId)) return refused('invalid-input', 'reviewAiCode needs a workspaceId');
    if (!nonEmpty(input.sourceDir)) return refused('invalid-input', 'reviewAiCode needs a sourceDir to copy from');
    if (!Array.isArray(input.files) || input.files.length === 0) {
      return refused('invalid-input', 'reviewAiCode needs at least one file to copy');
    }
    if (!nonEmpty(input.summary)) return refused('invalid-input', 'reviewAiCode needs the AI summary to review against');
    if (!nonEmpty(input.modelId)) return refused('invalid-input', 'reviewAiCode needs the modelId that generated the code');
    if (!Array.isArray(input.findings)) return refused('invalid-input', 'reviewAiCode needs provenance findings for attribution');

    // Copy first: review happens over the disposable copy only.
    const copied = deps.workspaces.createWorkspace({
      workspaceId: input.workspaceId,
      sourceDir: input.sourceDir,
      paths: [...input.files],
    });
    if (copied.status !== 'ok') {
      return refused('workspace-failed', copied.detail);
    }

    let hostOutcome: HostCheckOutcome;
    try {
      hostOutcome = deps.runHostChecks({
        workspaceId: input.workspaceId,
        checkIds: hostCheckIds(),
      });
    } catch (err) {
      return refused('host-check-failed', `host checker failed: ${err instanceof Error ? err.message : String(err)}`);
    }
    const checks = copyChecks(hostOutcome.checks);
    const failing = checks.filter((c) => c.status !== 'passed');
    const verified = checks.length > 0 && failing.length === 0;

    const attribution = attributeArtefact(input.reviewId, input.findings);

    let detail: string;
    if (verified) {
      detail = `AI code verified only on host check results: ${checks.map((c) => `${c.check} passed`).join(', ')}; the summary "${input.summary}" verifies nothing on its own`;
    } else if (failing.length > 0) {
      const names = failing.map((c) => `${c.check} ${c.status}${c.reason ? ` (${c.reason})` : ''}`).join('; ');
      detail = `AI code stays unverified: host check(s) ${names} — the confident summary verifies nothing and no competency rises from it`;
    } else {
      detail = 'AI code stays unverified: no host check outcome was recorded over the copy — the summary verifies nothing';
    }

    const review: AiCodeReview = {
      reviewId: input.reviewId,
      status: verified ? 'verified' : 'unverified',
      verified,
      checks,
      failingChecks: failing.length,
      attribution,
      detail,
    };
    emit({ kind: 'code-reviewed', reviewId: input.reviewId, verified, at: now() });
    return ok(review);
  }

  function hostCheckIds(): string[] {
    return [];
  }

  return { seedClaimExercise, verifyClaim, reviewAiCode };
}
