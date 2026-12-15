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

/** The assessment records port the learning runtime consumes. */
export interface LearningAssessments {
  record(input: RecordAssessmentInput): AssessmentOutcome<StoredLearningAssessment>;
  get(assessmentId: string): AssessmentOutcome<StoredLearningAssessment | null>;
  listForCompetency(competencyId: string): StoredLearningAssessment[];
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
export function createLearningAssessments(store: Store): LearningAssessments {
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

  return { record, get, listForCompetency };
}
