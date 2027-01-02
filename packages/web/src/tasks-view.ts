// Tasks view markup (M9-01 correction 1): a desktop table (id,
// title, state chip, owner, attempt, relative age) with state
// filter chips carrying counts and a search field; on phones the
// same `<table>` restyles into cards via CSS (no dual markup — the
// About-licences pattern). Clicking a row (or the id/title text link)
// opens a right-side sheet: a modal dialog with a lifecycle
// timeline, the diff (existing DiffViewer shapes), evidence, and
// actions. JSX-free like plugins-view.ts so `node --test` can
// server-render it; the container (fetch, sheet state, SSE lifecycle
// events) lives in main.tsx and `tasks-sheet.tsx`.
//
// "No boxes inside boxes": ids and titles are plain text links; chips
// exist only for state, model and role.
import { Fragment, createElement, type ReactElement, type ReactNode } from 'react';
import { Ban, CheckSquare, FlaskConical, Search, Target, Waypoints, type LucideIcon } from 'lucide-react';

const CONTRACT_ICONS: Record<string, LucideIcon> = { objective: Target, acceptance: CheckSquare, scopeIn: Waypoints, scopeOut: Ban, tests: FlaskConical };
import type { DiffSource, TaskDetail, TaskSummary, StoredEventView } from './api.ts';
import { TONE_ICONS } from './state-chip.ts';
import {
  STANDALONE_WARNING,
  contractSections,
  diffSourceLabel,
  filterTasks,
  stateFacets,
  taskActions,
  taskAgeSource,
  taskAttemptLabel,
  taskChangeLabel,
  taskIsStandalone,
  taskModel,
  taskRole,
  taskTimeline,
  taskTitle,
  type StateFilter,
  type LifecycleActionName,
} from './tasks-model.ts';
import { StateChip } from './state-chip.ts';
import { Pager, type PagerPageSize } from './pager.ts';
import { statusToneOf } from './status-tone.ts';
import { relativeTime, absoluteTime } from './time.ts';
import { LearningPanel } from './learning-view.ts';
import { failedCheckIdFromEvents, type LearningAidsView, type LearningExplanationView } from './learning.ts';
import { ActivityTimeline } from './activity-timeline.ts';
import { RowMenu, btnClass } from './primitives-view.ts';

const h = createElement;

export interface TasksViewProps {
  tasks: readonly TaskSummary[];
  filter: StateFilter;
  query: string;
  now?: number;
  onFilterChange?: (filter: StateFilter) => void;
  onQueryChange?: (query: string) => void;
  onOpenTask: (task: TaskSummary) => void;
  onResetFilters?: () => void;
  /** Opens the New-task dialog (M11-04); absent ⇒ no create control. */
  onNewTask?: () => void;
  /**
   * R-N01 (f7d3b67e): row ⋯ menu — session scopes for the disabled
   * states, the open-menu task id (one open at a time, owned by
   * main.tsx), and the action callbacks. Absent ⇒ no menu column.
   */
  scopes?: readonly string[];
  openMenuTaskId?: string | null;
  onToggleMenu?: (task: TaskSummary) => void;
  /** Close whichever row menu is open (Esc, outside click, scroll, or after an item ran). */
  onCloseMenu?: () => void;
  onTaskCommand?: (task: TaskSummary, action: LifecycleActionName) => void;
  onEditTask?: (task: TaskSummary) => void;
  /**
   * Server paging (web-ui-consistency 2.6/UF-05): filtered total before
   * slicing + page state owned by the container. Absent ⇒ no pager
   * (tests/fixtures render the loaded slice only).
   */
  total?: number;
  page?: number;
  pageSize?: PagerPageSize;
  onPageChange?: (page: number) => void;
  onPageSizeChange?: (size: PagerPageSize) => void;
  pagerBusy?: boolean;
  /**
   * When the container fetches server-filtered pages, `tasks` is
   * already the filtered slice and its facet counts are page-local, so
   * the view must not re-apply the client filter or derive chips from
   * the slice. The dashboard/palette counts stay owned by their own
   * unfiltered loads.
   */
  serverFiltered?: boolean;
}

const REVIEW_PREFIX = /^Reviewer requested:\s*/;

/** Acceptance checklist plus the reviewer's requests as their own list: a request is review history, not a criterion to tick (NEW-6). */
export function acceptanceBlock(lines: readonly string[], verified: boolean): ReactNode {
  const criteria = lines.filter((l) => !REVIEW_PREFIX.test(l));
  const requests = lines.filter((l) => REVIEW_PREFIX.test(l)).map((l) => l.replace(REVIEW_PREFIX, ''));
  return h(Fragment, null,
    criteria.length > 0 ? h('ul', { className: verified ? 'contract-checklist is-met' : 'contract-checklist', 'aria-label': verified ? 'Acceptance criteria (verified)' : 'Acceptance criteria (not yet verified)' }, criteria.map((l, i) => h('li', { key: i }, l))) : null,
    requests.length > 0 ? h('div', { className: 'contract-requests' },
      h('h5', null, requests.length === 1 ? 'Review request' : `Review requests (${requests.length}, newest last)`),
      h('ol', null, requests.map((l, i) => h('li', { key: i }, l)))) : null);
}

/** How many request-changes or retry rounds an id carries (`-r<N>` steps). */
export function followUpRound(id: string): number {
  return (id.match(/-r\d+(?=-|$)/g) ?? []).length;
}

export function TasksView({
  tasks, filter, query, now, onFilterChange, onQueryChange, onOpenTask, onResetFilters, onNewTask,
  scopes, openMenuTaskId, onToggleMenu, onCloseMenu, onTaskCommand, onEditTask,
  total, page, pageSize, onPageChange, onPageSizeChange, pagerBusy, serverFiltered,
}: TasksViewProps): ReactElement {
  const facets = serverFiltered === true ? [] : stateFacets(tasks);
  const visible = serverFiltered === true ? tasks : filterTasks(tasks, filter, query);
  const stamp = now ?? Date.now();
  // WUX-49: hide the Owner column entirely when no rendered task has an owner.
  const hasOwner = visible.some((task) => task.owner);

  const chip = (value: StateFilter, label: string, count: number): ReactElement => {
    // R-H20: tinted filter chips carry a lucide icon (§03 tone icon set,
    // same as StatusBadge) + tone class ("All" has no status, so no icon
    // — it stays the quiet control).
    const tone = value === 'all' ? null : statusToneOf(value);
    return h(
      'button',
      {
        key: value,
        type: 'button',
        className: tone ? `filter-chip br-chip br-state-${tone.tone}` : 'filter-chip',
        'aria-pressed': filter === value ? 'true' : 'false',
        onClick: () => onFilterChange?.(value),
      },
      tone ? h(TONE_ICONS[tone.tone] as never, { size: 12, 'aria-hidden': 'true', className: tone.tone === 'running' ? 'badge-icon badge-pulse' : 'badge-icon', strokeWidth: 2.25 }) : null,
      h('span', null, label),
      h('span', { className: 'filter-count counter' }, String(count)),
    );
  };

  const ageCell = (task: TaskSummary): ReactNode => {
    const source = taskAgeSource(task);
    const absolute = absoluteTime(source);
    return h(
      'time',
      {
        dateTime: absolute === '' ? undefined : new Date(source as string | number).toISOString(),
        title: absolute || undefined,
        'aria-label': absolute || undefined,
        className: 'task-age',
      },
      relativeTime(source, stamp),
    );
  };

  // R-N01: row ⋯ menu (one open at a time, owned by main.tsx). Esc
  // closes it and refocuses the button — wired here via onKeyDown on
  // the menu container; main.tsx restores focus on close.
  // The change name is the same on most rows; truncate it and keep the distinguishing `tasks.md#<line>` visible.
  const changeCell = (label: string): ReactNode => {
    const at = label.lastIndexOf(' · ');
    if (at < 0) return h('span', { className: 'task-change-text' }, label);
    return h('span', { className: 'task-change-split' }, h('span', { className: 'task-change-text' }, label.slice(0, at)), label.slice(at));
  };

  const menuCell = (task: TaskSummary): ReactNode => {
    const actions = taskActions(task.status, scopes ?? [], { ...(task.attempt === undefined ? {} : { attempt: task.attempt }), blockedReason: task.blockedReason ?? null });
    const open = openMenuTaskId === task.id;
    // The shared RowMenu floats (fixed) over the table: an in-cell menu was clipped by the table's scroll box.
    return h(
      'td',
      { 'data-label': 'Actions', className: 'lc-menu-cell' },
      h(RowMenu, {
        label: `More actions for ${task.id}`,
        open,
        items: actions.map((a) => ({
          label: a.label,
          disabled: a.disabled === true,
          ...(a.disabledReason === undefined ? {} : { reason: a.disabledReason }),
          destructive: a.destructive === true,
          onSelect: () => { if (a.action === 'edit') onEditTask?.(task); else onTaskCommand?.(task, a.action); },
        })),
        onToggle: () => onToggleMenu?.(task),
        onClose: () => onCloseMenu?.(),
      }),
    );
  };

  const rows = visible.map((task) =>
    h(
      'tr',
      { key: task.id, className: 'task-row', onClick: () => onOpenTask(task) },
      h(
        'td',
        { 'data-label': 'ID', className: 'task-id' },
        h(
          'button',
          {
            type: 'button',
            className: btnClass('ghost'),
            'aria-label': `Open task ${task.id}`,
            title: task.id,
            onClick: (e: React.MouseEvent) => { e.stopPropagation(); onOpenTask(task); },
          },
          h('span', { className: 'task-id-text' }, task.id),
        ),
      ),
      // Follow-ups share the title and a truncated id; the round tells them apart (NEW-4).
      h('td', { 'data-label': 'Title', className: 'task-title', title: taskTitle(task) },
        followUpRound(task.id) > 0 ? h('span', { className: 'task-round', title: `Follow-up ${followUpRound(task.id)} of the original task` }, `↻${followUpRound(task.id)}`) : null,
        taskTitle(task)),
      // OpenSpec link (R-U03b): `<change>#<line>`; legacy standalone
      // rows carry the warning instead of a link.
      h(
        'td',
        { 'data-label': 'Change', title: taskChangeLabel(task) || undefined },
        taskChangeLabel(task)
          ? changeCell(taskChangeLabel(task) as string)
          : h('span', { className: 'change-warning', title: STANDALONE_WARNING, 'aria-label': STANDALONE_WARNING }, 'standalone'),
      ),
      h('td', { 'data-label': 'State' }, h(StateChip, { state: task.status, blockedReason: task.blockedReason ?? null })),
      hasOwner ? h(
        'td',
        { 'data-label': 'Owner' },
        task.owner
          ? task.owner
          : h('span', { className: 'cell-empty', 'aria-label': 'no owner' }, '—'),
      ) : null,
      h('td', { 'data-label': 'Attempt', className: 'task-attempt' }, taskAttemptLabel(task)),
      h('td', { 'data-label': 'Updated' }, ageCell(task)),
      scopes !== undefined && onToggleMenu ? menuCell(task) : null,
    ),
  );

  // R-H18: no separate status legend — the State column names every
  // row's state with icon and label (DW-021, never colour alone).
  const children: ReactNode[] = [
    h('h1', { key: 'title', id: 'tasks-heading', className: 'page-title' }, 'Tasks'),
    h('p', { key: 'lede', className: 'page-lede' }, 'Every task in this project with its state, attempt and last update. Open one for its contract, changes and activity.'),
    h(
      'div',
      { key: 'toolbar', className: 'tasks-toolbar' },
      h(
        'div',
        { key: 'chips', className: 'filter-chips', role: 'group', 'aria-label': 'Filter by state' },
        chip('all', 'All', serverFiltered === true ? (total ?? tasks.length) : tasks.length),
        ...facets.map((f) => chip(f.state, f.label, f.count)),
      ),
      h(
        'div',
        { key: 'search', className: 'tasks-search' },
        h(Search, { size: 15, 'aria-hidden': 'true' }),
        h('input', {
          type: 'search',
          'aria-label': 'Search tasks',
          placeholder: 'Search id, title, owner…',
          value: query,
          onChange: (e: React.ChangeEvent<HTMLInputElement>) => onQueryChange?.(e.target.value),
        }),
      ),
      // M11-04: the New-task entry point lives in the toolbar so it is
      // reachable alongside the filters (and in the empty state below).
      onNewTask
        ? h('button', { key: 'new-task', type: 'button', className: btnClass('primary'), onClick: onNewTask }, 'New task')
        : null,
    ),
  ];

  if (visible.length === 0) {
    children.push(
      h(
        'div',
        { key: 'empty', className: 'empty-state', role: 'status' },
        // Past-end page (serverFiltered, total > 0): the pager below
        // carries the true total; this line says the page itself is empty.
        h('p', null, serverFiltered === true && (total ?? 0) > 0 ? 'No tasks on this page.' : 'No tasks match this filter and search.'),
        onResetFilters
          ? h('button', { key: 'reset', type: 'button', className: btnClass('secondary'), onClick: onResetFilters }, 'Clear search')
          : null,
      ),
    );
  } else {
    children.push(
      h(
        'div',
        { key: 'tablewrap', className: 'tasks-table-wrap' },
        h(
          'table',
          { className: 'tasks-table br-row-in' },
          h(
            'thead',
            null,
            h(
              'tr',
              null,
              h('th', { scope: 'col' }, 'ID'),
              h('th', { scope: 'col' }, 'Title'),
              h('th', { scope: 'col' }, 'Change'),
              h('th', { scope: 'col' }, 'State'),
              hasOwner ? h('th', { scope: 'col' }, 'Owner') : null,
              h('th', { scope: 'col' }, 'Attempt'),
              h('th', { scope: 'col' }, 'Updated'),
              scopes !== undefined && onToggleMenu ? h('th', { scope: 'col' }, h('span', { className: 'sr-only' }, 'Actions')) : null,
            ),
          ),
          h('tbody', null, rows),
        ),
      ),
    );
  }

  if (total !== undefined && page !== undefined && pageSize !== undefined && onPageChange !== undefined && onPageSizeChange !== undefined) {
    children.push(
      h(Pager, {
        key: 'pager',
        total,
        page,
        pageSize,
        busy: pagerBusy === true,
        onPageChange,
        onPageSizeChange,
      }),
    );
  }

  return h('section', { className: 'panel tasks-panel', 'aria-labelledby': 'tasks-heading' }, children);
}

export interface TaskSheetProps {
  task: TaskDetail;
  /** Recorded diff text ('' or null while loading/unknown). */
  diff: string | null;
  /** Rendered diff (the container's DiffViewer); falls back to raw text. */
  diffContent?: ReactNode;
  /** Lifecycle events for this task (evidence). */
  events: readonly StoredEventView[];
  now?: number;
  onClose?: () => void;
  /** Action buttons rendered by the container (approve/reject flows stay in main.tsx). */
  children?: ReactNode;
  /** M11-01 learning data; absent/off hides the embedded aids panel. */
  learningAids?: LearningAidsView | null;
  learningExplanations?: readonly LearningExplanationView[];
  gitAction?: string;
  failedCheckId?: string | null;
  /** R-H10: where the shown diff came from. */
  diffSource?: DiffSource | null;
  /** R-H13: the Conversation section (rendered after Task contract). */
  conversation?: ReactNode;
  /** R-N16: rendered contract Markdown with diagrams, when one is present. */
  diagramContent?: ReactNode;
  /** Task-page tab to render (web-premium-shell); 'all' renders every section. */
  tab?: 'all' | 'overview' | 'changes' | 'activity' | 'evidence';
}

/**
 * Right-side detail sheet: modal dialog (focus trapped by the
 * container's key handling, Escape closes, focus restored on close),
 * lifecycle timeline, diff, evidence, and the caller's actions.
 * All task text is inert.
 */
export function TaskSheet({ task, diff, diffContent, events, now, children, learningAids, learningExplanations, gitAction, failedCheckId, diffSource, conversation, diagramContent, tab = 'all' }: TaskSheetProps): ReactElement {
  const show = (t: 'overview' | 'changes' | 'activity' | 'evidence'): boolean => tab === 'all' || tab === t;
  const stamp = now ?? Date.now();
  const timeline = taskTimeline(task);
  const age = taskAgeSource(task);
  const absolute = absoluteTime(age);
  const attemptKnown = typeof task.attempt === 'number' && Number.isFinite(task.attempt);
  const contract = contractSections(task);
  const sourceLabel = diffSourceLabel(diffSource, task.branch);
  // Correction 2: the sheet holds the task's events, so the model can
  // come from the latest `attempt-launched` owner (the launched
  // model's identity) when neither the summary nor the API carries one.
  const model = taskModel(task, events);
  const role = taskRole(task);
  // R-H01 (DESIGN §06, OP-5/OP-6): review visibility. An
  // awaiting-review task is implemented, NOT verified; after a pass
  // the protected-branch merge is still the human's in Git.
  const reviewNote = task.status === 'awaiting-review'
    ? 'Implemented — a review pass is needed before this counts as verified.'
    // Controller verified states (reviewed/integrated/approved-merge)
    // carry the same sheet copy as the done/completed display aliases.
    : task.status === 'approved-merge'
      ? 'Verified and merged into your target branch.'
    : (task.status === 'done' || task.status === 'completed' || task.status === 'reviewed' || task.status === 'integrated')
      ? 'Verified locally. Nothing reaches your main branch until you press Merge into main (or merge with git yourself).'
      : null;
  const verified = ['done', 'completed', 'reviewed', 'integrated', 'approved-merge'].includes(task.status);
  const factFor = (label: string, value: string | null, chipClass: string): ReactNode => (
    value !== null
      ? h('span', { className: chipClass }, value)
      : h('span', { className: 'cell-empty', title: 'not assigned yet' }, '— ', h('span', { className: 'sr-only' }, `${label}: not assigned yet`))
  );

  return h(
    'div',
    { className: 'task-sections', 'data-tab': tab },
      show('overview') ? h(
        'dl',
        { className: 'sheet-facts' },
        h('div', { className: 'sheet-fact' },
          h('dt', null, 'Model'),
          h('dd', null, factFor('Model', model, 'model-chip'))),
        h('div', { className: 'sheet-fact' },
          h('dt', null, 'Role'),
          h('dd', null, factFor('Role', role, 'role-chip'))),
        h('div', { className: 'sheet-fact' },
          h('dt', null, 'Change'),
          h('dd', null, taskIsStandalone(task)
            ? h('span', { className: 'cell-empty', title: STANDALONE_WARNING, 'aria-label': STANDALONE_WARNING }, 'standalone')
            : h('span', { className: 'change-chip' }, taskChangeLabel(task)))),
      ) : null,
      show('overview') && taskIsStandalone(task)
        ? h('p', { className: 'change-warning', role: 'status' }, STANDALONE_WARNING)
        : null,
      show('overview') && reviewNote
        ? h('p', { className: 'review-note', role: 'status' }, reviewNote)
        : null,
      !show('evidence') ? null : h(
        'section',
        { className: 'sheet-section', 'aria-labelledby': 'task-sheet-timeline' },
        h('h3', { id: 'task-sheet-timeline' }, 'Lifecycle timeline'),
        h(
          'ol',
          { className: 'timeline' },
          timeline.map((step) =>
            h(
              'li',
              { key: step.key, className: step.current ? 'timeline-step is-current' : 'timeline-step' },
              h('span', { className: 'timeline-dot', 'aria-hidden': 'true' }),
              h('span', { className: 'timeline-label' }, step.label),
              step.detail === '' ? null : h('span', { className: 'timeline-detail' }, step.detail),
            ),
          ),
        ),
        // R-H10: the stray "1 · unknown" line was attempt + relativeTime(null);
        // each part now renders only when known.
        attemptKnown || age !== null
          ? h(
              'p',
              { className: 'sheet-meta' },
              attemptKnown ? `Attempt ${task.attempt}` : null,
              attemptKnown && age !== null ? ' · ' : null,
              age === null ? null : h('time', {
                dateTime: absolute === '' ? undefined : new Date(age as string | number).toISOString(),
                title: absolute || undefined,
              }, relativeTime(age, stamp)),
            )
          : null,
      ),
      !show('overview') ? null : contract.length === 0
        ? h('section', { className: 'sheet-section contract', 'aria-labelledby': 'task-sheet-contract' },
            h('h3', { id: 'task-sheet-contract' }, 'Task contract'),
            h('p', null, 'No contract recorded'))
        : h(
            'section',
            { className: 'sheet-section contract', 'aria-labelledby': 'task-sheet-contract' },
            h('h3', { id: 'task-sheet-contract' }, 'Task contract'),
            contract.map((c) =>
              h('div', { key: c.key, className: `contract-field contract-${c.key}` },
                h('h4', null, h(CONTRACT_ICONS[c.key] as never, { size: 14, 'aria-hidden': 'true', className: 'contract-icon' }), c.label),
                c.key === 'acceptance'
                  ? acceptanceBlock(c.lines, verified)
                  : c.lines.length === 1
                    ? h('p', null, c.lines[0])
                    : h('ul', null, c.lines.map((l, i) => h('li', { key: i }, l))))),
          ),
      show('activity') ? conversation ?? null : null,
      show('overview') && diagramContent
        ? h(
            'section',
            { className: 'sheet-section', 'aria-labelledby': 'task-sheet-diagram' },
            h('h3', { id: 'task-sheet-diagram' }, 'Diagram'),
            diagramContent,
          )
        : null,
      !show('changes') ? null : h(
        'section',
        { className: 'sheet-section', 'aria-labelledby': 'task-sheet-diff' },
        h('h3', { id: 'task-sheet-diff' }, 'Diff'),
        sourceLabel ? h('p', { className: 'diff-source' }, sourceLabel) : null,
        diffContent ?? (diff === null
          ? h('p', { role: 'status' }, 'Loading diff…')
          : diff === ''
            ? h('p', null, 'No changes on the task branch yet.')
            : h('div', { className: 'diff-viewer', role: 'group', 'aria-label': `Diff for ${task.id}` }, diff)),
      ),
      !show('activity') ? null : h(ActivityTimeline, { events, now: stamp }),
      !show('evidence') ? null : h(LearningPanel, {
        aids: learningAids ?? null,
        explanations: learningExplanations ?? [],
        gitAction,
        failedCheckId: failedCheckId ?? failedCheckIdFromEvents(events),
      }),
      children && show('overview')
        ? h('section', { className: 'sheet-section sheet-actions', 'aria-label': 'Task actions' }, children)
        : null,
  );
}
