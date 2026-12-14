// Overview body pieces (R-H17; brand guide §03 "Development overview"
// mock, DESIGN §06): three stat tiles, the dependency flow, the
// workstream table (Task | State | Owner, coloured-text state), the
// right rail (Needs attention, current architect, next recovery,
// providers) and recent activity. JSX-free so node --test can
// server-render them; every value is inert React text.
import { createElement, type ReactElement } from 'react';
import type { TaskSummary } from './api.ts';
import type { FailureState } from './failure.ts';
import {
  architectCopy,
  providerStatus,
  stateMeta,
  stateTone,
  type AttentionItem,
  type DashboardArchitect,
  type DashboardEscalation,
  type DashboardProvider,
  type FlowStage,
  type OverviewMetric,
  type Recovery,
  type TokenEconomizerRow,
} from './dashboard.ts';
import { taskTitle, workstreamRows } from './tasks-model.ts';

const h = createElement;
export const WORKSTREAM_LIMIT = 8;
export const ACTIVITY_LIMIT = 5;

/** Local wall-clock time, minutes precision ('' when unparseable). */
function clock(value: string | number): string {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function OverviewStats({ metrics, onDrill }: {
  metrics: readonly OverviewMetric[];
  onDrill?: (state: string) => void;
}): ReactElement {
  return h('div', { className: 'ov-stats', role: 'group', 'aria-label': 'Overview metrics' },
    metrics.map((m) => h('button', {
      key: m.key,
      type: 'button',
      className: `ov-stat ov-stat-${m.key}`,
      disabled: !onDrill,
      'aria-label': `${m.label}: ${m.value === null ? 'unknown' : m.display}`,
      onClick: () => onDrill?.(m.drillState),
    }, h('span', { className: 'ov-label' }, m.label), h('strong', { className: 'ov-value' }, m.display))));
}

export function DependencyFlow({ stages, onDrill }: {
  stages: readonly FlowStage[];
  onDrill?: (state: string) => void;
}): ReactElement {
  const nodes: ReactElement[] = [];
  stages.forEach((s, i) => {
    if (i > 0) nodes.push(h('span', { key: `e${i}`, className: 'ov-edge', 'aria-hidden': 'true' }, '→'));
    nodes.push(h('button', {
      key: s.key,
      type: 'button',
      className: s.active ? 'ov-node ov-node-active' : 'ov-node',
      disabled: !onDrill,
      'aria-current': s.active ? 'step' : undefined,
      'aria-label': `${s.label}: ${s.value === null ? 'unknown' : `${s.value} task${s.value === 1 ? '' : 's'}`}`,
      onClick: () => onDrill?.(s.drillState),
    }, s.label));
  });
  return h('div', { className: 'ov-panel', role: 'group', 'aria-labelledby': 'ov-flow-heading' },
    h('h3', { id: 'ov-flow-heading', className: 'ov-label ov-caps' }, 'Dependency flow'),
    h('div', { className: 'ov-flow' }, nodes));
}

export function WorkstreamTable({
  projectId,
  tasks,
  failure,
  onOpenTask,
  onViewAll,
}: {
  projectId: string;
  /** null while loading (or after a failure). */
  tasks: readonly TaskSummary[] | null;
  failure: FailureState | null;
  onOpenTask: (taskId: string) => void;
  onViewAll?: () => void;
}): ReactElement {
  const note = (text: string) => h('p', { className: 'ov-note', role: 'status' }, text);
  if (projectId === '') return note('Select or register a project to see its tasks.');
  if (failure) return note(failure.message);
  if (tasks === null) return note('Loading tasks…');
  if (tasks.length === 0) return note('No tasks in this project yet.');
  const { rows, total } = workstreamRows(tasks, WORKSTREAM_LIMIT);
  return h('div', { className: 'ov-workstream' },
    h('table', { className: 'ov-table', 'aria-label': `Recent tasks in ${projectId}` },
      h('thead', null, h('tr', null,
        h('th', { scope: 'col' }, 'Task'),
        h('th', { scope: 'col' }, 'State'),
        h('th', { scope: 'col' }, 'Owner'),
      )),
      h('tbody', null, rows.map((task) => h('tr', { key: task.id },
        h('td', { className: 'ov-task', title: `${task.id} · ${taskTitle(task)}` },
          h('button', {
            type: 'button',
            className: 'ov-task-link',
            'aria-label': `Open task ${task.id}`,
            onClick: () => onOpenTask(task.id),
          }, h('span', { className: 'ov-task-id' }, task.id), ` · ${taskTitle(task)}`)),
        h('td', null, h('span', { className: `ov-state ov-tone-${stateTone(task.status)}` }, stateMeta(task.status).label)),
        h('td', { className: 'ov-owner' }, task.owner
          ? task.owner
          : h('span', { className: 'ov-muted', 'aria-label': 'no owner' }, '—')),
      ))),
    ),
    onViewAll
      ? h('button', { type: 'button', className: 'ov-more', onClick: onViewAll }, `View all ${total} tasks`)
      : null,
  );
}

export function RecentActivity({ events, onOpenTask }: {
  events: readonly DashboardEscalation[];
  onOpenTask: (taskId: string) => void;
}): ReactElement | null {
  if (events.length === 0) return null;
  return h('div', { className: 'ov-activity', role: 'group', 'aria-labelledby': 'ov-activity-heading' },
    h('h3', { id: 'ov-activity-heading', className: 'ov-label' }, 'Recent activity'),
    h('ul', null, events.slice(0, ACTIVITY_LIMIT).map((e) => h('li', { key: `${e.taskId}-${e.at}` },
      h('time', { dateTime: e.at }, clock(e.at)),
      ' · ',
      h('button', { type: 'button', className: 'ov-task-link ov-task-id', onClick: () => onOpenTask(e.taskId) }, e.taskId),
      ' · ',
      h('span', null, e.reason),
    ))));
}

export function OverviewRail({
  attention,
  architect,
  recovery,
  providers,
  tokenEconomizer,
  now,
  onDrill,
  onOpenSetupPlugins,
}: {
  attention: readonly AttentionItem[];
  /** The selected project's lease (else the first reported), or null. */
  architect: DashboardArchitect | null;
  recovery: Recovery | null;
  providers: readonly DashboardProvider[];
  tokenEconomizer?: readonly TokenEconomizerRow[] | undefined;
  now: number;
  onDrill?: (state: string) => void;
  onOpenSetupPlugins?: () => void;
}): ReactElement {
  const entry = (key: string, label: string, ...body: Array<ReactElement | null>) =>
    h('div', { key, className: 'ov-entry' }, h('h3', { className: 'ov-label ov-caps' }, label), ...body);

  const needs = [
    h('h3', { key: 'needs', className: 'ov-rail-title' }, 'Needs attention'),
    ...(attention.length === 0
      ? [h('div', { key: 'none', className: 'ov-entry' }, h('p', { className: 'ov-muted' }, 'Nothing needs you right now.'))]
      : attention.map((item) => h('div', { key: item.key, className: 'ov-entry' },
          h('button', {
            type: 'button',
            className: `ov-chip ov-tone-${item.tone}`,
            disabled: !onDrill,
            onClick: () => onDrill?.(item.drillState),
          }, item.chip),
          h('p', null, item.text)))),
  ];

  let lease: ReactElement[];
  if (architect === null) {
    lease = [h('strong', { key: 'h' }, 'No architect lease'), h('p', { key: 's', className: 'ov-muted' }, 'Leadership is not configured for this project.')];
  } else {
    const copy = architectCopy(architect, now);
    const tone = copy.status === 'Live lease' ? 'ok' : copy.status === 'Lease expired' ? 'wait' : 'idle';
    lease = [h('strong', { key: 'h' }, `${copy.holder} · ${copy.epochLabel}`), h('p', { key: 's', className: `ov-tone-${tone}` }, copy.status)];
  }

  const te = tokenEconomizer ?? [];
  const teSessions = te.reduce((n, r) => n + r.sessions, 0);
  const teLine = h('li', { key: 'te', className: 'ov-muted' },
    te.length > 0
      ? `TokenEconomizer · ${teSessions} session${teSessions === 1 ? '' : 's'} measured`
      : 'TokenEconomizer · not reporting',
    te.length === 0 && onOpenSetupPlugins
      ? h('button', { type: 'button', className: 'ov-more ov-inline', onClick: onOpenSetupPlugins }, 'Set up')
      : null);

  return h('aside', { className: 'ov-rail', 'aria-label': 'Needs attention, architect and providers' },
    ...needs,
    entry('arch', 'Current architect', ...lease),
    entry('rec', 'Next recovery', ...(recovery === null
      ? [h('p', { key: 'n', className: 'ov-muted' }, 'No recovery pending')]
      : [h('p', { key: 'p', className: 'ov-strong' }, `${recovery.provider} · ${clock(recovery.at)}`), h('p', { key: 'w', className: 'ov-tone-wait' }, 'Quota waiting')])),
    entry('prov', 'Providers', h('ul', { className: 'ov-providers' },
      providers.length === 0 ? h('li', { key: 'none', className: 'ov-muted' }, 'No providers reported') : null,
      ...providers.map((p) => {
        const s = providerStatus(p);
        return h('li', { key: p.id }, h('span', null, p.id), ' ', h('span', { className: `ov-tone-${s.tone}` }, s.label));
      }),
      teLine)),
  );
}
