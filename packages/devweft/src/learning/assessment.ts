// Learning assessment records (R-Q10a task 2.1; DW-022/DW-026; ADR-026;
// learning-assessment-portfolio design D2): rubric level + criterion +
// linked evidence hashes, stored in the existing Store (migration 23).
// The cap rule is enforced here, in the record function — never by caller
// honour: no explain-back caps at `developing` (product evidence alone
// never proves competency, QA-14), `independently-demonstrated` additionally
// needs a learner-authored change, a failing product check caps at
// `not-evidenced`, and an evidence-free level is refused fail-closed.
// Records are evidence-linked judgement pointers, never numeric scores.
// Outcomes are values, never throws, mirroring instances.ts/progress.ts.
import type {
  Store,
  StoredLearningAssessment,
} from '../store/index.ts';
import type { EvidenceStore, VerifyResult } from '../evidence/index.ts';

/** Rubric levels (design D2) — the closed set. Never numeric. */
export const RUBRIC_LEVELS = [
  'not-evidenced',
  'developing',
  'demonstrated',
  'independently-demonstrated',
] as const;

export type RubricLevel = (typeof RUBRIC_LEVELS)[number];

const LEVEL_SET: ReadonlySet<string> = new Set(RUBRIC_LEVELS);

/** EvidenceStore check statuses a record may be judged against (ADR-026). */
export type AssessmentProductCheckStatus = 'passed' | 'failed' | 'unsupported';

const PRODUCT_CHECK_SET: ReadonlySet<string> = new Set(['passed', 'failed', 'unsupported']);

/** Why an assessment operation refused — closed set, stable for callers. */
export type AssessmentRefusalReason =
  | 'invalid-input'
  | 'missing-evidence'
  | 'cap-exceeded';

/** Outcome of an assessment operation: a value, or a refusal with its reason. */
export type AssessmentOutcome<T> =
  | { status: 'ok'; value: T }
  | { status: 'refused'; reason: AssessmentRefusalReason; detail: string };

/** Input for recording one assessment (task 2.1). */
export interface RecordAssessmentInput {
  assessmentId: string;
  competencyId: string;
  criterionId: string;
  level: RubricLevel;
  /** SHA-256 evidence hashes (ADR-026) the level relies on. */
  evidenceHashes: readonly string[];
  /** Explain-back record ref (task 2.2); absent/blank means none submitted. */
  explainBackRef?: string | null;
  /** Learner-directed change evidence; required for the top level. */
  learnerAuthoredChange?: boolean;
  /** Product-check status judged against; `failed` caps at not-evidenced. */
  productCheckStatus?: AssessmentProductCheckStatus | null;
  /** Named gap when the level is capped; defaulted by the cap rule. */
  gapReason?: string | null;
}

/** One linked evidence hash as the verified view sees it (task 3.4, D7). */
export type AssessmentEvidenceLinkStatus = 'verified' | 'tampered' | 'missing' | 'unknown';

/** One linked evidence hash with its `verify()` outcome, in record order. */
export interface AssessmentEvidenceLink {
  sha256: string;
  status: AssessmentEvidenceLinkStatus;
}

/**
 * The restart/tamper view of one assessment record (task 3.4; ADR-026/017;
 * design D7): the stored record verbatim — its recorded level is never
 * silently re-graded — beside the verification state of every linked
 * evidence hash. `flagged` means at least one link did not verify;
 * `needsRevision` marks the level for revision with the mismatch reasons.
 * Flagged records are kept, never dropped.
 */
export interface VerifiedLearningAssessment {
  record: StoredLearningAssessment;
  evidence: AssessmentEvidenceLink[];
  flagged: boolean;
  needsRevision: boolean;
  revisionReasons: string[];
}

/** Options for `createLearningAssessments`. */
export interface LearningAssessmentsOptions {
  /**
   * Evidence store to verify linked hashes against (ADR-026 `verify()`
   * contract: content hashes, never content string-compare). Without one,
   * links read `unknown` — unverified, never silently trusted.
   */
  evidence?: EvidenceStore | null;
}

/** The assessment records port the learning runtime consumes. */
export interface LearningAssessments {
  record(input: RecordAssessmentInput): AssessmentOutcome<StoredLearningAssessment>;
  get(assessmentId: string): AssessmentOutcome<StoredLearningAssessment | null>;
  listForCompetency(competencyId: string): StoredLearningAssessment[];
  getVerified(assessmentId: string): AssessmentOutcome<VerifiedLearningAssessment | null>;
  listForCompetencyVerified(competencyId: string): VerifiedLearningAssessment[];
}

const HASH_RE = /^[0-9a-f]{64}$/;
const DETAIL_MAX = 2000;

const GAP_NO_EXPLAIN_BACK =
  'product evidence only: no explain-back submitted, so the competency is capped at developing (QA-14)';
const GAP_FAILED_CHECK =
  'product check failed: the competency cannot rise above not-evidenced while its check fails';

function ok<T>(value: T): AssessmentOutcome<T> {
  return { status: 'ok', value };
}

function refused<T>(reason: AssessmentRefusalReason, detail: string): AssessmentOutcome<T> {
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

/** Create the assessment records port over one durable store (ADR-017). */
export function createLearningAssessments(
  store: Store,
  options: LearningAssessmentsOptions = {},
): LearningAssessments {
  const evidence: EvidenceStore | null = options.evidence ?? null;
  function record(input: RecordAssessmentInput): AssessmentOutcome<StoredLearningAssessment> {
    if (!input || typeof input !== 'object') return refused('invalid-input', 'record needs an assessment');
    for (const field of ['assessmentId', 'competencyId', 'criterionId'] as const) {
      if (!nonEmpty(input[field])) return refused('invalid-input', `record needs a non-empty ${field}`);
    }
    if (!LEVEL_SET.has(input.level)) {
      return refused('invalid-input', `record: unknown rubric level "${String(input.level)}"`);
    }
    if (!Array.isArray(input.evidenceHashes)) {
      return refused('invalid-input', 'record needs evidence hashes as an array');
    }
    for (const hash of input.evidenceHashes) {
      if (typeof hash !== 'string' || !HASH_RE.test(hash)) {
        return refused('invalid-input', `record: evidence hash "${String(hash)}" is not a SHA-256 hex digest`);
      }
    }
    if (
      input.productCheckStatus != null &&
      !PRODUCT_CHECK_SET.has(input.productCheckStatus)
    ) {
      return refused('invalid-input', `record: unknown product check status "${String(input.productCheckStatus)}"`);
    }
    if (store.getLearningAssessment(input.assessmentId) !== null) {
      return refused('invalid-input', `record: assessment "${input.assessmentId}" already exists`);
    }

    // Evidence-free levels are refused fail-closed, at every level: a level
    // with no linked evidence has nothing to stand on (D2).
    if (input.evidenceHashes.length === 0) {
      return refused(
        'missing-evidence',
        `record: level "${input.level}" for competency "${input.competencyId}" has no linked evidence; refusing to store an evidence-free level`,
      );
    }

    const explainBackRef = nonEmpty(input.explainBackRef) ? input.explainBackRef : null;
    const learnerAuthoredChange = input.learnerAuthoredChange === true;

    // Cap rule (D2/QA-14), enforced here server-side in the record function:
    // product evidence alone cannot exceed `developing`, a failing product
    // check cannot exceed `not-evidenced`, and the top level additionally
    // requires a learner-authored change.
    if (input.productCheckStatus === 'failed' && input.level !== 'not-evidenced') {
      return refused(
        'cap-exceeded',
        `record: product check failed, so competency "${input.competencyId}" cannot be recorded above not-evidenced; refusing "${input.level}"`,
      );
    }
    if (input.level === 'independently-demonstrated' && !learnerAuthoredChange) {
      return refused(
        'cap-exceeded',
        'record: independently-demonstrated requires evidence of a learner-authored change; refusing the level without it',
      );
    }
    if ((input.level === 'demonstrated' || input.level === 'independently-demonstrated') && explainBackRef === null) {
      return refused(
        'cap-exceeded',
        'record: no explain-back linked, so the competency is capped at developing (product evidence alone never proves competency); refusing the level above developing',
      );
    }

    // Name the gap when a record lands below what its evidence suggests, so
    // the cap is visible to the learner rather than silent (QA-14).
    let gapReason = nonEmpty(input.gapReason) ? truncate(input.gapReason) : null;
    if (gapReason === null && input.level === 'developing' && explainBackRef === null) {
      gapReason = GAP_NO_EXPLAIN_BACK;
    } else if (gapReason === null && input.level === 'not-evidenced' && input.productCheckStatus === 'failed') {
      gapReason = GAP_FAILED_CHECK;
    }

    try {
      const stored = store.insertLearningAssessment({
        assessmentId: input.assessmentId,
        competencyId: input.competencyId,
        criterionId: input.criterionId,
        level: input.level,
        evidenceHashes: [...input.evidenceHashes],
        explainBackRef,
        learnerAuthoredChange,
        productCheckStatus: input.productCheckStatus ?? null,
        gapReason,
      });
      return ok(stored);
    } catch (err) {
      return refused('invalid-input', `record failed: ${errText(err)}`);
    }
  }

  function get(assessmentId: string): AssessmentOutcome<StoredLearningAssessment | null> {
    if (!nonEmpty(assessmentId)) return refused('invalid-input', 'get needs an assessment id');
    try {
      return ok(store.getLearningAssessment(assessmentId));
    } catch (err) {
      return refused('invalid-input', errText(err));
    }
  }

  function listForCompetency(competencyId: string): StoredLearningAssessment[] {
    if (!nonEmpty(competencyId)) return [];
    return store.listLearningAssessmentsForCompetency(competencyId);
  }

  // Verified view (task 3.4, design D7): every linked hash goes through the
  // EvidenceStore `verify()` contract — stored bytes re-hashed against the
  // recorded SHA-256 — never a content string-compare. A link with no
  // recorded evidence row verifies as `missing`; an unbound port honestly
  // reports `unknown`. Any non-verified link flags the record and marks
  // its level for revision with the mismatch reason, while the recorded
  // level itself is kept verbatim (restoration never silently re-grades).
  function linkStatus(sha256: string): AssessmentEvidenceLink {
    if (evidence === null) return { sha256, status: 'unknown' };
    const rows = store.evidenceByHash(sha256);
    if (rows.length === 0) return { sha256, status: 'missing' };
    let result: VerifyResult;
    try {
      result = evidence.verify(rows[0] as NonNullable<(typeof rows)[number]>);
    } catch {
      return { sha256, status: 'unknown' };
    }
    return { sha256, status: result.status === 'ok' ? 'verified' : result.status };
  }

  function verifiedView(record: StoredLearningAssessment): VerifiedLearningAssessment {
    const links = record.evidenceHashes.map((sha256) => linkStatus(sha256));
    const revisionReasons: string[] = [];
    for (const link of links) {
      if (link.status === 'tampered') {
        revisionReasons.push(
          `evidence ${link.sha256} is tampered: stored bytes no longer hash to the recorded SHA-256`,
        );
      } else if (link.status === 'missing') {
        revisionReasons.push(
          `evidence ${link.sha256} is missing: no stored artefact verifies against the recorded SHA-256`,
        );
      } else if (link.status === 'unknown') {
        revisionReasons.push(
          `evidence ${link.sha256} could not be verified: no evidence store is bound, so the link is unverified, not silently trusted`,
        );
      }
    }
    const flagged = links.some((link) => link.status !== 'verified');
    return Object.freeze({
      record,
      evidence: Object.freeze(links),
      flagged,
      needsRevision: flagged,
      revisionReasons: Object.freeze(revisionReasons),
    }) as VerifiedLearningAssessment;
  }

  function getVerified(assessmentId: string): AssessmentOutcome<VerifiedLearningAssessment | null> {
    if (!nonEmpty(assessmentId)) return refused('invalid-input', 'getVerified needs an assessment id');
    try {
      const record = store.getLearningAssessment(assessmentId);
      return ok(record === null ? null : verifiedView(record));
    } catch (err) {
      return refused('invalid-input', errText(err));
    }
  }

  function listForCompetencyVerified(competencyId: string): VerifiedLearningAssessment[] {
    if (!nonEmpty(competencyId)) return [];
    return store
      .listLearningAssessmentsForCompetency(competencyId)
      .map((record) => verifiedView(record));
  }

  return { record, get, listForCompetency, getVerified, listForCompetencyVerified };
}
