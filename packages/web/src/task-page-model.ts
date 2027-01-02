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

/** Settings at the current project's Automatic checks card. */
export const EDIT_CHECKS_HREF = '#/settings/general?focus=checks';

/** Status-aware banner for the task Overview (web-visual-polish): what is happening and what to do next. */
export type BannerTone = 'info' | 'running' | 'waiting' | 'review' | 'failed' | 'done' | 'neutral';
export function statusBanner(status: string, blockedReason?: string | null): { tone: BannerTone; title: string; body: string } {
  switch (status) {
    case 'draft': return { tone: 'neutral', title: 'Draft', body: 'Not queued yet. Mark it ready once the contract below is complete.' };
    case 'ready': case 'queued': case 'pending':
      return { tone: 'info', title: 'Queued', body: 'Waiting for a free agent to pick it up.' };
    case 'leased': case 'running':
      return { tone: 'running', title: 'An agent is working on this task', body: 'Follow live progress in the Activity tab.' };
    case 'checkpointed': case 'retryable':
      return { tone: 'waiting', title: 'Paused between attempts', body: 'The task will resume or retry; Activity shows the last attempt.' };
    case 'blocked':
      if (blockedReason === 'checks-failed') {
        return { tone: 'failed', title: 'Blocked by automatic checks', body: 'The checks failed too many times. Read the output below, then resume the task or edit the checks.' };
      }
      return { tone: 'waiting', title: 'Blocked', body: blockedReason && blockedReason !== '' ? blockedReason : 'Waiting on a dependency or an owner decision.' };
    case 'awaiting-review': case 'review':
      return { tone: 'review', title: 'Ready for review', body: 'Inspect the Changes tab, then approve or request changes.' };
    case 'failed':
      return { tone: 'failed', title: 'Attempt failed', body: 'See Activity for the reason, then retry when ready.' };
    case 'rejected':
      return { tone: 'failed', title: 'Changes requested', body: 'A reviewer asked for changes; the next attempt picks them up.' };
    case 'reviewed':
      return { tone: 'done', title: 'Reviewed', body: 'Verified locally — integrate it next.' };
    case 'integrated':
      return { tone: 'done', title: 'Integrated', body: 'The work is on ai/integration. Merge into main from the panel on the right.' };
    case 'approved-merge': case 'done': case 'completed':
      return { tone: 'done', title: 'Merged', body: 'The work is in the target branch.' };
    case 'cancelled':
      return { tone: 'neutral', title: 'Cancelled', body: 'No further work will run on this task.' };
    default:
      return { tone: 'neutral', title: status, body: '' };
  }
}
