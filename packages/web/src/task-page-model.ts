// Task page pure model (web-premium-shell): transcript status and empty-diff
// state computed without React, so they can be unit tested under node --test.
import { type TranscriptResult } from './api.ts';
import { parseDiffFiles } from './diff-files.ts';

/** Status text for the transcript view given its fetch result. */
export function transcriptStatus(result: TranscriptResult | null): string | null {
  if (result === null) return 'Loading transcript…';
  if (!result.ok && result.missing) return 'Transcript not available yet. The controller does not record agent output for this task.';
  if (!result.ok) return result.message;
  if (result.lines.length === 0) return 'No agent output recorded yet.';
  return null;
}

/** Event kinds after which the task detail, diff and transcript are stale. */
export function changesTaskDetail(kind: string): boolean {
  return kind === 'transition' || kind === 'task-complete' || kind.endsWith('-recorded');
}

/** Whether a diff string represents an empty (no-changes) state. */
export function isEmptyDiff(diff: string | null): boolean {
  return diff === null ? false : parseDiffFiles(diff).length === 0;
}

/** Task lifecycle stepper (agent-progress-board): five stages, the current one, and its tone. */
export const TASK_STAGES = ['Draft', 'Ready', 'Building', 'Review', 'Integrated'] as const;
const STAGE_OF: Record<string, number> = {
  draft: 0, cancelled: 0, ready: 1, queued: 1, pending: 1, blocked: 1,
  leased: 2, running: 2, checkpointed: 2, retryable: 2,
  'awaiting-review': 3, review: 3, reviewed: 3, failed: 3, rejected: 3,
  integrated: 4, 'approved-merge': 4, done: 4, completed: 4,
};
export function taskStage(status: string): { index: number; tone: 'active' | 'waiting' | 'failed' | 'done' } {
  const index = STAGE_OF[status] ?? 0;
  const tone = status === 'blocked' || status === 'retryable' || status === 'checkpointed' ? 'waiting'
    : status === 'failed' || status === 'rejected' ? 'failed'
      : index === 4 ? 'done' : 'active';
  return { index, tone };
}
