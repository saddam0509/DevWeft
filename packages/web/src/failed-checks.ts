// Failing automatic checks for a task blocked with `checks-failed`
// (resume-after-checks-failed). Output tails are text children only.
import { createElement as h, useEffect, useState, type ReactElement } from 'react';
import { getTaskRuns, type TaskRunView } from './api.ts';
import { checkWord } from './task-runs.ts';

/** The non-passed checks of the newest run (runs arrive oldest first). */
export function FailedChecksView({ runs }: { runs: readonly TaskRunView[] }): ReactElement {
  const failed = (runs[runs.length - 1]?.results ?? []).filter((c) => c.outcome !== 'passed');
  if (failed.length === 0) return h('p', { className: 'ov-muted' }, 'No failed checks recorded for this task.');
  return h('ul', null, failed.map((c) => h('li', { key: c.name },
    `${c.name}: ${checkWord(c)}`,
    c.tail !== '' ? h('pre', { className: 'task-run-pre' }, c.tail) : null)));
}

export function FailedChecks({ taskId }: { taskId: string }): ReactElement {
  const [runs, setRuns] = useState<TaskRunView[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    setRuns(null); setError(null);
    void getTaskRuns(taskId).then((r) => {
      if (!live) return;
      if (r.ok) setRuns(r.value.runs); else setError(r.serverMessage ?? r.failure.message);
    });
    return () => { live = false; };
  }, [taskId]);
  if (error !== null) return h('p', { className: 'review-refusal', role: 'alert' }, error);
  if (runs === null) return h('p', { className: 'ov-muted', role: 'status' }, 'Loading failed checks…');
  return h(FailedChecksView, { runs });
}

/**
 * When the hash asks for `focus=checks`, scroll the checks card into view now
 * and once more after content above it has had time to load. Returns a cleanup.
 */
export function scrollToChecks(el: { scrollIntoView?: (opts?: ScrollIntoViewOptions) => void } | null, hash: string): () => void {
  if (!el || !hash.includes('focus=checks')) return () => undefined;
  const scroll = (): void => { el.scrollIntoView?.({ block: 'start' }); };
  scroll();
  const timer = setTimeout(scroll, 600);
  return () => clearTimeout(timer);
}
