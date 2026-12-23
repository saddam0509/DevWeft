// Agents page view (R-H06, DESIGN §06 "Agent and provider pages"):
// architect lease, running workers and recent stalls/crashes/
// escalations. JSX-free for node --test; all values are inert text.
import { describeReasonText } from './failure-reason.ts';
import { createElement, type ReactElement, type ReactNode } from 'react';
import { architectCopy, type DashboardAgent, type DashboardArchitect } from './dashboard.ts';
import type { FailureState } from './failure.ts';
import { idleLabel, incidentLabel, incidentsOf, workerRows, type Supervision } from './agents-model.ts';
import { absoluteTime, elapsedLabel, relativeTime } from './time.ts';
import { btnClass } from './primitives-view.ts';

const h = createElement;

export interface AgentsViewProps {
  architects: readonly DashboardArchitect[] | null;
  /** Live dashboard agents: role, model and start time for the workers table (R-H19). */
  agents?: readonly DashboardAgent[];
  /** null = not loaded yet. */
  supervision: Supervision | null;
  /** The supervision seam answered 501/404. */
  supervisionUnavailable: boolean;
  failure: FailureState | null;
  now: number;
  onRetry?: () => void;
  onOpenTask?: (taskId: string) => void;
  /** R-H11 state history panel, rendered after the running workers. */
  history?: ReactNode;
  /** R-N02 full leadership section (holder/epoch/history/editor); falls back to the dashboard lease line. */
  leadership?: ReactNode;
  /** R-U02b registered-agent registry section (kind/state/kebab actions). */
  registry?: ReactNode;
}

function when(value: string | number | null | undefined, now: number): ReactNode {
  const abs = absoluteTime(value);
  if (abs === '') return '—';
  return h('time', { dateTime: new Date(value as string | number).toISOString(), title: abs }, relativeTime(value, now));
}

function taskLink(id: string, onOpenTask?: (id: string) => void): ReactNode {
  return onOpenTask
    ? h('button', { type: 'button', className: btnClass('ghost'), onClick: () => onOpenTask(id) }, id)
    : id;
}

const text = (v: string | null | undefined): string => (v ? v : '—');

function table(label: string, cols: string[], rows: ReactNode[]): ReactElement {
  return h('div', { className: 'tasks-table-wrap' },
    h('table', { className: 'tasks-table agents-table gb-table', 'aria-label': label },
      h('thead', null, h('tr', null, cols.map((c) => h('th', { key: c, scope: 'col' }, c)))),
      h('tbody', null, rows)));
}

const capital = (v: string | null): string => (v ? `${v[0]!.toUpperCase()}${v.slice(1)}` : '—');

/** Guide rail entry (R-H19): a mono .label heading over plain content, hairline above. */
function entry(key: string, id: string, label: string, body: ReactNode): ReactElement {
  return h('section', { key, className: 'ov-entry agents-entry', 'aria-labelledby': id },
    h('h3', { id, className: 'ov-label ov-caps' }, label), body);
}

export function AgentsView(p: AgentsViewProps): ReactElement {
  const out: ReactNode[] = [
    h('h2', { key: 't', id: 'agents-heading', className: 'page-title' }, 'Workers'),
  ];

  out.push(entry('arch', 'agents-architect', 'Architect',
    p.leadership ?? (p.architects === null
      ? h('p', { className: 'ov-muted' }, p.failure ? 'Architect lease unavailable.' : 'Loading…')
      : p.architects.length === 0
        ? h('p', { className: 'ov-muted' }, 'No architect lease reported.')
        : p.architects.map((a) => {
            const c = architectCopy(a, p.now);
            return h('div', { key: a.projectId, className: 'architect-row' },
              h('strong', null, `${c.holder} · ${c.epochLabel}`),
              h('span', { className: 'ov-muted' }, a.projectId),
              h('span', { className: c.className === 'state-done' ? 'ok' : c.className === 'state-waiting' ? 'wait' : 'ov-muted' }, c.status));
          }))));

  const sup = p.supervision;
  let workers: ReactNode;
  let incidents: ReactNode;
  if (p.supervisionUnavailable) {
    workers = incidents = h('p', { className: 'ov-muted' }, 'Worker supervision is not available on this controller.');
  } else if (sup === null) {
    workers = incidents = p.failure
      ? h('div', { role: 'status' }, h('p', null, p.failure.message),
          p.failure.retryable && p.onRetry ? h('button', { className: 'btn btn-secondary', type: 'button', onClick: p.onRetry }, 'Retry') : null)
      : h('p', { className: 'ov-muted', role: 'status' }, 'Loading…');
  } else {
    workers = sup.running.length === 0
      ? h('p', { className: 'ov-muted' }, 'No workers running.')
      : table('Running workers', ['Task', 'Role', 'Model', 'Elapsed', 'Last activity'],
          workerRows(sup.running, p.agents ?? []).map((r) => h('tr', { key: `${r.taskId}:${r.attempt}` },
            h('td', { 'data-label': 'Task', className: 'task-id' }, taskLink(r.taskId, p.onOpenTask),
              r.attempt > 1 ? h('span', { className: 'ov-muted' }, ` · attempt ${r.attempt}`) : null),
            h('td', { 'data-label': 'Role' }, capital(r.role)),
            h('td', { 'data-label': 'Model', className: 'agents-model' }, text(r.model)),
            h('td', { 'data-label': 'Elapsed', className: 'task-attempt' }, elapsedLabel(r.startedAt, p.now)),
            h('td', { 'data-label': 'Last activity' }, when(r.lastActivityAt, p.now), h('span', { className: 'ov-muted' }, ` · ${idleLabel(r.idleMs)}`)))));
    const shown = incidentsOf(sup.recent);
    incidents = shown.length === 0
      ? h('p', { className: 'ov-muted' }, 'No recent stalls, crashes or escalations.')
      : table('Recent incidents', ['Kind', 'Task', 'Time', 'Reason'],
          shown.map((r) => h('tr', { key: r.id },
            h('td', { 'data-label': 'Kind', className: r.kind === 'attempt-stalled' ? 'wait' : 'fail' }, incidentLabel(r.kind)),
            h('td', { 'data-label': 'Task', className: 'task-id' }, taskLink(r.taskId, p.onOpenTask)),
            h('td', { 'data-label': 'Time' }, when(r.at, p.now)),
            h('td', { 'data-label': 'Reason', className: 'agents-reason' }, text(r.reason && describeReasonText(r.reason))))));
  }
  out.push(entry('run', 'agents-running', 'Running workers', workers));
  if (p.registry) out.push(h('div', { key: 'registry' }, p.registry));
  if (p.history) out.push(h('div', { key: 'hist' }, p.history));
  out.push(entry('inc', 'agents-incidents', 'Recent stalls, crashes and escalations', incidents));
  return h('section', { className: 'agents-page', 'aria-labelledby': 'agents-heading' }, out);
}
