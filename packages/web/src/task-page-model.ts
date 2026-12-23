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
