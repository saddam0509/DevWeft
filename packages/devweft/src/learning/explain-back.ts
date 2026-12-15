// Explain-back flow (learning-assessment-portfolio task 2.2, DW-022/DW-026;
// ADR-026/041; design D3): the learner explains the problem, permissions,
// architecture and test evidence in their own words. Deterministic checks
// run first; a model may comment only when `models.eligible()` approves it
// under the caller's spend policy, and its comment is stored labelled
// (`generated`, model identity, timestamp) separately from the learner
// record. The learner's text is stored verbatim and is immutable by the
// comment path — byte-for-byte, including whitespace. Empty/whitespace
// explanations are refused before anything is stored or any level changes.
//
// Self-contained store seam: records persist through the injected
// `ExplainBackStore` port (the in-memory store below is the test/dev
// default); task 2.1's assessment-records cap consumes these records by id
// once it lands, without this module knowing about rubric levels. The
// generate seam mirrors mentor-wiring: one call to the first eligible
// candidate, never a retry on another (paid) route; with no eligible model
// (or no seam configured) the comment is skipped with its reason and zero
// provider calls are made.
import { eligible, type Candidate, type EligibilityContext, type Reason } from '../models/index.ts';

/** One generator seam: one call to one already-eligible model. */
export type ExplainBackGenerate = (input: {
  provider: string;
  model: string;
  prompt: string;
}) => Promise<string>;

export interface ExplainBackOptions {
  /** Injected generate seam; absent = comment step always skipped. */
  generate?: ExplainBackGenerate | undefined;
  /** Injectable clock (epoch ms); default `Date.now`. */
  now?: () => number;
}

/** One deterministic check outcome recorded ahead of the comment step. */
export interface ExplainBackDeterministicCheck {
  id: string;
  status: 'passed' | 'failed' | 'unsupported';
  detail: string;
}

/** The stored learner explain-back: verbatim text, never mutated after. */
export interface ExplainBackLearnerRecord {
  id: string;
  /** Exactly the submitted text, byte-for-byte (no trim/normalise). */
  learnerText: string;
  label: 'learner';
  submittedAt: number;
  /** Deterministic check results computed before any model involvement. */
  deterministicChecks: ExplainBackDeterministicCheck[];
  comment: ExplainBackComment;
}

/** The optional model comment, stored separately from the learner text. */
export type ExplainBackComment =
  | {
      status: 'commented';
      label: 'generated';
      model: string;
      generatedAt: number;
      text: string;
      /** Always `true`: a comment proposes, it never judges the level. */
      proposalOnly: true;
    }
  | {
      status: 'skipped';
      reason: 'no-eligible-model' | 'no-model-configured' | 'model-unavailable';
      detail: string;
    };

export type ExplainBackRefusalReason = 'empty-explanation' | 'duplicate-id' | 'invalid-input';

export type ExplainBackOutcome =
  | { status: 'recorded'; record: ExplainBackLearnerRecord }
  | { status: 'refused'; reason: ExplainBackRefusalReason; detail: string };

export interface SubmitExplainBackInput {
  /** Stable record id (the ref task 2.1's assessment cap links to). */
  id: string;
  /** The learner's own words, stored verbatim; empty/whitespace refused. */
  learnerText: string;
  candidates: readonly Candidate[];
  eligibility: EligibilityContext;
  /** Precomputed deterministic results, recorded as run. */
  deterministicChecks?: readonly ExplainBackDeterministicCheck[] | undefined;
  /** Checks to run first (before any model call); their result is recorded. */
  runDeterministicChecks?: (() => Promise<readonly ExplainBackDeterministicCheck[]>) | undefined;
}

/** Persistence port: 2.1's Store-backed records bind the same shape. */
export interface ExplainBackStore {
  load(id: string): ExplainBackLearnerRecord | null;
  save(record: ExplainBackLearnerRecord): void;
}

export interface ExplainBack {
  submitExplainBack(input: SubmitExplainBackInput): Promise<ExplainBackOutcome>;
}

function copyChecks(checks: readonly ExplainBackDeterministicCheck[]): ExplainBackDeterministicCheck[] {
  return checks.map((c) => ({ id: c.id, status: c.status, detail: c.detail }));
}

function copyRecord(record: ExplainBackLearnerRecord): ExplainBackLearnerRecord {
  return {
    id: record.id,
    learnerText: record.learnerText,
    label: record.label,
    submittedAt: record.submittedAt,
    deterministicChecks: copyChecks(record.deterministicChecks),
    comment: record.comment.status === 'commented' ? { ...record.comment } : { ...record.comment },
  };
}

/** In-memory store: deep copies both ways, so stored learner text can
 *  never be mutated through a returned record. */
export function createMemoryExplainBackStore(): ExplainBackStore {
  const records = new Map<string, ExplainBackLearnerRecord>();
  return {
    load(id) {
      const found = records.get(id);
      return found ? copyRecord(found) : null;
    },
    save(record) {
      records.set(record.id, copyRecord(record));
    },
  };
}

function pickEligible(
  candidates: readonly Candidate[],
  eligibility: EligibilityContext,
): { chosen: Candidate } | { chosen: null; reasons: Reason[] } {
  const reasons: Reason[] = [];
  for (const c of candidates) {
    const r = eligible(c, eligibility);
    if (r.eligible) return { chosen: c };
    reasons.push(...r.reasons);
  }
  return { chosen: null, reasons };
}

function commentPrompt(learnerText: string): string {
  return [
    'Comment on this learner explain-back: where is it clear, and what is missing?',
    'Advisory only: comment, never score, grade or rewrite the learner text.',
    learnerText,
  ].join('\n');
}

export function createExplainBack(options: ExplainBackOptions & { store: ExplainBackStore }): ExplainBack {
  const now = options.now ?? Date.now;

  async function submitExplainBack(input: SubmitExplainBackInput): Promise<ExplainBackOutcome> {
    if (typeof input.id !== 'string' || input.id.trim() === '') {
      return { status: 'refused', reason: 'invalid-input', detail: 'explain-back needs a record id' };
    }
    if (typeof input.learnerText !== 'string' || input.learnerText.trim() === '') {
      return {
        status: 'refused',
        reason: 'empty-explanation',
        detail: 'an empty explanation cannot pass; describe the problem, permissions, architecture and tests in your own words',
      };
    }
    if (options.store.load(input.id) !== null) {
      return {
        status: 'refused',
        reason: 'duplicate-id',
        detail: `explain-back "${input.id}" already exists; the stored learner text is immutable`,
      };
    }

    // Deterministic checks first (design D3): computed and recorded before
    // any model involvement, on every path.
    const checks = copyChecks(
      input.runDeterministicChecks ? await input.runDeterministicChecks() : (input.deterministicChecks ?? []),
    );

    // Learner record: verbatim, labelled, stamped at submission. The
    // comment below is written only into `comment`, never into this text.
    const base: Pick<ExplainBackLearnerRecord, 'id' | 'learnerText' | 'label' | 'submittedAt' | 'deterministicChecks'> = {
      id: input.id,
      learnerText: input.learnerText,
      label: 'learner',
      submittedAt: now(),
      deterministicChecks: checks,
    };

    const finish = (comment: ExplainBackComment): ExplainBackOutcome => {
      const record: ExplainBackLearnerRecord = { ...base, deterministicChecks: copyChecks(base.deterministicChecks), comment };
      options.store.save(record);
      return { status: 'recorded', record: copyRecord(record) };
    };

    if (!options.generate) {
      return finish({
        status: 'skipped',
        reason: 'no-model-configured',
        detail: 'no model seam is configured; the comment step is skipped and no provider call is made',
      });
    }
    const pick = pickEligible(input.candidates, input.eligibility);
    if (!pick.chosen) {
      return finish({
        status: 'skipped',
        reason: 'no-eligible-model',
        detail: `no model is eligible under the effective spend policy (${[...new Set(pick.reasons)].join(', ') || 'no candidates'}); the comment step is skipped and no provider call is made`,
      });
    }
    let text: string;
    try {
      text = await options.generate({ provider: pick.chosen.provider, model: pick.chosen.model, prompt: commentPrompt(input.learnerText) });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return finish({
        status: 'skipped',
        reason: 'model-unavailable',
        detail: `the eligible model rejected generation (${message}); the comment step is skipped with no retry on another route`,
      });
    }
    return finish({
      status: 'commented',
      label: 'generated',
      model: `${pick.chosen.provider}/${pick.chosen.model}`,
      generatedAt: now(),
      text,
      proposalOnly: true,
    });
  }

  return { submitExplainBack };
}
