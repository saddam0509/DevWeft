// Workspace state (tui-lazygit-redesign): one pure reducer and the selectors
// every view reads. Scope, display order and counts come from here only, so
// the header, panels and detail cannot disagree (TUI-05, TUI-16, TUI-27).
import type { WsDepth, WsTheme } from './theme.ts';
import type { DiffFile } from './diff.ts';
import { listViewRows } from './layout.ts';

export type Panel = 'projects' | 'sessions' | 'tasks';
export type Focus = Panel | 'detail';
export type TabId = 'terminal' | 'chat' | 'diff' | 'logs' | 'info';
export const PANELS: readonly Panel[] = ['projects', 'sessions', 'tasks'];
export const TABS: readonly TabId[] = ['terminal', 'chat', 'diff', 'logs', 'info'];
export const TAB_LABELS: Record<TabId, string> = { terminal: 'Terminal', chat: 'Chat', diff: 'Diff', logs: 'Logs', info: 'Info' };
export const PANEL_LABELS: Record<Panel, string> = { projects: 'Projects', sessions: 'Sessions', tasks: 'Tasks' };

export interface WsProject { id: string; path: string; branch: string | null }
export interface WsTask {
  id: string; projectId: string; status: string; title?: string | undefined; objective?: string | undefined; acceptance?: string | undefined;
  branch?: string | null | undefined; attempt: number; createdAt?: number | undefined; updatedAt?: number | undefined;
}
export interface WsSession {
  id: string; projectId: string; taskId: string | null; agentId: string; model: string | null; name: string;
  cwd: string; branch: string | null; worktree: string | null; status: string; exitCode: number | null; createdAt: number;
}
export interface WsCli { id: string; label: string; models: string[]; paid: boolean }
export interface WsEvent { id: number; projectId: string | null; taskId: string | null; text: string; at: number }
export interface ChatLine {
  who: string; text: string; tone: 'you' | 'agent' | 'tool' | 'ctrl' | 'error';
  /** Tool turns: name, main argument, result text, failure and edit size. */
  tool?: string; arg?: string; result?: string; failed?: boolean; added?: number; removed?: number;
}
/** One leased/running task from `GET /v1/dashboard`. */
export interface WsAgent { taskId: string; title: string; model: string; state: string; startedAt: number | null; attempt: number }

export type FieldKind = 'text' | 'path' | 'select' | 'check';
export interface Field { key: string; label: string; kind: FieldKind; value: string; options?: string[]; placeholder?: string; hint?: string }
export type FormId = 'new-project' | 'open-repo' | 'confirm-repo' | 'new-task' | 'new-session' | 'send' | 'request-changes' | 'steer';
export interface FormState {
  id: FormId; title: string; fields: Field[]; focus: number; error: string | null; busy: boolean;
  submitLabel: string; suggestions: string[]; sugIdx: number; context: Record<string, string>;
}
export interface PendingAction { cmd: string; args: Record<string, string> }
export type Overlay =
  | { kind: 'help'; scroll: number }
  | { kind: 'palette'; text: string; idx: number }
  | { kind: 'form'; form: FormState }
  | { kind: 'confirm'; title: string; lines: string[]; action: PendingAction; danger: boolean };

export interface DetailData { status: 'loading' | 'ready' | 'error'; lines?: ChatLine[]; text?: string; files?: DiffFile[]; message?: string; note?: string }

export interface WsState {
  cols: number; rows: number; theme: WsTheme; depth: WsDepth; ascii: boolean;
  connection: 'connecting' | 'connected' | 'unreachable';
  projects: WsProject[] | null; tasks: WsTask[] | null; sessions: WsSession[] | null; sessionsNote: string | null;
  clis: WsCli[] | null;
  scope: string | null;
  focus: Focus; lastList: Panel;
  sel: Record<Panel, string | null>; scroll: Record<Panel, number>;
  filter: Record<Panel, string>; filtering: Panel | null;
  tab: TabId; zoom: boolean; detailScroll: number; diffFile: number;
  detail: Record<string, DetailData>;
  events: WsEvent[];
  /** Progress view (key 4): shown instead of the panels and detail. */
  progress: boolean; progressSel: number; agents: WsAgent[] | null; activity: Record<string, string>;
  overlay: Overlay | null;
  toast: { text: string; tone: 'ok' | 'err' | 'info'; until: number } | null;
  clock: string;
}

export function createWsState(init: Partial<WsState> = {}): WsState {
  return {
    cols: 120, rows: 30, theme: 'dark', depth: 'truecolor', ascii: false, connection: 'connecting',
    projects: null, tasks: null, sessions: null, sessionsNote: null, clis: null, scope: null,
    focus: 'tasks', lastList: 'tasks',
    sel: { projects: null, sessions: null, tasks: null }, scroll: { projects: 0, sessions: 0, tasks: 0 },
    filter: { projects: '', sessions: '', tasks: '' }, filtering: null,
    tab: 'chat', zoom: false, detailScroll: 0, diffFile: 0, detail: {}, events: [], progress: false, progressSel: 0, agents: null, activity: {}, overlay: null, toast: null, clock: '',
    ...init,
  };
}

/** A session whose process is up: `waiting` is running and asking the person. */
export const isLiveSession = (status: string): boolean => status === 'running' || status === 'waiting';

// ---- status vocabulary (one glyph + word per status; draft is not "queued", TUI-18)
export function statusLabel(status: string): string {
  switch (status) {
    case 'leased': return 'running';
    case 'checkpointed': return 'paused';
    case 'awaiting-review': return 'review';
    case 'escalated': return 'needs you';
    case 'approved-merge': case 'integrated': return 'done';
    case 'retryable': return 'retry';
    default: return status;
  }
}
export function statusGlyph(status: string, ascii: boolean): string {
  if (ascii) {
    switch (status) {
      case 'running': case 'leased': case 'checkpointed': return '>';
      case 'awaiting-review': case 'escalated': case 'waiting': return '?';
      case 'reviewed': case 'approved-merge': case 'integrated': return 'v';
      case 'failed': case 'rejected': case 'killed': return 'x';
      case 'blocked': case 'retryable': return '!';
      case 'draft': case 'cancelled': case 'exited': return '-';
      default: return '+';
    }
  }
  switch (status) {
    case 'running': case 'leased': case 'checkpointed': return '◐';
    case 'awaiting-review': return '◆';
    case 'escalated': case 'blocked': case 'retryable': case 'waiting': return '!';
    case 'reviewed': case 'approved-merge': case 'integrated': return '●';
    case 'failed': case 'rejected': case 'killed': return '✖';
    case 'exited': case 'cancelled': return '·';
    default: return '○';
  }
}
const GROUP_RANK: Record<string, number> = {
  escalated: 0, running: 1, leased: 1, checkpointed: 1, 'awaiting-review': 2, reviewed: 3, blocked: 4, retryable: 4,
  ready: 5, draft: 6, failed: 7, rejected: 7, cancelled: 8, 'approved-merge': 9, integrated: 9,
};
const rank = (s: string): number => GROUP_RANK[s] ?? 8;

// ---- selectors
const matches = (needle: string, ...hay: Array<string | null | undefined>): boolean => {
  const n = needle.trim().toLowerCase();
  return n === '' || hay.some((h) => (h ?? '').toLowerCase().includes(n));
};

export function scopedTasks(s: WsState): WsTask[] {
  return (s.tasks ?? []).filter((t) => s.scope === null || t.projectId === s.scope);
}
export function scopedSessions(s: WsState): WsSession[] {
  return (s.sessions ?? []).filter((x) => s.scope === null || x.projectId === s.scope);
}

export type PanelRow =
  | { panel: 'projects'; key: string; project: WsProject | null }
  | { panel: 'sessions'; key: string; session: WsSession }
  | { panel: 'tasks'; key: string; task: WsTask };

/** Rows of a panel in display order (the order j/k and the mouse walk, TUI-09). */
export function panelRows(s: WsState, panel: Panel): PanelRow[] {
  const f = s.filter[panel];
  if (panel === 'projects') {
    const rows: PanelRow[] = [{ panel, key: '*', project: null }];
    for (const p of s.projects ?? []) if (matches(f, p.id, p.path)) rows.push({ panel, key: p.id, project: p });
    return rows;
  }
  if (panel === 'sessions') {
    const live = (x: WsSession): number => (x.status === 'waiting' ? 0 : x.status === 'running' ? 1 : 2);
    return scopedSessions(s)
      .filter((x) => matches(f, x.name, x.id, x.agentId, x.model, x.status))
      .sort((a, b) => live(a) - live(b) || b.createdAt - a.createdAt || a.id.localeCompare(b.id))
      .map((session) => ({ panel, key: session.id, session }));
  }
  return scopedTasks(s)
    .filter((t) => matches(f, t.id, t.title, t.status, statusLabel(t.status)))
    .sort((a, b) => rank(a.status) - rank(b.status) || (b.updatedAt ?? 0) - (a.updatedAt ?? 0) || a.id.localeCompare(b.id))
    .map((task) => ({ panel, key: task.id, task }));
}

export function cursorIndex(s: WsState, panel: Panel): number {
  const rows = panelRows(s, panel);
  const key = s.sel[panel];
  const i = key === null ? -1 : rows.findIndex((r) => r.key === key);
  if (i >= 0) return i;
  if (panel === 'projects') return Math.max(0, rows.findIndex((r) => r.key === (s.scope ?? '*')));
  return 0;
}
export function selectedRow(s: WsState, panel: Panel): PanelRow | null {
  return panelRows(s, panel)[cursorIndex(s, panel)] ?? null;
}

export type Subject = { kind: 'task'; task: WsTask } | { kind: 'session'; session: WsSession } | { kind: 'project'; project: WsProject | null } | { kind: 'none' };
/** What the detail shows: the selection of the last focused list panel. */
export function subject(s: WsState): Subject {
  const row = selectedRow(s, s.lastList);
  if (row === null) return { kind: 'none' };
  if (row.panel === 'tasks') return { kind: 'task', task: row.task };
  if (row.panel === 'sessions') return { kind: 'session', session: row.session };
  return { kind: 'project', project: row.project };
}
export function subjectKey(sub: Subject): string {
  return sub.kind === 'task' ? `task:${sub.task.id}` : sub.kind === 'session' ? `session:${sub.session.id}` : sub.kind === 'project' ? `project:${sub.project?.id ?? '*'}` : 'none';
}
export const detailKey = (s: WsState, tab: TabId = s.tab): string => `${tab}|${subjectKey(subject(s))}`;

/** Live session attached to a task, if any. */
export function sessionForTask(s: WsState, taskId: string): WsSession | null {
  return (s.sessions ?? []).find((x) => x.taskId === taskId && isLiveSession(x.status)) ?? (s.sessions ?? []).find((x) => x.taskId === taskId) ?? null;
}

/** Header counts over the scoped list, the one source for every count (TUI-27). */
export function counts(s: WsState): { running: number; review: number; blocked: number; failed: number; ready: number; draft: number; done: number; total: number } {
  const c = { running: 0, review: 0, blocked: 0, failed: 0, ready: 0, draft: 0, done: 0, total: 0 };
  for (const t of scopedTasks(s)) {
    c.total += 1;
    const label = statusLabel(t.status);
    if (label === 'running' || label === 'paused') c.running += 1;
    else if (label === 'review' || label === 'needs you') c.review += 1;
    else if (label === 'blocked' || label === 'held') c.blocked += 1;
    else if (label === 'failed' || label === 'rejected') c.failed += 1;
    else if (label === 'ready') c.ready += 1;
    else if (label === 'draft') c.draft += 1;
    else if (label === 'done' || label === 'reviewed') c.done += 1;
  }
  return c;
}
export function scopedEvents(s: WsState): WsEvent[] {
  return s.events.filter((e) => s.scope === null || e.projectId === null || e.projectId === s.scope);
}
export function taskCountFor(s: WsState, projectId: string | null): number {
  return (s.tasks ?? []).filter((t) => projectId === null || t.projectId === projectId).length;
}

/** One agent at work: a leased/running task, or a live session not already shown as one. */
export interface ProgressRow {
  key: string; status: string; agent: string; taskId: string | null; title: string; startedAt: number | null; activity: string;
  session: WsSession | null;
}
export function progressRows(s: WsState): ProgressRow[] {
  const tasks = new Map(scopedTasks(s).map((t) => [t.id, t]));
  const lastEvent = (taskId: string | null): string => (taskId === null ? '' : s.events.findLast((e) => e.taskId === taskId)?.text ?? '');
  const rows: ProgressRow[] = (s.agents ?? []).filter((a) => tasks.has(a.taskId)).map((a) => ({
    key: `task:${a.taskId}`, status: a.state, agent: a.model || '?', taskId: a.taskId, title: a.title || (tasks.get(a.taskId)?.title ?? a.taskId),
    startedAt: a.startedAt, activity: s.activity[`task:${a.taskId}`] || lastEvent(a.taskId), session: null,
  }));
  const shown = new Set(rows.map((r) => r.taskId));
  for (const x of scopedSessions(s)) {
    // A plain shell is a terminal, not agent work: it stays in Sessions, not the progress board.
    if (!isLiveSession(x.status) || x.agentId === 'shell' || (x.taskId !== null && shown.has(x.taskId))) continue;
    rows.push({
      key: `session:${x.id}`, status: x.status, agent: `${x.agentId}${x.model ? ` · ${x.model}` : ''}`, taskId: x.taskId,
      title: (x.taskId === null ? undefined : tasks.get(x.taskId)?.title) ?? x.name, startedAt: x.createdAt || null,
      activity: s.activity[`session:${x.id}`] || lastEvent(x.taskId), session: x,
    });
  }
  return rows;
}

// ---- reducer
export type WsAction =
  | { type: 'resize'; cols: number; rows: number }
  | { type: 'patch'; patch: Partial<WsState> }
  | { type: 'focus'; focus: Focus }
  | { type: 'select'; panel: Panel; index: number; focus?: boolean }
  | { type: 'move'; delta: number | 'top' | 'bottom' }
  | { type: 'scope'; projectId: string | null }
  | { type: 'tab'; tab: TabId }
  | { type: 'detail'; key: string; data: DetailData }
  | { type: 'events'; events: WsEvent[] }
  | { type: 'overlay'; overlay: Overlay | null }
  | { type: 'toast'; text: string; tone: 'ok' | 'err' | 'info'; now: number }
  | { type: 'upsertTask'; task: WsTask };

export const EVENTS_MAX = 500;

/** Keep the cursor inside the viewport (TUI-09). */
export function ensureVisible(s: WsState, panel: Panel): WsState {
  const view = Math.max(1, listViewRows(s, panel));
  const cur = cursorIndex(s, panel);
  const total = panelRows(s, panel).length;
  let top = s.scroll[panel];
  if (cur < top) top = cur;
  if (cur >= top + view) top = cur - view + 1;
  top = Math.max(0, Math.min(top, Math.max(0, total - view)));
  return top === s.scroll[panel] ? s : { ...s, scroll: { ...s.scroll, [panel]: top } };
}

function selectIndex(s: WsState, panel: Panel, index: number): WsState {
  const rows = panelRows(s, panel);
  if (rows.length === 0) return s;
  const i = Math.max(0, Math.min(rows.length - 1, index));
  const key = rows[i]?.key ?? null;
  const next = key === s.sel[panel] ? s : { ...s, sel: { ...s.sel, [panel]: key }, detailScroll: 0, diffFile: 0 };
  return ensureVisible(next, panel);
}

/** A session shows its terminal; leaving sessions for tasks returns to the chat. */
function tabFor(s: WsState, focus: Focus): WsState['tab'] {
  if (focus === 'sessions') return 'terminal';
  if (focus === 'tasks' && s.tab === 'terminal' && s.lastList === 'sessions') return 'chat';
  return s.tab;
}
export function reduce(s: WsState, a: WsAction): WsState {
  switch (a.type) {
    case 'resize': {
      let next: WsState = { ...s, cols: a.cols, rows: a.rows };
      for (const p of PANELS) next = ensureVisible(next, p);
      return next;
    }
    case 'patch': {
      let next: WsState = { ...s, ...a.patch };
      for (const p of PANELS) next = ensureVisible(next, p);
      return next;
    }
    case 'focus': {
      if (a.focus === s.focus) return s;
      return { ...s, focus: a.focus, lastList: a.focus === 'detail' ? s.lastList : a.focus, filtering: null, tab: tabFor(s, a.focus) };
    }
    case 'select': {
      const focused = a.focus === false ? s : { ...s, focus: a.panel as Focus, lastList: a.panel, filtering: null, tab: tabFor(s, a.panel as Focus) };
      return selectIndex(focused, a.panel, a.index);
    }
    case 'move': {
      if (s.progress) {
        const last = Math.max(0, progressRows(s).length - 1);
        const to = a.delta === 'top' ? 0 : a.delta === 'bottom' ? last : s.progressSel + a.delta;
        return { ...s, progressSel: Math.max(0, Math.min(last, to)) };
      }
      if (s.focus === 'detail') {
        if (a.delta === 'top') return { ...s, detailScroll: 0 };
        if (a.delta === 'bottom') return { ...s, detailScroll: Number.MAX_SAFE_INTEGER };
        return { ...s, detailScroll: Math.max(0, Math.min(Number.MAX_SAFE_INTEGER, s.detailScroll + a.delta)) };
      }
      const panel = s.focus;
      const total = panelRows(s, panel).length;
      const cur = cursorIndex(s, panel);
      const target = a.delta === 'top' ? 0 : a.delta === 'bottom' ? total - 1 : cur + a.delta;
      return selectIndex(s, panel, target);
    }
    case 'scope':
      return ensureVisible({ ...s, scope: a.projectId, sel: { ...s.sel, projects: a.projectId ?? '*', tasks: null, sessions: null }, scroll: { ...s.scroll, tasks: 0, sessions: 0 } }, 'projects');
    case 'tab':
      return a.tab === s.tab ? s : { ...s, tab: a.tab, detailScroll: 0 };
    case 'detail':
      return { ...s, detail: { ...s.detail, [a.key]: a.data } };
    case 'events': {
      const all = [...s.events, ...a.events];
      return { ...s, events: all.length > EVENTS_MAX ? all.slice(-EVENTS_MAX) : all };
    }
    case 'overlay':
      return { ...s, overlay: a.overlay };
    case 'toast':
      return { ...s, toast: { text: a.text, tone: a.tone, until: a.now + (a.tone === 'err' ? 8000 : 4000) } };
    case 'upsertTask': {
      // Optimistic insert after create, selected at once (TUI-35).
      const tasks = [...(s.tasks ?? []).filter((t) => t.id !== a.task.id), a.task];
      return ensureVisible({ ...s, tasks, sel: { ...s.sel, tasks: a.task.id }, focus: 'tasks', lastList: 'tasks', progress: false }, 'tasks');
    }
  }
}
