// Projects page view (R-H06, DESIGN §06): registered projects with
// task counts and a Switch control. JSX-free so node --test can
// server-render it; every value is inert React text.
import { createElement, type ReactElement, type ReactNode } from 'react';
import type { FailureState } from './failure.ts';
import { middleTruncatePath, type ProjectRow } from './projects-model.ts';
import { absoluteTime, relativeTime } from './time.ts';
import { tildePath } from './settings.ts';
import { statusToneOf } from './status-tone.ts';
import { PageHeader, RowMenu, EmptyStateView, btnClass } from './primitives-view.ts';

const h = createElement;

export interface ProjectsViewProps {
  rows: readonly ProjectRow[] | null;
  failure: FailureState | null;
  onRetry?: () => void;
  onSwitch?: (id: string) => void;
  onOpen?: (id: string) => void;
  onRegisterProject?: () => void;
  registerDisabledReason?: string | null;
  openMenuId?: string | null;
  onToggleMenu?: (id: string | null) => void;
}

function head(props: ProjectsViewProps): ReactNode[] {
  const children: ReactNode[] = [
    h(PageHeader, {
      key: 'header',
      id: 'projects-heading',
      level: 1,
      title: 'Projects',
      primary: props.onRegisterProject
        ? {
            label: 'Open / register project',
            onClick: () => props.onRegisterProject?.(),
            disabled: props.registerDisabledReason != null,
            title: props.registerDisabledReason ?? undefined,
          }
        : null,
    }),
  ];
  if (props.registerDisabledReason != null) {
    children.push(h('span', { key: 'reg-reason', className: 'note', role: 'note' }, props.registerDisabledReason));
  }
  return children;
}

function registered(value: string | null): ReactNode {
  const abs = absoluteTime(value);
  if (abs === '') return '—';
  return h('time', { dateTime: new Date(value as string).toISOString(), title: abs }, relativeTime(value));
}

/**
 * Tasks cell: a compact segmented bar — one segment per non-zero state,
 * width by share, state colour via the existing `--state-*` tokens — plus a
 * short accessible label (`aria-label` like "9 tasks: 2 done, 5 blocked, 2
 * ready"). The existing `summarizeTasks` counts stay the source of numbers.
 */
function taskCounts(tasks: ProjectRow['tasks']): ReactNode {
  if (tasks === null) return '—';
  const counts = tasks.counts ?? [];
  const label = counts.length === 0
    ? `${tasks.total} tasks`
    : `${tasks.total} tasks: ${counts.map((c) => `${c.count} ${statusToneOf(c.status).label.toLowerCase()}`).join(', ')}`;
  return h('div', { className: 'project-tasks-bar', role: 'img', 'aria-label': label, title: label },
    h('strong', { className: 'project-tasks-total' }, String(tasks.total)),
    tasks.total === 0 ? null : h('span', { className: 'project-tasks-track' },
      counts.map((c) => {
        const tone = statusToneOf(c.status).tone;
        return h('span', {
          key: c.status,
          className: 'project-tasks-segment',
          // The done token is named for the state, not the "verified" tone.
          style: { width: `${(c.count / tasks.total) * 100}%`, backgroundColor: `var(--state-${tone === 'verified' ? 'done' : tone})` },
        });
      })));
}

export function ProjectsView(props: ProjectsViewProps): ReactElement {
  const { rows, failure, onRetry, onSwitch, onOpen } = props;
  const children: ReactNode[] = head(props);
  if (failure) {
    children.push(h('div', { key: 'f', className: 'panel', role: 'status', 'aria-label': 'Request state' },
      h('p', null, failure.message),
      failure.retryable && onRetry ? h('button', { type: 'button', className: btnClass('secondary'), onClick: onRetry }, 'Retry') : null));
  } else if (rows === null) {
    children.push(h('p', { key: 'l', className: 'note', role: 'status' }, 'Loading projects…'));
  } else if (rows.length === 0) {
    children.push(h(EmptyStateView, {
      key: 'n',
      message: 'No projects yet',
      hint: 'Click "Open / register project" above to browse local folders for an existing Git or OpenSpec repo.',
    }));
  } else {
    // Row click selects the project too (the Switch button stays the keyboard path);
    // the row's Open control opens the project detail (R-N03).
    const body = rows.map((r) => h('tr', { key: r.id, className: r.active ? 'project-row project-row-active' : 'project-row', onClick: r.active ? undefined : () => onSwitch?.(r.id) },
      h('td', { 'data-label': 'Project', className: 'task-id' },
        h('button', { type: 'button', className: btnClass('ghost'), 'aria-label': `Open project ${r.id}`, onClick: (e: { stopPropagation: () => void }) => { e.stopPropagation(); onOpen?.(r.id); } }, r.id)),
      h('td', { 'data-label': 'Status', className: r.active ? 'ok' : 'ov-muted' }, r.active ? 'Active' : '—'),
      h('td', { 'data-label': 'Repository', className: 'project-path gp-path', title: r.repositoryPath }, middleTruncatePath(tildePath(r.repositoryPath), 30)),
      h('td', { 'data-label': 'Target branch' }, r.targetBranch),
      h('td', { 'data-label': 'Tasks', className: 'project-tasks' }, taskCounts(r.tasks)),
      h('td', { 'data-label': 'Registered' }, registered(r.createdAt)),
      h('td', { 'data-label': 'Action' },
        r.active
          ? h('span', { className: 'ov-muted' }, 'Selected')
          : h(RowMenu, {
              label: `More actions for project ${r.id}`,
              open: (props.openMenuId ?? null) === r.id,
              items: [{ label: `Switch to project ${r.id}`, onSelect: () => onSwitch?.(r.id) }],
              onToggle: () => props.onToggleMenu?.((props.openMenuId ?? null) === r.id ? null : r.id),
              onClose: () => props.onToggleMenu?.(null),
            }))));
    children.push(h('div', { key: 'tw', className: 'tasks-table-wrap' },
      h('table', { className: 'gb-table projects-table' },
        h('thead', null, h('tr', null, ['Project', 'Status', 'Repository path', 'Target branch', 'Tasks', 'Registered', ''].map((c, i) => h('th', { key: i, scope: 'col' }, c)))),
        h('tbody', null, body))));
  }
  return h('section', { className: 'projects-page', 'aria-labelledby': 'projects-heading' }, children);
}
