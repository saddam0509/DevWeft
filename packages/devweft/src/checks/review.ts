// Optional AI review (task-acceptance-gate 3.1, ADR-021): after the checks
// pass, the reviewer role reads the task's diff and gives an advisory note.
// It never blocks the task; a person still reviews.
import type { TaskRunReview } from '../store/index.ts';

export type ReviewCall = (model: string, system: string, user: string) => Promise<{ ok: true; content: string } | { ok: false; message: string }>;

export interface AiReviewInput {
  /** The reviewer role's active model; null when the chain has no eligible model. */
  model: string | null;
  /** Why no model is active (the roles preview reason), used when `model` is null. */
  skipReason: string;
  title: string;
  objective: string;
  acceptance: string;
  diff: string;
  call: ReviewCall;
}

/** Diff text sent to the model, capped so a huge change cannot blow the context. */
export const REVIEW_DIFF_MAX = 60_000;
const REVIEW_TEXT_MAX = 4000;

const SYSTEM = 'You review a code change for a developer before a person reviews it. Be brief and concrete. ' +
  'Start with one line: "Looks good" or "Concerns". Then list at most five problems that matter (bugs, missing tests, scope drift from the acceptance criteria), each with the file. No praise, no restating the diff.';

export async function aiReview(input: AiReviewInput): Promise<TaskRunReview> {
  if (input.model === null) return { status: 'skipped', model: null, reason: input.skipReason };
  if (input.diff.trim() === '') return { status: 'skipped', model: input.model, reason: 'the task has no changes to review' };
  const cut = input.diff.length > REVIEW_DIFF_MAX;
  const user = `Task: ${input.title}\nObjective: ${input.objective || '(none)'}\nAcceptance criteria: ${input.acceptance || '(none)'}\n\n` +
    `Diff${cut ? ` (first ${REVIEW_DIFF_MAX} characters of a larger diff)` : ''}:\n${input.diff.slice(0, REVIEW_DIFF_MAX)}`;
  const r = await input.call(input.model, SYSTEM, user);
  if (!r.ok) return { status: 'failed', model: input.model, reason: r.message.slice(0, 300) };
  return { status: 'done', model: input.model, text: r.content.trim().slice(0, REVIEW_TEXT_MAX) };
}
