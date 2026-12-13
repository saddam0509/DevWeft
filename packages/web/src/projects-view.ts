// Projects page view (R-H06, DESIGN §06): registered projects with
// task counts and a Switch control. JSX-free so node --test can
// server-render it; every value is inert React text.
import { createElement, type ReactElement, type ReactNode } from 'react';
import type { FailureState } from './failure.ts';
import type { ProjectRow } from './projects-model.ts';
import { absoluteTime, relativeTime } from './time.ts';

const h = createElement;

export interface ProjectsViewProps {
  rows: readonly ProjectRow[] | null;
  failure: FailureState | null;
  onRetry?: () => void;
  onSwitch?: (id: string) => void;
}

function head(): ReactNode[] {
  return [
    h('p', { key: 'e', className: 'overview-eyebrow' }, 'Workspace / Projects'),
    h('h2', { key: 't', id: 'projects-heading', className: 'page-title' }, 'Projects'),
  ];
}

function registered(value: string | null): ReactNode {
  const abs = absoluteTime(value);
  if (abs === '') return '—';
  return h('time', { dateTime: new Date(value as string).toISOString(), title: abs }, relativeTime(value));
}

export function ProjectsView({ rows, failure, onRetry, onSwitch }: ProjectsViewProps): ReactElement {
  const children: ReactNode[] = head();
  if (failure) {
    children.push(h('div', { key: 'f', className: 'panel', role: 'status', 'aria-label': 'Request state' },
      h('p', null, failure.message),
      failure.retryable && onRetry ? h('button', { type: 'button', onClick: onRetry }, 'Retry') : null));
  } else if (rows === null) {
    children.push(h('p', { key: 'l', className: 'note', role: 'status' }, 'Loading projects…'));
  } else if (rows.length === 0) {
    children.push(h('div', { key: 'n', className: 'empty-state', role: 'status' },
      h('p', null, 'No projects yet'),
      h('p', { className: 'note' }, 'Register one with “Add project…” in the project switcher, or ', h('code', null, 'devweft project add <name> <path>'), '.')));
  } else {
    const body = rows.map((r) => h('tr', { key: r.id, className: 'project-row' },
      h('td', { 'data-label': 'Project', className: 'task-id' }, r.id,
        r.active ? h('span', { className: 'project-active state-chip state-done' }, 'Active') : null),
      h('td', { 'data-label': 'Repository', className: 'project-path' }, r.repositoryPath),
      h('td', { 'data-label': 'Target branch' }, r.targetBranch),
      h('td', { 'data-label': 'Tasks' },
        r.tasks === null ? '—' : [String(r.tasks.total), r.tasks.summary ? ` (${r.tasks.summary})` : '']),
      h('td', { 'data-label': 'Registered' }, registered(r.createdAt)),
      h('td', { 'data-label': 'Action' },
        r.active
          ? h('span', { className: 'note' }, 'Selected')
          : h('button', { type: 'button', onClick: () => onSwitch?.(r.id), 'aria-label': `Switch to project ${r.id}` }, 'Switch'))));
    children.push(h('div', { key: 'tw', className: 'tasks-table-wrap' },
      h('table', { className: 'tasks-table projects-table' },
        h('thead', null, h('tr', null, ['Project id', 'Repository path', 'Target branch', 'Tasks', 'Registered', ''].map((c, i) => h('th', { key: i, scope: 'col' }, c)))),
        h('tbody', null, body))));
  }
  return h('section', { className: 'projects-page', 'aria-labelledby': 'projects-heading' }, children);
}
