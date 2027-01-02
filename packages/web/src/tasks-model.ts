// Tasks table model (M9-01 correction 1 + 2): pure filtering/
// counting for the Tasks view — state filter chips with counts,
// free-text search over id/title/objective/model/role, and the
// display fields for a row. The API (`listTasks`) returns id,
// projectId, status, title, objective, attempt, createdAt/updatedAt;
// model and role are NOT carried by the task routes today. Correction
// 2: an unknown model/role renders as a muted "—" (tooltip "not
// assigned yet"), never a noise "unknown" chip; where the task's
// events include an `attempt-launched` owner (the launched model's
// identity), that owner IS the model — see `modelFromEvents`. The
// sheet holds the events; table rows stay summary-only (honest).

import type { ApiResult, DiffSource, PageResult, StoredEventView, TaskDetail, TaskListParams, TaskSummary } from './api.ts';
import { stateMeta } from './dashboard.ts';

export type StateFilter = 'all' | string;

/**
 * Normalize a requested state (e.g. a dashboard board column) into a
 * Tasks `StateFilter`: any non-empty string is kept verbatim — board
 * `taskCounts` keys are the same raw task statuses this filter matches,
 * so the clicked state opens the matching facet — while a blank or
 * absent request means "all" (no filter). Pure so the wiring in
 * `main.tsx` stays testable without a DOM.
 */
export function normalizeStateFilter(state: string | null | undefined): StateFilter {
  return typeof state === 'string' && state.trim() !== '' ? state : 'all';
}

export interface StateFacet {
  state: string;
  label: string;
  count: number;
}

/** Display title: the task title wins, then the objective, then the id. */
export function taskTitle(task: TaskSummary): string {
  const title = task.title?.trim();
  if (title) return title;
  const objective = task.objective?.trim();
  if (objective) return objective;
  return task.id;
}

/**
 * Model identity from a task's events (correction 2): the owner of
 * the LATEST `attempt-launched` event (serve records the lease owner
 * — the model identity, e.g. `omniroute/coding-free-fallback` — in
 * `payload.owner`). Malformed payloads are ignored, never guessed.
 */
export function modelFromEvents(events: readonly StoredEventView[]): string | null {
  for (let i = events.length - 1; i >= 0; i -= 1) {
    const event = events[i]!;
    if (event.kind !== 'attempt-launched') continue;
    const payload = event.payload as { owner?: unknown } | null;
    const owner = payload?.owner;
    if (typeof owner === 'string' && owner.trim() !== '') return owner.trim();
  }
  return null;
}

/**
 * Model display text: an explicit summary model wins; otherwise the
 * latest attempt-launched owner from the task's events (sheet only —
 * the table has no events). Null renders the muted "—".
 */
export function taskModel(task: TaskSummary, events?: readonly StoredEventView[]): string | null {
  if (task.model?.trim()) return task.model;
  return events ? modelFromEvents(events) : null;
}

/** Role chip text: the API does not carry a role per task yet. */
export function taskRole(task: TaskSummary): string | null {
  return task.role?.trim() ? task.role : null;
}

/**
 * OpenSpec link chip (R-U03b; UF-14): `<change> · tasks.md#<line>` for
 * linked rows, null for legacy standalone rows (pre-migration rows read
 * standalone — the view shows the "belongs to no OpenSpec change" warning
 * for those).
 */
export function taskChangeLabel(task: Pick<TaskSummary, 'changeName' | 'specItemId'>): string | null {
  const change = task.changeName?.trim() ?? '';
  if (change === '') return null;
  const item = task.specItemId?.trim() ?? '';
  return item === '' ? change : `${change} · tasks.md#${item}`;
}

/** True when the task has no OpenSpec link (legacy standalone row). */
export function taskIsStandalone(task: Pick<TaskSummary, 'changeName'>): boolean {
  return !task.changeName || task.changeName.trim() === '';
}

/** The standalone warning sentence, shared by the table and the sheet. */
export const STANDALONE_WARNING = 'Belongs to no OpenSpec change — run `devweft spec link` to migrate it.';

export interface TasksEmptyCopy {
  message: string;
  hint: string;
}

/**
 * Contextual empty-state copy for a project with no tasks yet
 * (correction 3): names the project and shows the CLI that fills it.
 * With no project selected at all, point at project-add instead.
 * Pure so the test pins the exact sentences the view renders.
 */
export function tasksEmptyCopy(projectId: string): TasksEmptyCopy {
  if (projectId) {
    return {
      message: `No tasks in ${projectId} yet`,
      hint: 'Use New task to describe one, or plan several from an idea in Chat & spec.',
    };
  }
  return {
    message: 'No projects yet',
    hint: 'Open Projects and use Open / register project to add one.',
  };
}

/**
 * Load a project's tasks (D1, app-e2e-tasks-no-project-empty-state):
 * with no project selected (`projectId === ''`) there is nothing to
 * fetch — the API's 400 ("project query parameter is required") is
 * correct API behaviour and the wrong UI timing — so resolve to the
 * empty list without issuing any request. The Tasks view then renders
 * {@link tasksEmptyCopy}('') guidance. A selected project fetches
 * exactly as before (load, empty and failure unchanged). Pure apart
 * from the injected fetcher, so the no-fetch rule is unit-testable.
 */
export async function loadTasks(
  projectId: string,
  fetchTasks: (projectId: string, page?: TaskListParams) => Promise<ApiResult<PageResult<TaskSummary>>>,
  page?: TaskListParams,
): Promise<ApiResult<PageResult<TaskSummary>>> {
  if (projectId === '') return { ok: true, value: { rows: [], total: 0 } };
  return fetchTasks(projectId, page);
}

/** Relative-age source: last update wins, then creation, then null. */
export function taskAgeSource(task: TaskSummary): string | number | null {
  if (task.updatedAt !== undefined && task.updatedAt !== null) return task.updatedAt;
  if (task.createdAt !== undefined && task.createdAt !== null) return task.createdAt;
  return null;
}

/** Attempt number ("2"); unknown attempts render "—". */
export function taskAttemptLabel(task: TaskSummary): string {
  return typeof task.attempt === 'number' && Number.isFinite(task.attempt) ? String(task.attempt) : '—';
}

/**
 * One facet per distinct status, most populous first (ties broken by
 * label so the order is stable), each with its human label. The
 * "All" facet is added by the view.
 */
export function stateFacets(tasks: readonly TaskSummary[]): StateFacet[] {
  const counts = new Map<string, number>();
  for (const task of tasks) counts.set(task.status, (counts.get(task.status) ?? 0) + 1);
  return [...counts.entries()]
    .map(([state, count]) => ({ state, label: stateMeta(state).label, count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

function matchesQuery(task: TaskSummary, needle: string): boolean {
  if (needle === '') return true;
  const haystacks = [
    task.id,
    taskTitle(task),
    task.objective ?? '',
    task.status,
    taskModel(task) ?? '',
    taskRole(task) ?? '',
    task.owner ?? '',
  ];
  return haystacks.some((h) => h.toLowerCase().includes(needle));
}

/**
 * Filter by state facet and search text. `filter === 'all'` keeps
 * every state; a specific state keeps only that status. The search
 * is a case-insensitive substring over id, title/objective, status,
 * model, role and owner.
 */
export function filterTasks(
  tasks: readonly TaskSummary[],
  filter: StateFilter,
  query: string,
): TaskSummary[] {
  const needle = query.trim().toLowerCase();
  return tasks.filter((task) => {
    if (filter !== 'all' && task.status !== filter) return false;
    return matchesQuery(task, needle);
  });
}

/**
 * Lifecycle timeline steps for the sheet, derived from the fields the
 * task routes carry (no event fetch exists for a single task's
 * history beyond the live SSE stream, which the sheet keeps). Steps
 * are labelled honestly: planned → current state, with attempt and
 * age as supporting lines.
 */
export interface TimelineStep {
  key: string;
  label: string;
  detail: string;
  current: boolean;
}

export function taskTimeline(task: TaskSummary): TimelineStep[] {
  const label = stateMeta(task.status).label;
  const steps: TimelineStep[] = [
    { key: 'planned', label: 'Planned', detail: '', current: false },
    { key: 'current', label: label, detail: label.toLowerCase() === task.status.toLowerCase().replace(/-/g, ' ') ? '' : task.status, current: true },
  ];
  if (typeof task.attempt === 'number') {
    steps.push({ key: 'attempt', label: `Attempt ${task.attempt}`, detail: 'worker attempts so far', current: false });
  }
  return steps;
}

/**
 * Overview workstream rows (R-H08): the most recently updated tasks,
 * newest first (updatedAt, else createdAt; undated tasks last), capped
 * at `limit`. `total` is the full count for the "View all N" link.
 */
export function workstreamRows(
  tasks: readonly TaskSummary[],
  limit: number,
): { rows: TaskSummary[]; total: number } {
  const epoch = (task: TaskSummary): number => {
    const v = taskAgeSource(task);
    const ms = typeof v === 'number' ? v : v === null ? NaN : Date.parse(v);
    return Number.isNaN(ms) ? -Infinity : ms;
  };
  const rows = [...tasks].sort((a, b) => epoch(b) - epoch(a)).slice(0, limit);
  return { rows, total: tasks.length };
}

export interface ContractSection {
  key: 'objective' | 'acceptance' | 'scopeIn' | 'scopeOut' | 'tests';
  label: string;
  /** Non-empty trimmed lines; acceptance criteria render as a checklist. */
  lines: string[];
}

/**
 * Task contract sections (R-H10, DESIGN §06): only non-empty fields,
 * in review order. Empty result ⇒ the view says "No contract recorded".
 */
export function contractSections(task: Pick<TaskDetail, 'objective' | 'acceptanceCriteria' | 'scopeIn' | 'scopeOut' | 'expectedTests'>): ContractSection[] {
  const lines = (v: string | null | undefined): string[] =>
    (v ?? '').split('\n').map((l) => l.trim()).filter((l) => l !== '');
  const defs: Array<[ContractSection['key'], string, string | null | undefined]> = [
    ['objective', 'Objective', task.objective],
    ['acceptance', 'Acceptance criteria', task.acceptanceCriteria],
    ['scopeIn', 'In scope', task.scopeIn],
    ['scopeOut', 'Out of scope', task.scopeOut],
    ['tests', 'Expected tests', task.expectedTests],
  ];
  return defs.map(([key, label, v]) => ({ key, label, lines: lines(v) })).filter((d) => d.lines.length > 0);
}

/**
 * Owner lifecycle actions for a task (R-N01, design.md §6): the one
 * pure matrix the sheet bar, the row menu and the test share.
 * No `local` scope ⇒ every action is returned disabled with the
 * reason (presentation only — the server still authorises).
 */
export type LifecycleActionName =
  | 'cancel' | 'hold' | 'release-hold' | 'pause' | 'resume' | 'retry'
  | 'request-changes' | 'edit' | 'delete' | 'mark-ready' | 'hold-draft';

export interface TaskAction {
  action: LifecycleActionName;
  label: string;
  destructive?: boolean;
  requiresNote?: boolean;
  /** Confirms first and accepts an optional note for the agent. */
  optionalNote?: boolean;
  confirmText?: string;
  disabled?: boolean;
  disabledReason?: string;
}

export function taskActions(
  status: string,
  scopes: readonly string[],
  opts?: { attempt?: number; blockedReason?: string | null },
): TaskAction[] {
  let actions: TaskAction[] = [];
  const attempt = opts?.attempt;
  switch (status) {
    case 'draft':
      actions = [
        // R-K20 F6: releases a saved-as-draft task into the scheduler's
        // normal promotion path (harmless no-op marker clear otherwise).
        { action: 'mark-ready', label: 'Mark ready' },
        { action: 'edit', label: 'Edit task' },
        { action: 'cancel', label: 'Cancel task', destructive: true, confirmText: 'Cancel this draft task? Its branch and checkout are kept.' },
      ];
      if (attempt === undefined || attempt === 0) {
        actions.push({ action: 'delete', label: 'Delete task', destructive: true, confirmText: 'Delete this draft task? This cannot be undone.' });
      }
      break;
    case 'ready':
      actions = [
        { action: 'hold', label: 'Hold task' },
        { action: 'edit', label: 'Edit task' },
        { action: 'cancel', label: 'Cancel task', destructive: true, confirmText: 'Cancel this ready task? Its branch and checkout are kept.' },
      ];
      break;
    case 'blocked': {
      // Release hold is refused for failed checks; without local scope the resume is left out entirely.
      const recover: TaskAction[] = opts?.blockedReason !== 'checks-failed'
        ? [{ action: 'release-hold', label: 'Release hold' }]
        : scopes.includes('local')
          ? [{ action: 'resume', label: 'Resume task', optionalNote: true, confirmText: 'Resume this task? The same task runs again on its existing work, with a fresh count of check failures.' }]
          : [];
      actions = [
        ...recover,
        { action: 'edit', label: 'Edit task' },
        { action: 'cancel', label: 'Cancel task', destructive: true, confirmText: 'Cancel this blocked task? Its branch and checkout are kept.' },
      ];
      break;
    }
    case 'checkpointed':
      actions = [
        { action: 'cancel', label: 'Cancel task', destructive: true, confirmText: 'Cancel this task? Its branch and checkout are kept.' },
        { action: 'resume', label: 'Resume task' },
      ];
      break;
    case 'retryable':
      actions = [
        { action: 'retry', label: 'Retry task' },
        { action: 'cancel', label: 'Cancel task', destructive: true, confirmText: 'Cancel this task? Its branch and checkout are kept.' },
      ];
      break;
    case 'leased':
    case 'running':
      actions = [
        { action: 'pause', label: 'Pause task' },
        { action: 'cancel', label: 'Cancel task', destructive: true, confirmText: 'The worker is stopped; its branch and checkout are kept.' },
      ];
      break;
    case 'awaiting-review':
      actions = [{ action: 'request-changes', label: 'Request changes', requiresNote: true }];
      break;
    case 'failed':
    case 'rejected':
    case 'cancelled':
      actions = [{ action: 'retry', label: 'Retry task' }];
      if (status === 'cancelled' && (attempt === undefined || attempt === 0)) {
        actions.push({ action: 'delete', label: 'Delete task', destructive: true, confirmText: 'Delete this cancelled task? This cannot be undone.' });
      }
      break;
    default:
      actions = [];
  }
  if (!scopes.includes('local')) {
    return actions.map((a) => ({ ...a, disabled: true, disabledReason: 'Needs local access' }));
  }
  return actions;
}

/** Resume command body; a blank note is left out. */
export function resumeBody(note?: string): { command: 'resume'; note?: string } {
  const trimmed = note?.trim() ?? '';
  return trimmed === '' ? { command: 'resume' } : { command: 'resume', note: trimmed };
}

/** Smallest free `<old>-r<N>` id (design §3/§6; mirrors the controller rule). */
export function nextFollowUpId(taskId: string, knownIds: readonly string[]): string {
  const known = new Set(knownIds);
  for (let n = 1; ; n += 1) {
    const candidate = `${taskId}-r${n}`;
    if (!known.has(candidate)) return candidate;
  }
}

/** Honest provenance line under the diff heading. */
export function diffSourceLabel(source: DiffSource | null | undefined, branch?: string | null): string | null {
  if (source === 'git') return branch ? `from the task branch ${branch}` : 'from the task branch';
  if (source === 'checkpoint') return 'from the last checkpoint';
  return null;
}
