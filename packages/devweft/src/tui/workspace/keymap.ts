// The one workspace keymap (tui-lazygit-redesign; DW-026, ADR-020): keys,
// footer hints, help and palette are all generated from BINDINGS, so a hint
// can never advertise a command that does not exist (TUI-20, TUI-21).
import type { WsState } from './store.ts';
import { selectedRow, subject } from './store.ts';

export type Scope = 'global' | 'projects' | 'sessions' | 'tasks' | 'detail' | 'diff' | 'progress';
export interface Binding {
  id: string;
  keys: string[];
  label: string;
  help: string;
  scope: Scope;
  /** Also offered in the palette from any panel. */
  anywhere?: boolean;
  /** Hidden from the palette (movement keys). */
  noPalette?: boolean;
  /** null = can act; a string says why not (shown instead of acting). */
  check?: (s: WsState) => string | null;
}

const taskOf = (s: WsState): { id: string; status: string } | null => {
  const sub = subject(s);
  return sub.kind === 'task' ? sub.task : null;
};
const sessionOf = (s: WsState): { id: string; status: string } | null => {
  const sub = subject(s);
  return sub.kind === 'session' ? sub.session : null;
};
const taskIn = (verb: string, ok: readonly string[]) => (s: WsState): string | null => {
  const t = taskOf(s);
  if (t === null) return 'select a task first';
  return ok.includes(t.status) ? null : `cannot ${verb} ${t.id}: it is ${t.status}`;
};
const needSession = (verb: string, ok?: readonly string[]) => (s: WsState): string | null => {
  if (s.sessionsNote !== null) return s.sessionsNote;
  const x = sessionOf(s);
  if (x === null) return 'select a session first';
  return ok === undefined || ok.includes(x.status) ? null : `cannot ${verb} ${x.id}: it is ${x.status}`;
};
const needProject = (s: WsState): string | null => (s.projects !== null && s.projects.length > 0 ? null : 'add a project first (n or o in Projects)');
const sessionsOk = (s: WsState): string | null => s.sessionsNote ?? needProject(s);

export const LIVE = ['ready', 'leased', 'running', 'checkpointed', 'blocked', 'retryable'] as const;

export const BINDINGS: readonly Binding[] = [
  // projects
  { id: 'project.select', keys: ['enter'], label: 'scope', help: 'Show only this project (or all projects)', scope: 'projects' },
  { id: 'project.new', keys: ['n'], label: 'new project', help: 'Create a folder with a git repo and register it', scope: 'projects', anywhere: true },
  { id: 'project.open', keys: ['o'], label: 'open repo', help: 'Register an existing repository', scope: 'projects', anywhere: true },
  // sessions
  { id: 'session.attach', keys: ['enter'], label: 'attach', help: 'Take over the terminal (detach: Ctrl-b d)', scope: 'sessions', check: needSession('attach', ['running', 'waiting']) },
  { id: 'session.new', keys: ['n'], label: 'new session', help: 'Start an interactive agent (CLI, model, prompt, worktree)', scope: 'sessions', anywhere: true, check: sessionsOk },
  { id: 'session.send', keys: ['s'], label: 'send', help: 'Type one line into the session', scope: 'sessions', check: needSession('send to', ['running', 'waiting']) },
  { id: 'session.kill', keys: ['x'], label: 'kill', help: 'Stop the session (confirm)', scope: 'sessions', check: needSession('kill', ['running', 'waiting']) },
  { id: 'session.revive', keys: ['v'], label: 'revive', help: 'Continue a stopped session', scope: 'sessions', check: needSession('revive', ['exited', 'killed', 'failed']) },
  // tasks
  { id: 'task.open', keys: ['enter'], label: 'open', help: 'Focus the detail (chat, diff, logs)', scope: 'tasks', check: (s) => (taskOf(s) === null ? 'no task selected' : null) },
  { id: 'task.new', keys: ['n'], label: 'new task', help: 'Create a task (title, objective, agent, model)', scope: 'tasks', anywhere: true, check: needProject },
  { id: 'task.start', keys: ['s'], label: 'start', help: 'Mark a draft ready (or resume a paused task)', scope: 'tasks', check: (s) => {
    const why = taskIn('start', ['draft', 'checkpointed', 'blocked'])(s);
    const sub = subject(s);
    if (why !== null || sub.kind !== 'task' || sub.task.status !== 'draft') return why;
    // The scheduler never promotes an incomplete draft, so say so instead of "started".
    const missing = [...(sub.task.objective ? [] : ['objective']), ...(sub.task.acceptance ? [] : ['acceptance criteria'])];
    return missing.length === 0 ? null : `cannot start ${sub.task.id}: add ${missing.join(' and ')} (devweft task edit)`;
  } },
  { id: 'task.approve', keys: ['a'], label: 'approve', help: 'Approve the review (confirm)', scope: 'tasks', check: taskIn('approve', ['awaiting-review']) },
  { id: 'task.changes', keys: ['x'], label: 'request changes', help: 'Send the task back with a comment', scope: 'tasks', check: taskIn('request changes on', ['awaiting-review', 'reviewed']) },
  { id: 'task.integrate', keys: ['i'], label: 'integrate', help: 'Merge a reviewed task into ai/integration (confirm)', scope: 'tasks', check: taskIn('integrate', ['reviewed']) },
  { id: 'task.merge', keys: ['M'], label: 'merge into main', help: 'Merge ai/integration into the target branch and approve merged tasks (confirm)', scope: 'tasks', check: taskIn('merge', ['integrated']) },
  { id: 'task.diff', keys: ['d'], label: 'diff', help: 'Show the changes the agent made', scope: 'tasks', check: (s) => (taskOf(s) === null ? 'no task selected' : null) },
  { id: 'task.steer', keys: ['m'], label: 'message', help: 'Leave a note the agent reads on its next call', scope: 'tasks', check: (s) => {
    const t = taskOf(s);
    if (t === null) return 'select a task first';
    return (LIVE as readonly string[]).includes(t.status) ? null : `No agent is running ${t.id} (${t.status}). Press s to start it first.`;
  } },
  { id: 'task.cancel', keys: ['c'], label: 'cancel', help: 'Cancel the task (confirm)', scope: 'tasks', check: taskIn('cancel', ['draft', 'ready', 'leased', 'running', 'checkpointed', 'blocked', 'retryable', 'awaiting-review', 'escalated']) },
  { id: 'task.retry', keys: ['R'], label: 'retry', help: 'Run a failed task again (confirm)', scope: 'tasks', check: taskIn('retry', ['failed', 'rejected', 'retryable', 'blocked']) },
  { id: 'task.hold', keys: ['H'], label: 'hold', help: 'Keep the task from being scheduled (confirm)', scope: 'tasks', check: taskIn('hold', ['draft', 'ready', 'blocked', 'retryable']) },
  { id: 'task.release', keys: ['U'], label: 'release hold', help: 'Let a held task be scheduled again', scope: 'tasks', check: taskIn('release the hold on', ['draft', 'ready', 'blocked', 'retryable']) },
  { id: 'task.delete', keys: ['D'], label: 'delete', help: 'Delete the task (confirm, cannot be undone)', scope: 'tasks', check: taskIn('delete', ['draft', 'ready', 'cancelled', 'failed', 'rejected']) },
  { id: 'workspace.learn', keys: ['L'], label: 'learn', help: 'Open Learn missions', scope: 'global', anywhere: true },
  // progress view
  { id: 'progress.open', keys: ['enter'], label: 'open', help: 'Open the task, or attach to the session', scope: 'progress' },
  { id: 'progress.newTask', keys: ['n'], label: 'new task', help: 'Create a task', scope: 'progress', noPalette: true, check: needProject },
  // diff tab (detail focused)
  { id: 'diff.nextFile', keys: ['J'], label: 'next file', help: 'Next changed file', scope: 'diff' },
  { id: 'diff.prevFile', keys: ['K'], label: 'prev file', help: 'Previous changed file', scope: 'diff' },
  { id: 'diff.nextHunk', keys: ['n'], label: 'next hunk', help: 'Jump to the next hunk', scope: 'diff' },
  { id: 'diff.prevHunk', keys: ['p'], label: 'prev hunk', help: 'Jump to the previous hunk', scope: 'diff' },
  // global
  { id: 'focus.next', keys: ['tab'], label: 'next pane', help: 'Focus the next pane', scope: 'global', noPalette: true },
  { id: 'focus.prev', keys: ['shift-tab'], label: 'prev pane', help: 'Focus the previous pane', scope: 'global', noPalette: true },
  { id: 'focus.projects', keys: ['1'], label: 'projects', help: 'Focus Projects', scope: 'global' },
  { id: 'focus.sessions', keys: ['2'], label: 'sessions', help: 'Focus Sessions', scope: 'global' },
  { id: 'focus.tasks', keys: ['3'], label: 'tasks', help: 'Focus Tasks', scope: 'global' },
  { id: 'view.progress', keys: ['4'], label: 'progress', help: 'Progress: which agent is doing what (toggle)', scope: 'global', anywhere: true },
  { id: 'focus.detail', keys: ['l', 'right'], label: 'detail', help: 'Focus the detail pane', scope: 'global' },
  { id: 'tab.prev', keys: ['['], label: 'prev tab', help: 'Previous detail tab', scope: 'global', noPalette: true },
  { id: 'tab.next', keys: [']'], label: 'next tab', help: 'Next detail tab', scope: 'global', noPalette: true },
  { id: 'move.down', keys: ['j', 'down'], label: 'down', help: 'Move down (display order)', scope: 'global', noPalette: true },
  { id: 'move.up', keys: ['k', 'up'], label: 'up', help: 'Move up', scope: 'global', noPalette: true },
  { id: 'move.top', keys: ['g', 'home'], label: 'top', help: 'First row', scope: 'global', noPalette: true },
  { id: 'move.bottom', keys: ['G', 'end'], label: 'bottom', help: 'Last row', scope: 'global', noPalette: true },
  { id: 'page.down', keys: ['pagedown', 'ctrl-d'], label: 'page down', help: 'Page down', scope: 'global', noPalette: true },
  { id: 'page.up', keys: ['pageup', 'ctrl-u'], label: 'page up', help: 'Page up', scope: 'global', noPalette: true },
  { id: 'back', keys: ['esc', 'h', 'left'], label: 'back', help: 'Close / clear filter / back to the list', scope: 'global', noPalette: true },
  { id: 'filter', keys: ['/'], label: 'filter', help: 'Filter the focused list', scope: 'global', check: (s) => (s.focus === 'detail' || s.progress ? 'focus a list to filter it' : null) },
  { id: 'palette', keys: [':', 'ctrl-k'], label: 'commands', help: 'Command palette', scope: 'global', noPalette: true },
  { id: 'help', keys: ['?'], label: 'help', help: 'This help', scope: 'global' },
  { id: 'zoom', keys: ['z'], label: 'zoom', help: 'Detail full screen (toggle)', scope: 'global' },
  { id: 'theme', keys: ['T'], label: 'theme', help: 'Cycle dark / light / high-contrast', scope: 'global' },
  { id: 'refresh', keys: ['ctrl-r'], label: 'refresh', help: 'Reload projects, tasks and sessions', scope: 'global' },
  { id: 'quit', keys: ['q', 'ctrl-c'], label: 'quit', help: 'Quit', scope: 'global' },
];

export function bindingById(id: string): Binding {
  const b = BINDINGS.find((x) => x.id === id);
  if (!b) throw new Error(`unknown binding ${id}`);
  return b;
}

/** Scopes active now, most specific first. */
export function activeScopes(s: WsState): Scope[] {
  if (s.progress) return ['progress', 'global'];
  if (s.focus !== 'detail') return [s.focus, 'global'];
  const sub = subject(s);
  const list: Scope = sub.kind === 'task' ? 'tasks' : sub.kind === 'session' ? 'sessions' : 'projects';
  return [...(s.tab === 'diff' && sub.kind === 'task' ? ['diff' as Scope] : []), 'detail', list, 'global'];
}

export function resolveKey(s: WsState, token: string): Binding | null {
  for (const scope of activeScopes(s)) {
    // Enter on a list row only in its own panel; detail Enter does nothing.
    if (token === 'enter' && s.focus === 'detail' && scope !== 'sessions') continue;
    const b = BINDINGS.find((x) => x.scope === scope && x.keys.includes(token));
    if (b) return b;
  }
  return null;
}

export const canRun = (s: WsState, b: Binding): string | null => (b.check ? b.check(s) : null);

const FOOTER_GLOBALS = ['filter', 'palette', 'help', 'quit'];
const KEY_NAMES: Record<string, string> = { enter: '⏎', esc: 'Esc', tab: 'Tab', 'shift-tab': 'S-Tab', down: '↓', up: '↑', left: '←', right: '→', pagedown: 'PgDn', pageup: 'PgUp', home: 'Home', end: 'End' };
export const keyLabel = (k: string): string => KEY_NAMES[k] ?? (k.startsWith('ctrl-') ? `^${k.slice(5).toUpperCase()}` : k);

/** Footer chips: valid context actions first, then a few globals (TUI-33: no telemetry). */
export function footerBindings(s: WsState): Binding[] {
  const scopes: Scope[] = activeScopes(s).filter((x) => x !== 'global');
  const ctx = scopes.flatMap((sc) => BINDINGS.filter((b) => b.scope === sc && canRun(s, b) === null && !(b.id === 'task.open' && s.focus === 'detail')));
  const seen = new Set<string>();
  const out: Binding[] = [];
  for (const b of ctx) {
    const k = b.keys[0] as string;
    if (seen.has(k)) continue; // first (most specific) meaning wins, as resolveKey does
    if (k === 'enter' && s.focus === 'detail' && b.scope !== 'sessions') continue;
    seen.add(k);
    out.push(b);
  }
  if (s.focus === 'detail' || s.progress) out.push(bindingById('back'));
  for (const id of FOOTER_GLOBALS) {
    const b = bindingById(id);
    if (canRun(s, b) === null) out.push(b);
  }
  return out;
}

/** Palette rows: commands valid here, plus "anywhere" commands. Only real commands (TUI-20). */
export function paletteCommands(s: WsState, text: string): Binding[] {
  const scopes = activeScopes(s);
  const needle = text.trim().toLowerCase();
  const seen = new Set<string>();
  const out: Binding[] = [];
  for (const b of BINDINGS) {
    if (b.noPalette || seen.has(b.id)) continue;
    if (!(scopes.includes(b.scope) || b.anywhere)) continue;
    if (canRun(s, b) !== null && !b.anywhere) continue;
    if (needle !== '' && !`${b.label} ${b.help} ${b.id}`.toLowerCase().includes(needle)) continue;
    seen.add(b.id);
    out.push(b);
  }
  return out;
}

const SCOPE_TITLES: Record<Scope, string> = { projects: 'Projects panel', sessions: 'Sessions panel', tasks: 'Tasks panel', diff: 'Diff tab (detail focused)', detail: 'Detail', progress: 'Progress view (4)', global: 'Everywhere' };

/** Help lines generated from BINDINGS: one meaning per key per scope (TUI-21). */
export function helpLines(): Array<{ heading?: string; key?: string; text?: string }> {
  const out: Array<{ heading?: string; key?: string; text?: string }> = [];
  for (const scope of ['projects', 'sessions', 'tasks', 'progress', 'diff', 'global'] as Scope[]) {
    out.push({ heading: SCOPE_TITLES[scope] });
    for (const b of BINDINGS.filter((x) => x.scope === scope)) out.push({ key: b.keys.map(keyLabel).join(' '), text: b.help });
  }
  out.push({ heading: 'Mouse' });
  out.push({ key: 'click', text: 'Focus a pane and select the row under the pointer' });
  out.push({ key: 'double-click', text: 'Open (task), attach (session), scope (project)' });
  out.push({ key: 'wheel', text: 'Scroll the pane under the pointer' });
  out.push({ key: 'click outside', text: 'Close a dialog' });
  return out;
}

/** Normalised key token from Ink's useInput arguments. */
export function keyToken(input: string, key: { upArrow?: boolean; downArrow?: boolean; leftArrow?: boolean; rightArrow?: boolean; pageUp?: boolean; pageDown?: boolean; home?: boolean; end?: boolean; return?: boolean; escape?: boolean; tab?: boolean; shift?: boolean; ctrl?: boolean; backspace?: boolean; delete?: boolean }): string {
  if (key.upArrow) return 'up';
  if (key.downArrow) return 'down';
  if (key.leftArrow) return 'left';
  if (key.rightArrow) return 'right';
  if (key.pageUp) return 'pageup';
  if (key.pageDown) return 'pagedown';
  if (key.home) return 'home';
  if (key.end) return 'end';
  if (key.return) return 'enter';
  if (key.escape) return 'esc';
  if (key.tab) return key.shift ? 'shift-tab' : 'tab';
  if (key.backspace || key.delete) return 'backspace';
  if (key.ctrl && input.length === 1) return `ctrl-${input.toLowerCase()}`;
  return input;
}

type KeyFlags = Parameters<typeof keyToken>[1];
/**
 * Split one stdin chunk into single keys. Ink 8 already splits escape sequences, Ctrl-C and
 * backspace, but leaves plain runs ("jj", "\t\t", "a\r") whole. Text typed into a form stays
 * whole unless it holds Tab or Enter, so a paste lands as one edit.
 */
export function splitKeys(input: string, key: KeyFlags, textMode: boolean): Array<[string, KeyFlags]> {
  const special = key.ctrl === true || key.escape === true || key.upArrow === true || key.downArrow === true || key.leftArrow === true || key.rightArrow === true || key.pageUp === true || key.pageDown === true || key.home === true || key.end === true || key.backspace === true || key.delete === true;
  const chars = [...input];
  if (chars.length <= 1 || special || (textMode && !/[\t\r]/.test(input))) return [[input, key]];
  return chars.map((ch): [string, KeyFlags] => [ch, ch === '\t' ? { tab: true } : ch === '\r' ? { return: true } : {}]);
}

/** The row the selection points at, for confirm prompts that name their target. */
export function targetLabel(s: WsState): string {
  const row = selectedRow(s, s.lastList);
  if (row === null) return '';
  if (row.panel === 'tasks') return `${row.task.id}${row.task.title ? ` — ${row.task.title}` : ''}`;
  if (row.panel === 'sessions') return `${row.session.name} (${row.session.id})`;
  return row.project?.id ?? 'all projects';
}
