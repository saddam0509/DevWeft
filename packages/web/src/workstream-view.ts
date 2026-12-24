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
import { StatusBadge } from './state-chip.ts';
import { describeReasonText } from './failure-reason.ts';
import { btnClass } from './primitives-view.ts';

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
    metrics.map((m) => onDrill
      ? h('button', {
          key: m.key,
          type: 'button',
          className: `ov-stat ov-stat-${m.key} br-glass`,
          'aria-label': `${m.label}: ${m.value === null ? 'unknown' : m.display}`,
          onClick: () => onDrill(m.drillState),
        }, h('span', { className: 'ov-label' }, m.label), h('strong', { className: 'ov-value' }, m.display))
      : h('div', {
          key: m.key,
          className: `ov-stat ov-stat-${m.key} br-glass`,
        }, h('span', { className: 'ov-label' }, m.label), h('strong', { className: 'ov-value' }, m.display))));
}

/** 14-day integrations as one bar per day (U02); SVG attributes, so no inline style. */
export function TrendBars({ trend }: { trend: ReadonlyArray<{ day: string; count: number }> }): ReactElement {
  const total = trend.reduce((sum, t) => sum + t.count, 0);
  const max = Math.max(1, ...trend.map((t) => t.count));
  const summary = `${trend.length} day${trend.length === 1 ? '' : 's'}, ${total} integration${total === 1 ? '' : 's'}`;
  // No bars to compare: one quiet line instead of a strip of empty baselines.
  if (total === 0) return h('p', { className: 'ov-label ov-trend-empty' }, `No integrations in the last ${trend.length} day${trend.length === 1 ? '' : 's'}`);
  return h('figure', { className: 'ov-trend' },
    h('svg', {
      className: 'ov-trend-bars', role: 'img', 'aria-label': `Integrations trend: ${summary}`,
      viewBox: `0 0 ${Math.max(1, trend.length) * 10} 32`, preserveAspectRatio: 'none',
    }, trend.map((t, i) => {
      // Empty days keep a 1-unit baseline so every day is visible.
      const height = t.count === 0 ? 1 : Math.max(3, (t.count / max) * 32);
      return h('rect', { key: t.day, x: i * 10 + 1, y: 32 - height, width: 8, height, rx: 1, className: t.count === 0 ? 'ov-bar-empty' : 'ov-bar' },
        h('title', null, `${t.day}: ${t.count}`));
    })),
    h('figcaption', { className: 'ov-label' }, summary));
}

export function DependencyFlow({ stages, onDrill }: {
  stages: readonly FlowStage[];
  onDrill?: (state: string) => void;
}): ReactElement {
  const nodes: ReactElement[] = [];
  stages.forEach((s) => {
    const accessible = `${s.label}: ${s.value === null ? 'unknown' : `${s.value} task${s.value === 1 ? '' : 's'}`}`;
    if (s.value === null || !onDrill) {
      // Unknown stage (or no drill): plain text — never a disabled button
      // masquerading as a control (3.13). Counts carry the accessible name.
      nodes.push(h('span', {
        key: s.key,
        className: s.active ? 'ov-node ov-node-active' : 'ov-node',
        'aria-current': s.active ? 'step' : undefined,
        role: 'group',
        'aria-label': accessible,
      }, s.label));
    } else {
      nodes.push(h('button', {
        key: s.key,
        type: 'button',
        className: s.active ? 'ov-node ov-node-active' : 'ov-node',
        'aria-current': s.active ? 'step' : undefined,
        'aria-label': accessible,
        onClick: () => onDrill(s.drillState),
      }, s.label));
    }
  });
  // R-H20: edges dash-flow ONLY while Implement work is really
  // running (leased/running > 0 surfaces as the active stage).
  const implementLive = stages.some((s) => s.key === 'implement' && s.active);
  return h('div', { className: 'ov-panel br-glass', role: 'group', 'aria-labelledby': 'ov-flow-heading' },
    h('h3', { id: 'ov-flow-heading', className: 'ov-label ov-caps' }, 'Dependency flow'),
    h('div', { className: implementLive ? 'ov-flow br-flow-live' : 'ov-flow' }, nodes),
    h('p', { className: 'ov-flow-state ov-muted' },
      stages.some((s) => s.active) ? `${stages.find((s) => s.active)!.label} in progress` : 'Nothing in progress'));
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
  // WUX-49: no Owner column when no listed task has one.
  const hasOwner = rows.some((task) => task.owner);
  return h('div', { className: 'ov-workstream' },
    h('table', { className: 'ov-table br-row-in', 'aria-label': `Recent tasks in ${projectId}` },
      h('thead', null, h('tr', null,
        h('th', { scope: 'col' }, 'Task'),
        h('th', { scope: 'col' }, 'State'),
        hasOwner ? h('th', { scope: 'col' }, 'Owner') : null,
      )),
      h('tbody', null, rows.map((task) => h('tr', { key: task.id },
        h('td', { className: 'ov-task', title: `${task.id} · ${taskTitle(task)}` },
          h('button', {
            type: 'button',
            className: 'ov-task-link',
            'aria-label': `Open task ${task.id}`,
            onClick: () => onOpenTask(task.id),
          }, h('span', { className: 'ov-task-id' }, task.id), `\u00a0· ${taskTitle(task)}`)),
        h('td', null, h(StatusBadge, { state: task.status, blockedReason: task.blockedReason ?? null })),
        hasOwner ? h('td', { className: 'ov-owner' }, task.owner
          ? task.owner
          : h('span', { className: 'ov-muted', 'aria-label': 'no owner' }, '—')) : null,
      ))),
    ),
    onViewAll
      ? h('button', { type: 'button', className: btnClass('secondary'), onClick: onViewAll }, `View all ${total} task${total === 1 ? '' : 's'}`)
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
      h('span', null, describeReasonText(e.reason)),
    ))));
}

export function OverviewRail({
  attention,
  architect,
  recovery,
  providers,
  registered = [],
  routerReady = null,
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
  /** Registered endpoints from `GET /v1/providers` (not accounts): id and enabled flag. */
  registered?: ReadonlyArray<{ id: string; enabled: boolean }>;
  /** Ready free-router sources, or null when the router is off or unknown. */
  routerReady?: number | null;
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
            // R-H20: tinted chips — tone class carries tint/border;
            // the §03 symbol leads the count text.
            className: `ov-chip ov-tone-${item.tone} br-chip br-state-${item.tone === 'rev' ? 'review' : item.tone === 'wait' ? 'waiting' : 'failed'}`,
            disabled: !onDrill,
            onClick: () => onDrill?.(item.drillState),
          },
          h('span', { className: 'br-symbol', 'aria-hidden': 'true' },
            item.tone === 'rev' ? '?' : item.tone === 'wait' ? '!' : 'x'),
          ' ',
          item.chip),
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
  const teLine = h('li', { key: 'te', className: 'ov-muted ov-te-line' },
    h('span', null,
      te.length > 0
        ? `TokenEconomizer · ${teSessions} session${teSessions === 1 ? '' : 's'} measured`
        : 'TokenEconomizer · not reporting'),
    te.length === 0 && onOpenSetupPlugins
      ? h('button', { type: 'button', className: btnClass('secondary'), onClick: onOpenSetupPlugins }, 'Set up')
      : null);

  return h('aside', { className: 'ov-rail br-glass', 'aria-label': 'Needs attention, architect and providers' },
    ...needs,
    entry('arch', 'Current architect', ...lease),
    entry('rec', 'Next recovery', ...(recovery === null
      ? [h('p', { key: 'n', className: 'ov-muted' }, 'No recovery pending')]
      : [h('p', { key: 'p', className: 'ov-strong' }, `${recovery.provider} · ${clock(recovery.at)}`), h('p', { key: 'w', className: 'ov-tone-wait br-state-waiting' }, h('span', { className: 'br-symbol', 'aria-hidden': 'true' }, '!'), ' Quota waiting')])),
    entry('prov', 'Providers', h('ul', { className: 'ov-providers' },
      providers.length === 0 && registered.length === 0 && !(routerReady !== null && routerReady > 0) ? h('li', { key: 'none', className: 'ov-muted' }, 'No providers connected yet') : null,
      routerReady !== null && routerReady > 0
        ? h('li', { key: 'router' }, h('span', null, 'Free router'), ' ', h('span', { className: 'ov-tone-ok' }, `${routerReady} source${routerReady === 1 ? '' : 's'} ready`))
        : null,
      ...registered.filter((r) => !providers.some((p) => p.id === r.id)).map((r) =>
        h('li', { key: `reg-${r.id}` }, h('span', null, r.id), ' ', h('span', { className: r.enabled ? 'ov-tone-ok' : 'ov-tone-idle' }, r.enabled ? 'enabled' : 'disabled'))),
      ...providers.map((p) => {
        const s = providerStatus(p);
        return h('li', { key: p.id }, h('span', null, p.id), ' ', h('span', { className: `ov-tone-${s.tone}` }, s.label));
      }),
      teLine)),
  );
}
