// Automatic-check run records for one task (task-acceptance-gate), shown on the
// Evidence tab. Output tails are text children only: React escapes them.
import { createElement as h, useEffect, useState, type ReactElement } from 'react';
import { getModelReport, getTaskRuns, type ModelReportRowView, type TaskRunCheckView, type TaskRunReviewView, type TaskRunView } from './api.ts';

const secs = (ms: number): string => (ms / 1000).toFixed(1);
export const checkWord = (c: TaskRunCheckView): string =>
  c.outcome === 'passed' ? 'passed' : c.outcome === 'timed-out' ? 'timed out' : c.outcome === 'not-started' ? 'did not start' : `failed (exit ${c.exitCode ?? '?'})`;

/** The advisory AI review line: the note itself, or why it did not run. */
function reviewLine(r: TaskRunReviewView): ReactElement {
  const who = r.model ?? 'reviewer';
  if (r.status === 'done') return h('details', { className: 'ov-entry' }, h('summary', null, `AI review (advice only) · ${who}`), h('pre', { className: 'task-run-pre' }, r.text ?? ''));
  return h('p', { className: 'ov-muted' }, `AI review ${r.status === 'skipped' ? 'skipped' : 'failed'}: ${r.reason ?? 'no reason given'}`);
}

export function TaskRunsView({ runs }: { runs: readonly TaskRunView[] }): ReactElement {
  return h('div', { className: 'task-runs', role: 'region', 'aria-label': 'Automatic checks' },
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
            c.tail !== '' ? h('details', null, h('summary', null, 'Output'), h('pre', { className: 'task-run-pre' }, c.tail)) : null))),
          r.review ? reviewLine(r.review) : null);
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

/** Model report (task-acceptance-gate 3.2): how often each model's work passed the checks first time. */
export function ModelReportView({ rows }: { rows: readonly ModelReportRowView[] }): ReactElement {
  return h('div', { className: 'ov-entry', role: 'region', 'aria-label': 'Check results by model' },
    h('h3', { className: 'ov-label ov-caps' }, 'Check results by model'),
    rows.length === 0
      ? h('p', { className: 'ov-muted' }, 'No automatic checks have run yet. This table fills in as tasks finish.')
      : h('table', { className: 'table' },
        h('thead', null, h('tr', null, ...['Model', 'Role', 'Tasks', 'Passed first try', 'Average retries'].map((t) => h('th', { key: t, scope: 'col' }, t)))),
        h('tbody', null, rows.map((r) => h('tr', { key: `${r.model}|${r.role}` },
          h('td', null, r.model), h('td', null, r.role), h('td', null, String(r.tasks)),
          h('td', null, `${Math.round((r.firstTryPassed / r.tasks) * 100)}%`), h('td', null, r.avgRetries.toFixed(1)))))));
}

export function ModelReport(): ReactElement | null {
  const [rows, setRows] = useState<ModelReportRowView[] | null>(null);
  useEffect(() => {
    let live = true;
    void getModelReport().then((r) => { if (live) setRows(r.ok ? r.value.rows : null); });
    return () => { live = false; };
  }, []);
  // An older server has no report route: show nothing rather than an error.
  return rows === null ? null : h(ModelReportView, { rows });
}
