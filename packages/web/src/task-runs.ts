// Automatic-check run records for one task (task-acceptance-gate), shown on the
// Evidence tab. Output tails are text children only: React escapes them.
import { createElement as h, useEffect, useState, type ReactElement } from 'react';
import { getTaskRuns, type TaskRunCheckView, type TaskRunView } from './api.ts';

const secs = (ms: number): string => (ms / 1000).toFixed(1);
export const checkWord = (c: TaskRunCheckView): string =>
  c.outcome === 'passed' ? 'passed' : c.outcome === 'timed-out' ? 'timed out' : c.outcome === 'not-started' ? 'did not start' : `failed (exit ${c.exitCode ?? '?'})`;

export function TaskRunsView({ runs }: { runs: readonly TaskRunView[] }): ReactElement {
  return h('div', { role: 'region', 'aria-label': 'Automatic checks' },
    h('h3', { className: 'ov-label ov-caps' }, 'Automatic checks'),
    runs.length === 0
      ? h('p', { className: 'ov-muted' }, 'No automatic checks ran for this task.')
      : runs.map((_, i) => {
        const n = runs.length - i;
        const r = runs[n - 1]!;
        const total = r.results.reduce((t, c) => t + c.ms, 0);
        return h('div', { key: r.id, className: 'ov-entry' },
          h('p', { className: r.passed ? 'ov-muted' : 'review-refusal' }, `Run ${n} · ${r.passed ? 'passed' : 'failed'} · ${r.level ?? 'no sandbox'} · ${secs(total)} s`),
          h('ul', null, r.results.map((c) => h('li', { key: c.name },
            `${c.name}: ${checkWord(c)} · ${secs(c.ms)} s`,
            c.tail !== '' ? h('details', null, h('summary', null, 'Output'), h('pre', null, c.tail)) : null))));
      }));
}

export function TaskRuns({ taskId }: { taskId: string }): ReactElement {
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
  if (runs === null) return h('p', { className: 'ov-muted' }, 'Loading check runs…');
  return h(TaskRunsView, { runs });
}
