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
import { createElement, type ReactElement, type ReactNode } from 'react';
import { Search, X } from 'lucide-react';
import type { DiffSource, TaskDetail, TaskSummary, StoredEventView } from './api.ts';
import {
  contractSections,
  diffSourceLabel,
  filterTasks,
  stateFacets,
  taskAgeSource,
  taskAttemptLabel,
  taskModel,
  taskRole,
  taskTimeline,
  taskTitle,
  type StateFilter,
} from './tasks-model.ts';
import { StateChip } from './state-chip.ts';
import { relativeTime, absoluteTime } from './time.ts';
import { LearningPanel } from './learning-view.ts';
import { failedCheckIdFromEvents, type LearningAidsView, type LearningExplanationView } from './learning.ts';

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
}

export function TasksView({
  tasks, filter, query, now, onFilterChange, onQueryChange, onOpenTask, onResetFilters, onNewTask,
}: TasksViewProps): ReactElement {
  const facets = stateFacets(tasks);
  const visible = filterTasks(tasks, filter, query);
  const stamp = now ?? Date.now();

  const chip = (value: StateFilter, label: string, count: number): ReactElement =>
    h(
      'button',
      {
        key: value,
        type: 'button',
        className: 'filter-chip',
        'aria-pressed': filter === value ? 'true' : 'false',
        onClick: () => onFilterChange?.(value),
      },
      h('span', null, label),
      h('span', { className: 'filter-count counter' }, String(count)),
    );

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
            className: 'task-link',
            'aria-label': `Open task ${task.id}`,
            onClick: (e: React.MouseEvent) => { e.stopPropagation(); onOpenTask(task); },
          },
          task.id,
        ),
      ),
      h('td', { 'data-label': 'Title', className: 'task-title', title: taskTitle(task) }, taskTitle(task)),
      h('td', { 'data-label': 'State' }, h(StateChip, { state: task.status })),
      h(
        'td',
        { 'data-label': 'Owner' },
        task.owner
          ? task.owner
          : h('span', { className: 'cell-empty', 'aria-label': 'no owner' }, '—'),
      ),
      h('td', { 'data-label': 'Attempt', className: 'task-attempt' }, taskAttemptLabel(task)),
      h('td', { 'data-label': 'Updated' }, ageCell(task)),
    ),
  );

  // R-H01 (DESIGN §06, OP-4): plain-language status legend, always
  // visible above the table — each state pairs its symbol with its
  // label, never colour alone. Static help text; no new data.
  const legend = h(
    'ul',
    { key: 'legend', className: 'status-legend', 'aria-label': 'Task state meanings' },
    h('li', null, 'Status guide — '),
    h('li', null,
      h('span', { className: 'state-chip state-running' }, '▸ Running')),
    h('li', null,
      h('span', { className: 'state-chip state-review' }, '? Awaiting review')),
    h('li', null,
      h('span', { className: 'state-chip state-failed' }, '✕ Failed')),
    h('li', null,
      h('span', { className: 'state-chip state-done' }, '✓ Done')),
    h('li', null,
      h('span', { className: 'state-chip state-neutral' }, '○ Ready — planned, waiting for a runner')),
    h('li', null,
      h('span', { className: 'state-chip state-neutral' }, '? Unknown / draft')),
  );

  const children: ReactNode[] = [
    h('h2', { key: 'title', id: 'tasks-heading' }, 'Tasks'),
    legend,
    h(
      'div',
      { key: 'toolbar', className: 'tasks-toolbar' },
      h(
        'div',
        { key: 'chips', className: 'filter-chips', role: 'group', 'aria-label': 'Filter by state' },
        chip('all', 'All', tasks.length),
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
        ? h('button', { key: 'new-task', type: 'button', className: 'btn-primary', onClick: onNewTask }, 'New task')
        : null,
    ),
  ];

  if (visible.length === 0) {
    children.push(
      h(
        'div',
        { key: 'empty', className: 'empty-state', role: 'status' },
        h('p', null, 'No tasks match this filter and search.'),
        onResetFilters
          ? h('button', { key: 'reset', type: 'button', className: 'btn-primary', onClick: onResetFilters }, 'Clear search')
          : null,
        onNewTask
          ? h('button', { key: 'new-task-empty', type: 'button', className: 'btn-primary', onClick: onNewTask }, 'New task')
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
          { className: 'tasks-table' },
          h(
            'thead',
            null,
            h(
              'tr',
              null,
              h('th', { scope: 'col' }, 'ID'),
              h('th', { scope: 'col' }, 'Title'),
              h('th', { scope: 'col' }, 'State'),
              h('th', { scope: 'col' }, 'Owner'),
              h('th', { scope: 'col' }, 'Attempt'),
              h('th', { scope: 'col' }, 'Updated'),
            ),
          ),
          h('tbody', null, rows),
        ),
      ),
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
  onClose: () => void;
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
}

/**
 * Right-side detail sheet: modal dialog (focus trapped by the
 * container's key handling, Escape closes, focus restored on close),
 * lifecycle timeline, diff, evidence, and the caller's actions.
 * All task text is inert.
 */
export function TaskSheet({ task, diff, diffContent, events, now, onClose, children, learningAids, learningExplanations, gitAction, failedCheckId, diffSource, conversation }: TaskSheetProps): ReactElement {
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
    : (task.status === 'done' || task.status === 'completed' || task.status === 'reviewed' || task.status === 'integrated' || task.status === 'approved-merge')
      ? 'Verified locally. Merging to a protected branch is yours to do in Git — DevWeft never merges it for you.'
      : null;
  const factFor = (label: string, value: string | null, chipClass: string): ReactNode => (
    value !== null
      ? h('span', { className: chipClass }, value)
      : h('span', { className: 'cell-empty', title: 'not assigned yet' }, '— ', h('span', { className: 'sr-only' }, `${label}: not assigned yet`))
  );

  return h(
    'div',
    { className: 'sheet-root' },
    h('div', { className: 'sheet-overlay', 'aria-hidden': 'true', onClick: onClose }),
    h(
      'div',
      {
        className: 'sheet-content',
        role: 'dialog',
        'aria-modal': 'true',
        'aria-labelledby': 'task-sheet-heading',
      },
      h(
        'div',
        { className: 'sheet-head' },
        h(
          'div',
          null,
          h('h2', { id: 'task-sheet-heading' }, taskTitle(task)),
          taskTitle(task) === task.id ? null : h('p', { className: 'sheet-subtitle' }, task.id),
        ),
        h(StateChip, { state: task.status }),
        h(
          'button',
          { type: 'button', 'aria-label': 'Close task detail', className: 'sheet-close', onClick: onClose },
          h(X, { size: 18, 'aria-hidden': 'true' }),
        ),
      ),
      h(
        'dl',
        { className: 'sheet-facts' },
        h('div', { className: 'sheet-fact' },
          h('dt', null, 'Model'),
          h('dd', null, factFor('Model', model, 'model-chip'))),
        h('div', { className: 'sheet-fact' },
          h('dt', null, 'Role'),
          h('dd', null, factFor('Role', role, 'role-chip'))),
      ),
      reviewNote
        ? h('p', { className: 'review-note', role: 'status' }, reviewNote)
        : null,
      h(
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
      contract.length === 0
        ? h('section', { className: 'sheet-section contract', 'aria-labelledby': 'task-sheet-contract' },
            h('h3', { id: 'task-sheet-contract' }, 'Task contract'),
            h('p', null, 'No contract recorded'))
        : h(
            'section',
            { className: 'sheet-section contract', 'aria-labelledby': 'task-sheet-contract' },
            h('h3', { id: 'task-sheet-contract' }, 'Task contract'),
            contract.map((c) =>
              h('div', { key: c.key, className: 'contract-field' },
                h('h4', null, c.label),
                c.key === 'acceptance'
                  ? h('ul', { className: 'contract-checklist' }, c.lines.map((l, i) => h('li', { key: i }, l)))
                  : c.lines.length === 1
                    ? h('p', null, c.lines[0])
                    : h('ul', null, c.lines.map((l, i) => h('li', { key: i }, l))))),
          ),
      conversation ?? null,
      h(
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
      h(
        'section',
        { className: 'sheet-section', 'aria-labelledby': 'task-sheet-evidence' },
        h('h3', { id: 'task-sheet-evidence' }, 'Evidence'),
        events.length === 0
          ? h('p', null, 'No events yet for this task.')
          : h(
              'ul',
              { className: 'events' },
              events.map((e) =>
                h(
                  'li',
                  { key: e.id },
                  h('span', null, `${e.kind} — ${e.actor}`),
                  h('span', { className: 'event-sep', 'aria-hidden': 'true' }, ' · '),
                  h(
                    'time',
                    {
                      dateTime: absoluteTime(e.createdAt) === '' ? undefined : new Date(e.createdAt).toISOString(),
                      title: absoluteTime(e.createdAt) || undefined,
                      className: 'event-time',
                    },
                    relativeTime(e.createdAt, stamp),
                  ),
                ),
              ),
            ),
      ),
      h(LearningPanel, {
        aids: learningAids ?? null,
        explanations: learningExplanations ?? [],
        gitAction,
        failedCheckId: failedCheckId ?? failedCheckIdFromEvents(events),
      }),
      children
        ? h('section', { className: 'sheet-section sheet-actions', 'aria-label': 'Task actions' }, children)
        : null,
    ),
  );
}
