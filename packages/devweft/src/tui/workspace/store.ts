// Workspace state (tui-agents-command-center): one pure reducer and the
// selectors every screen reads. Agents (F1), Command Center (F2), Chat & spec
// (F3), Connections (F4) and Settings (F5) share this state; counts and display
// order come from here only, so the top bar, lists and panes cannot disagree.
import type { WsDepth, WsTheme } from './theme.ts';
import type { DiffFile } from './diff.ts';

export interface WsProject { id: string; path: string; branch: string | null }
export interface WsTask {
  id: string; projectId: string; status: string; title?: string | undefined; objective?: string | undefined; acceptance?: string | undefined;
  branch?: string | null | undefined; attempt: number; createdAt?: number | undefined; updatedAt?: number | undefined;
  agentId?: string | undefined; model?: string | undefined;
  /** Latest block reason; `checks-failed` is resumed, never released. */
  blockedReason?: string | undefined;
  /** integration-conflict-redo: the last refused integration, null once integrated or redone. */
  lastIntegrationConflict?: { at: number; paths: string[] } | null | undefined;
}
export interface WsSession {
  id: string; projectId: string; taskId: string | null; agentId: string; model: string | null; name: string;
  cwd: string; branch: string | null; worktree: string | null; status: string; exitCode: number | null; createdAt: number;
}
export interface WsCli { id: string; label: string; models: string[]; paid: boolean }
export interface WsEvent { id: number; projectId: string | null; taskId: string | null; kind?: string | undefined; text: string; at: number }
/** One acceptance-gate checks run for a task (GET /v1/tasks/:id/runs). */
export interface WsRunCheck { name: string; outcome: string; exitCode: number | null; ms: number; tail: string }
export interface WsRun { id: number; taskId: string; passed: boolean; level: string | null; failures: number; results: WsRunCheck[]; createdAt: number; review?: { status: string; model: string | null; text?: string; reason?: string } | null }
export interface ChatLine {
  who: string; text: string; tone: 'you' | 'agent' | 'tool' | 'ctrl' | 'error';
  /** Tool turns: name, main argument, result text, failure and edit size. */
  tool?: string; arg?: string; result?: string; failed?: boolean; added?: number; removed?: number;
  /** Edit tools: the first lines written, for the diff preview box. */
  preview?: string[];
}
/** One leased/running task from `GET /v1/dashboard`. */
export interface WsAgent { taskId: string; title: string; model: string; state: string; startedAt: number | null; attempt: number }

export type FieldKind = 'text' | 'path' | 'select' | 'check' | 'secret';
export interface Field { key: string; label: string; kind: FieldKind; value: string; options?: string[]; placeholder?: string; hint?: string }
export type FormId =
  | 'new-project' | 'open-repo' | 'confirm-repo' | 'new-task' | 'new-session' | 'send' | 'request-changes' | 'redo-on-latest' | 'undo-integration' | 'steer' | 'edit-task'
  | 'provider-add' | 'provider-edit' | 'agent-add' | 'agent-edit' | 'account-add' | 'account-pause' | 'vault-add' | 'vault-rotate' | 'vault-export' | 'vault-import' | 'config-edit'
  | 'chat-model' | 'chat-rename' | 'knowledge' | 'router-connect';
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

export type ScreenId = 'agents' | 'center' | 'chat' | 'conn' | 'settings';
export const SCREENS: ReadonlyArray<{ id: ScreenId; fkey: string; digit: string; label: string }> = [
  { id: 'agents', fkey: 'f1', digit: '1', label: 'agents' },
  { id: 'center', fkey: 'f2', digit: '2', label: 'command center' },
  { id: 'chat', fkey: 'f3', digit: '3', label: 'chat & spec' },
  { id: 'conn', fkey: 'f4', digit: '4', label: 'connections' },
  { id: 'settings', fkey: 'f5', digit: '5', label: 'settings' },
];
export type AgentTab = 'chat' | 'raw' | 'diff' | 'info';
export const AGENT_TABS: readonly AgentTab[] = ['chat', 'raw', 'diff', 'info'];
export const CONN_TABS = ['providers', 'router', 'accounts', 'agents', 'models', 'vault'] as const;
export const SET_TABS = ['settings', 'security', 'device', 'local-models', 'plugins', 'knowledge', 'recipes', 'setup', 'about'] as const;
export type TableTab = typeof CONN_TABS[number] | typeof SET_TABS[number];
export const TAB_TITLES: Record<TableTab, string> = {
  providers: 'Providers', router: 'Free router', accounts: 'Accounts', agents: 'Agents', models: 'Models', vault: 'Vault',
  settings: 'Settings', security: 'Security', device: 'Device', 'local-models': 'Local models', plugins: 'Plugins',
  knowledge: 'Knowledge', recipes: 'Recipes', setup: 'Setup', about: 'About',
};

export type Level = 'off' | 'lite' | 'full' | 'ultra';
export const LEVELS: readonly Level[] = ['off', 'lite', 'full', 'ultra'];
export const LEVEL_NOTES: Record<Level, string> = {
  off: 'off — the agent works without the minimal-change rules',
  lite: 'lite — prefers the smallest change, explains less',
  full: 'full — smallest complete change; names what it skipped and any risk',
  ultra: 'ultra — strictest: no new abstractions, deletion first',
};

export interface SysInfo { cpu: number | null; mem: number | null; memUsed: number | null; memTotal: number | null; disk: number | null; diskFree: number | null; rx: number | null; tx: number | null; swap?: number | null; swapUsedMb?: number | null; swapTotalMb?: number | null; pressure?: 'normal' | 'elevated' | 'high' | 'unknown' }
export interface Overview {
  firstPassRate: { passed: number; decided: number } | null;
  workerUtilisation: { active: number; capacity: number | null } | null;
  freeQuotaHeadroom: Array<{ accountId: string; remaining: number | null; unit: string | null }> | null;
  integrations: { today: number | null; trend: Array<{ day: string; count: number }> } | null;
}
export interface Dash { overview: Overview | null; providers: Array<{ id: string; healthy: boolean | null; quotaUsedPct: number | null }>; freeRuns: number; paidRuns: number; tokens: Record<string, number> }
export interface Readiness { changes: Array<{ name: string; ticked: number; total: number; archived: boolean }>; hasOpenSpec: boolean; hasGraphify: boolean }
export interface TableRow { key: string; cells: string[]; tone?: string | undefined; detail: Array<[string, string]>; raw: Record<string, unknown> }
export interface TableData { status: 'loading' | 'ready' | 'error'; rows: TableRow[]; message?: string | undefined; note?: string | undefined }
export interface ChatSession { id: string; projectId: string | null; title: string; adapter: string; model: string; costClass: string; policy: string; updatedAt: number }
export interface ChatMsg { id: number; role: string; content: string; createdAt: number }
export interface ChatRoute { label: string; adapter: string; model: string; baseUrl?: string | undefined; command?: string | undefined; costClass: string; models: string[] }
export interface StepState { state: 'idle' | 'running' | 'done' | 'error'; text: string }

export interface WsState {
  cols: number; rows: number; theme: WsTheme; depth: WsDepth; ascii: boolean;
  connection: 'connecting' | 'connected' | 'unreachable';
  projects: WsProject[] | null; tasks: WsTask[] | null; sessions: WsSession[] | null; sessionsNote: string | null;
  clis: WsCli[] | null;
  scope: string | null;
  screen: ScreenId;
  // F1 Agents
  agentFocus: 'list' | 'pane'; agentSel: string | null; paneKey: string | null; expanded: string[];
  agentTab: AgentTab; paneScroll: number; filter: string; filtering: boolean;
  input: string; sent: Record<string, string>;
  detail: Record<string, DetailData>;
  events: WsEvent[];
  agents: WsAgent[] | null; activity: Record<string, string>;
  quality: Record<string, { level: Level; local: boolean }>;
  runs: Record<string, WsRun[]>;
  expandedRuns: string[];
  sys: SysInfo | null; version: string; config: Record<string, unknown> | null; dash: Dash | null; readiness: Record<string, Readiness>;
  // F2 Command Center
  centerSel: number;
  // F3 Chat & spec
  chats: ChatSession[] | null; chatSel: string | null; chatFocus: 'list' | 'input'; chatMsgs: Record<string, ChatMsg[]>;
  chatInput: string; streaming: string | null; chatBusy: boolean; chatRoute: ChatRoute | null; routes: ChatRoute[]; steps: Record<string, StepState>; chatScroll: number;
  // F4/F5 tables
  connTab: typeof CONN_TABS[number]; setTab: typeof SET_TABS[number];
  tables: Partial<Record<TableTab, TableData>>; tableSel: Partial<Record<TableTab, number>>;
  overlay: Overlay | null;
  toast: { text: string; tone: 'ok' | 'err' | 'info'; until: number } | null;
  clock: string;
}

export function createWsState(init: Partial<WsState> = {}): WsState {
  return {
    cols: 120, rows: 30, theme: 'dark', depth: 'truecolor', ascii: false, connection: 'connecting',
    projects: null, tasks: null, sessions: null, sessionsNote: null, clis: null, scope: null, screen: 'agents',
    agentFocus: 'list', agentSel: null, paneKey: null, expanded: [], agentTab: 'chat', paneScroll: 0,
    filter: '', filtering: false, input: '', sent: {}, detail: {}, events: [], agents: null, activity: {}, quality: {},
    sys: null, version: '', config: null, dash: null, readiness: {}, runs: {}, expandedRuns: [], centerSel: 0,
    chats: null, chatSel: null, chatFocus: 'list', chatMsgs: {}, chatInput: '', streaming: null, chatBusy: false, chatRoute: null, routes: [], steps: {}, chatScroll: 0,
    connTab: 'providers', setTab: 'settings', tables: {}, tableSel: {},
    overlay: null, toast: null, clock: '',
    ...init,
  };
}

/** A session whose process is up: `waiting` is running and asking the person. */
export const isLiveSession = (status: string): boolean => status === 'running' || status === 'waiting';

// ---- status vocabulary
export function statusLabel(status: string): string {
  switch (status) {
    case 'leased': return 'running';
    case 'checkpointed': return 'paused';
    case 'awaiting-review': return 'review';
    case 'escalated': return 'needs you';
    case 'approved-merge': return 'merged';
    case 'retryable': return 'retry';
    default: return status;
  }
}
export function statusGlyph(status: string, ascii: boolean): string {
  if (ascii) {
    switch (status) {
      case 'running': case 'leased': case 'checkpointed': case 'working': return '>';
      case 'awaiting-review': case 'escalated': case 'waiting': case 'review': return '?';
      case 'reviewed': case 'approved-merge': case 'integrated': case 'done': return 'v';
      case 'failed': case 'rejected': case 'killed': return 'x';
      case 'blocked': case 'retryable': case 'draft': return '!';
      default: return 'o';
    }
  }
  switch (status) {
    case 'running': case 'leased': case 'checkpointed': case 'working': return '◐';
    case 'awaiting-review': case 'review': return '◆';
    case 'escalated': case 'blocked': case 'retryable': case 'waiting': case 'draft': return '!';
    case 'reviewed': case 'approved-merge': case 'integrated': case 'done': return '●';
    case 'failed': case 'rejected': case 'killed': return '✖';
    default: return '○';
  }
}
const GROUP_RANK: Record<string, number> = {
  escalated: 0, running: 1, leased: 1, checkpointed: 1, 'awaiting-review': 2, reviewed: 3, blocked: 4, retryable: 4,
  ready: 5, draft: 6, failed: 7, rejected: 7, cancelled: 8, integrated: 9, 'approved-merge': 10,
};
const rank = (s: string): number => GROUP_RANK[s] ?? 8;

const matches = (needle: string, ...hay: Array<string | null | undefined>): boolean => {
  const n = needle.trim().toLowerCase();
  return n === '' || hay.some((h) => (h ?? '').toLowerCase().includes(n));
};

/** The project the screens talk about: the scope, else the first project. */
export function currentProject(s: WsState): string | null {
  return s.scope ?? s.projects?.[0]?.id ?? null;
}
export function scopedTasks(s: WsState): WsTask[] {
  const p = currentProject(s);
  return (s.tasks ?? []).filter((t) => p === null || t.projectId === p);
}
export function scopedEvents(s: WsState): WsEvent[] {
  const p = currentProject(s);
  return s.events.filter((e) => p === null || e.projectId === null || e.projectId === p);
}

/** Live session attached to a task, if any. */
export function sessionForTask(s: WsState, taskId: string): WsSession | null {
  return (s.sessions ?? []).find((x) => x.taskId === taskId && isLiveSession(x.status)) ?? (s.sessions ?? []).find((x) => x.taskId === taskId) ?? null;
}

// ---- F1 Agents
export type AgentState = 'working' | 'waiting' | 'review' | 'done' | 'idle' | 'failed';
export interface AgentRow {
  key: string; projectId: string; name: string; state: AgentState; cli: string; model: string | null; since: number | null;
  task: WsTask | null; session: WsSession | null; prompt: string; output: string;
}
const ACTIVE_TASK = new Set(['leased', 'running', 'checkpointed', 'awaiting-review', 'escalated', 'blocked', 'retryable']);

export function taskState(status: string): AgentState {
  if (status === 'awaiting-review' || status === 'escalated') return 'review';
  if (status === 'blocked' || status === 'retryable') return 'waiting';
  if (status === 'reviewed' || status === 'integrated' || status === 'approved-merge') return 'done';
  if (status === 'failed' || status === 'rejected') return 'failed';
  if (status === 'leased' || status === 'running' || status === 'checkpointed') return 'working';
  return 'idle';
}
function sessionState(x: WsSession, task: WsTask | null): AgentState {
  if (x.status === 'waiting') return 'waiting';
  const ts = task === null ? null : taskState(task.status);
  if (x.status === 'running') {
    if (x.agentId === 'shell') return 'idle';
    return ts === 'review' ? 'review' : 'working';
  }
  if (ts === 'done' || ts === 'review') return ts;
  if (x.status === 'failed' || (x.exitCode !== null && x.exitCode !== 0)) return 'failed';
  return x.status === 'exited' ? 'done' : 'idle';
}
const AGENT_RANK: Record<AgentState, number> = { waiting: 0, working: 1, review: 2, failed: 3, done: 4, idle: 5 };

/** Every agent: a session, or an active task without one (plus a task opened from the Command Center). */
export function agentRows(s: WsState): AgentRow[] {
  const tasks = new Map((s.tasks ?? []).map((t) => [t.id, t]));
  const dash = new Map((s.agents ?? []).map((a) => [a.taskId, a]));
  const lastEvent = (taskId: string | null): string => (taskId === null ? '' : s.events.findLast((e) => e.taskId === taskId)?.text ?? '');
  const rows: AgentRow[] = [];
  const shown = new Set<string>();
  // One row per task: its live session if any, else the newest.
  const sessions = [...(s.sessions ?? [])].sort((a, b) => Number(isLiveSession(b.status)) - Number(isLiveSession(a.status)) || b.createdAt - a.createdAt);
  for (const x of sessions) {
    const task = x.taskId === null ? null : tasks.get(x.taskId) ?? null;
    if (x.taskId !== null && shown.has(x.taskId)) continue;
    if (x.taskId !== null) shown.add(x.taskId);
    const key = `session:${x.id}`;
    rows.push({
      key, projectId: x.projectId, name: x.name, state: sessionState(x, task), cli: x.agentId === 'shell' ? 'terminal' : x.agentId, model: x.model,
      since: x.createdAt || null, task, session: x, prompt: s.sent[key] ?? task?.title ?? task?.objective ?? '',
      output: s.activity[key] || lastEvent(x.taskId),
    });
  }
  for (const t of s.tasks ?? []) {
    if (shown.has(t.id)) continue;
    const key = `task:${t.id}`;
    if (!ACTIVE_TASK.has(t.status) && s.paneKey !== key) continue;
    const d = dash.get(t.id);
    rows.push({
      key, projectId: t.projectId, name: t.id, state: taskState(t.status), cli: t.agentId ?? 'auto', model: t.model ?? (d?.model || null),
      since: d?.startedAt ?? t.updatedAt ?? t.createdAt ?? null, task: t, session: null, prompt: s.sent[key] ?? t.title ?? t.objective ?? '',
      output: s.activity[key] || lastEvent(t.id),
    });
  }
  return rows
    .filter((r) => matches(s.filter, r.name, r.cli, r.prompt, r.task?.title))
    .sort((a, b) => AGENT_RANK[a.state] - AGENT_RANK[b.state] || (b.since ?? 0) - (a.since ?? 0) || a.key.localeCompare(b.key));
}

export type ListItem =
  | { kind: 'agent'; key: string; row: AgentRow }
  | { kind: 'project'; key: string; projectId: string; agents: AgentRow[]; open: boolean }
  | { kind: 'sep'; key: string };

/** The left list in display order: the current project's agents, then the other projects (collapsed unless expanded). */
export function agentItems(s: WsState): ListItem[] {
  const rows = agentRows(s);
  const cur = currentProject(s);
  const out: ListItem[] = rows.filter((r) => r.projectId === cur).map((row) => ({ kind: 'agent', key: row.key, row }));
  const others = (s.projects ?? []).filter((p) => p.id !== cur);
  if (others.length > 0) out.push({ kind: 'sep', key: 'sep' });
  for (const p of others) {
    const agents = rows.filter((r) => r.projectId === p.id);
    const open = s.expanded.includes(p.id);
    out.push({ kind: 'project', key: `project:${p.id}`, projectId: p.id, agents, open });
    if (open) for (const row of agents) out.push({ kind: 'agent', key: row.key, row });
  }
  return out;
}
export const selectable = (it: ListItem): boolean => it.kind !== 'sep';

export function agentCursor(s: WsState): number {
  const items = agentItems(s);
  const i = s.agentSel === null ? -1 : items.findIndex((it) => it.key === s.agentSel);
  if (i >= 0) return i;
  const pane = s.paneKey === null ? -1 : items.findIndex((it) => it.key === s.paneKey);
  if (pane >= 0) return pane;
  return Math.max(0, items.findIndex(selectable));
}
export function selectedItem(s: WsState): ListItem | null {
  return agentItems(s)[agentCursor(s)] ?? null;
}

/** The agent the right pane shows. */
export function paneAgent(s: WsState): AgentRow | null {
  const rows = agentRows({ ...s, filter: '' });
  const sel = selectedItem(s);
  const want = s.paneKey ?? (sel?.kind === 'agent' ? sel.key : null);
  return rows.find((r) => r.key === want) ?? rows.find((r) => r.projectId === currentProject(s)) ?? null;
}

export function agentCounts(s: WsState): Record<AgentState, number> & { total: number } {
  const c = { working: 0, waiting: 0, review: 0, done: 0, idle: 0, failed: 0, total: 0 };
  for (const r of agentRows({ ...s, filter: '' }).filter((r) => r.projectId === currentProject(s))) { c[r.state] += 1; c.total += 1; }
  return c;
}

export function levelFor(s: WsState, projectId: string | null): { level: Level; local: boolean } {
  return (projectId === null ? undefined : s.quality[projectId]) ?? { level: 'full', local: true };
}

// ---- F2 Command Center
export function centerTasks(s: WsState): WsTask[] {
  return scopedTasks(s)
    .filter((t) => matches(s.filter, t.id, t.title, t.status))
    .sort((a, b) => rank(a.status) - rank(b.status) || (b.updatedAt ?? 0) - (a.updatedAt ?? 0) || a.id.localeCompare(b.id));
}
export const missingDetail = (t: WsTask): boolean => t.status === 'draft' && (!t.objective || !t.acceptance);
export const selectedTask = (s: WsState): WsTask | null => centerTasks(s)[Math.min(s.centerSel, centerTasks(s).length - 1)] ?? null;

export const taskRuns = (s: WsState, taskId: string): WsRun[] => s.runs[taskId] ?? [];
export const isRunsExpanded = (s: WsState, taskId: string): boolean => s.expandedRuns.includes(taskId);

/** Counts over the current project's tasks: the one source for every count. */
export function counts(s: WsState): { running: number; review: number; blocked: number; failed: number; ready: number; draft: number; needsInput: number; integrated: number; done: number; total: number } {
  const c = { running: 0, review: 0, blocked: 0, failed: 0, ready: 0, draft: 0, needsInput: 0, integrated: 0, done: 0, total: 0 };
  for (const t of scopedTasks(s)) {
    c.total += 1;
    const st = t.status;
    if (st === 'running' || st === 'leased' || st === 'checkpointed') c.running += 1;
    else if (st === 'awaiting-review' || st === 'escalated') c.review += 1;
    else if (st === 'blocked' || st === 'retryable') c.blocked += 1;
    else if (st === 'failed' || st === 'rejected') c.failed += 1;
    else if (st === 'ready') c.ready += 1;
    else if (st === 'draft') c.draft += 1;
    if (st === 'integrated') c.integrated += 1;
    if (st === 'integrated' || st === 'approved-merge' || st === 'reviewed') c.done += 1;
    if (missingDetail(t)) c.needsInput += 1;
  }
  return c;
}

export interface NeedsItem { id: 'review' | 'integrate' | 'conflict' | 'fill' | 'merge'; glyph: string; text: string; key: string; label: string; taskId?: string | undefined }
export function needsYou(s: WsState): NeedsItem[] {
  const out: NeedsItem[] = [];
  for (const t of scopedTasks(s).filter((x) => x.status === 'awaiting-review' || x.status === 'escalated')) {
    out.push({ id: 'review', glyph: '◆', text: `Review “${t.title ?? t.id}”`, key: 'a', label: 'approve', taskId: t.id });
  }
  // Same list as the web's "Ready to integrate": a passed review waits for the person to integrate it.
  for (const t of scopedTasks(s).filter((x) => x.status === 'reviewed')) {
    // integration-conflict-redo: a refused integration offers redo instead of the same failing integrate.
    if (t.lastIntegrationConflict) { out.push({ id: 'conflict', glyph: '⚠', text: `Conflict “${t.title ?? t.id}”`, key: 'r', label: 'redo', taskId: t.id }); continue; }
    out.push({ id: 'integrate', glyph: '✓', text: `Integrate “${t.title ?? t.id}”`, key: 'i', label: 'integrate', taskId: t.id });
  }
  const c = counts(s);
  if (c.needsInput > 0) out.push({ id: 'fill', glyph: '!', text: `${c.needsInput} draft${c.needsInput === 1 ? ' needs' : 's need'} an objective`, key: 'enter', label: 'fill in' });
  if (c.integrated > 0) {
    const target = (s.projects ?? []).find((p) => p.id === currentProject(s))?.branch ?? 'main';
    out.push({ id: 'merge', glyph: '⇅', text: `ai/integration is ${c.integrated} ahead of ${target}`, key: 'M', label: 'merge' });
  }
  return out;
}

// ---- F4/F5 tables
export function tableTab(s: WsState): TableTab {
  return s.screen === 'conn' ? s.connTab : s.setTab;
}
export function tableRows(s: WsState, tab: TableTab = tableTab(s)): TableRow[] {
  const rows = s.tables[tab]?.rows ?? [];
  return s.filter === '' ? rows : rows.filter((r) => matches(s.filter, ...r.cells));
}
export function tableCursor(s: WsState, tab: TableTab = tableTab(s)): number {
  return Math.max(0, Math.min(tableRows(s, tab).length - 1, s.tableSel[tab] ?? 0));
}
export function selectedTableRow(s: WsState): TableRow | null {
  return tableRows(s)[tableCursor(s)] ?? null;
}

// ---- F3 Chat & spec
export function visibleChats(s: WsState): ChatSession[] {
  // Chats belong to a project, as in the web: another project's chats never show here.
  return [...(s.chats ?? [])].filter((c) => c.projectId === currentProject(s) && matches(s.filter, c.title, c.model)).sort((a, b) => b.updatedAt - a.updatedAt);
}
export const chatSession = (s: WsState): ChatSession | null => (s.chats ?? []).find((c) => c.id === s.chatSel && c.projectId === currentProject(s)) ?? null;

// ---- reducer
export type WsAction =
  | { type: 'resize'; cols: number; rows: number }
  | { type: 'patch'; patch: Partial<WsState> }
  | { type: 'screen'; screen: ScreenId }
  | { type: 'move'; delta: number | 'top' | 'bottom' }
  | { type: 'selectAgent'; key: string }
  | { type: 'detail'; key: string; data: DetailData }
  | { type: 'events'; events: WsEvent[] }
  | { type: 'overlay'; overlay: Overlay | null }
  | { type: 'toast'; text: string; tone: 'ok' | 'err' | 'info'; now: number }
  | { type: 'upsertTask'; task: WsTask }
  | { type: 'table'; tab: TableTab; data: TableData }
  | { type: 'runs'; taskId: string; runs: WsRun[] }
  | { type: 'toggleRuns'; taskId: string };

export const EVENTS_MAX = 500;

const clamp = (n: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, n));

function pick(s: WsState, key: string): WsState {
  const item = agentItems(s).find((it) => it.key === key);
  return { ...s, agentSel: key, ...(item?.kind === 'agent' && key !== s.paneKey ? { paneKey: key, paneScroll: 0 } : {}) };
}

function moveAgents(s: WsState, delta: number | 'top' | 'bottom'): WsState {
  const items = agentItems(s);
  const idx = items.map((it, i) => (selectable(it) ? i : -1)).filter((i) => i >= 0);
  if (idx.length === 0) return s;
  const cur = idx.indexOf(agentCursor(s));
  const at = delta === 'top' ? 0 : delta === 'bottom' ? idx.length - 1 : clamp((cur < 0 ? 0 : cur) + delta, 0, idx.length - 1);
  return pick(s, items[idx[at] as number]!.key);
}

export function reduce(s: WsState, a: WsAction): WsState {
  switch (a.type) {
    case 'resize': return { ...s, cols: a.cols, rows: a.rows };
    case 'patch': {
      const next = { ...s, ...a.patch };
      // A refreshed task list re-sorts (an approved task moves down): keep the cursor on the same task, so i integrates it.
      if (a.patch.tasks !== undefined && a.patch.centerSel === undefined) {
        const id = selectedTask(s)?.id;
        const at = id === undefined ? -1 : centerTasks(next).findIndex((t) => t.id === id);
        if (at >= 0) next.centerSel = at;
      }
      return next;
    }
    case 'screen': return a.screen === s.screen ? s : { ...s, screen: a.screen, filter: '', filtering: false };
    case 'selectAgent': return pick(s, a.key);
    case 'move': {
      if (s.screen === 'agents') {
        if (s.agentFocus === 'pane') {
          // Chat and Raw CLI follow the newest line: their scroll counts up from the bottom.
          const tail = s.agentTab === 'chat' || s.agentTab === 'raw';
          if (a.delta === 'top') return { ...s, paneScroll: tail ? Number.MAX_SAFE_INTEGER : 0 };
          if (a.delta === 'bottom') return { ...s, paneScroll: tail ? 0 : Number.MAX_SAFE_INTEGER };
          return { ...s, paneScroll: clamp(Math.min(s.paneScroll, 100_000) + (tail ? -a.delta : a.delta), 0, Number.MAX_SAFE_INTEGER) };
        }
        return moveAgents(s, a.delta);
      }
      if (s.screen === 'center') {
        const last = Math.max(0, centerTasks(s).length - 1);
        return { ...s, centerSel: a.delta === 'top' ? 0 : a.delta === 'bottom' ? last : clamp(s.centerSel + a.delta, 0, last) };
      }
      if (s.screen === 'chat') {
        if (s.chatFocus === 'input') {
          if (a.delta === 'top') return { ...s, chatScroll: Number.MAX_SAFE_INTEGER };
          if (a.delta === 'bottom') return { ...s, chatScroll: 0 };
          return { ...s, chatScroll: clamp(Math.min(s.chatScroll, 100_000) - a.delta, 0, Number.MAX_SAFE_INTEGER) };
        }
        const list = visibleChats(s);
        if (list.length === 0) return s;
        const cur = Math.max(0, list.findIndex((c) => c.id === s.chatSel));
        const at = a.delta === 'top' ? 0 : a.delta === 'bottom' ? list.length - 1 : clamp(cur + a.delta, 0, list.length - 1);
        return { ...s, chatSel: list[at]!.id, chatScroll: 0 };
      }
      const tab = tableTab(s);
      const last = Math.max(0, tableRows(s, tab).length - 1);
      const cur = tableCursor(s, tab);
      return { ...s, tableSel: { ...s.tableSel, [tab]: a.delta === 'top' ? 0 : a.delta === 'bottom' ? last : clamp(cur + a.delta, 0, last) } };
    }
    case 'detail': return { ...s, detail: { ...s.detail, [a.key]: a.data } };
    case 'events': {
      const all = [...s.events, ...a.events];
      return { ...s, events: all.length > EVENTS_MAX ? all.slice(-EVENTS_MAX) : all };
    }
    case 'overlay': return { ...s, overlay: a.overlay };
    case 'toast': return { ...s, toast: { text: a.text, tone: a.tone, until: a.now + (a.tone === 'err' ? 8000 : 4000) } };
    case 'upsertTask': {
      const next = { ...s, tasks: [...(s.tasks ?? []).filter((t) => t.id !== a.task.id), a.task] };
      return { ...next, centerSel: Math.max(0, centerTasks(next).findIndex((t) => t.id === a.task.id)) };
    }
    case 'table': return { ...s, tables: { ...s.tables, [a.tab]: a.data } };
    case 'runs': return { ...s, runs: { ...s.runs, [a.taskId]: a.runs } };
    case 'toggleRuns': return { ...s, expandedRuns: s.expandedRuns.includes(a.taskId) ? s.expandedRuns.filter((x) => x !== a.taskId) : [...s.expandedRuns, a.taskId] };
  }
}
