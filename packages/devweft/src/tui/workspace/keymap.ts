// The one workspace keymap (tui-agents-command-center; DW-026, ADR-020): keys,
// footer hints, help and palette are all generated from BINDINGS, so a hint
// can never advertise a command that does not exist.
import type { WsState, WsTask } from './store.ts';
import { centerTasks, isLiveSession, paneAgent, selectedItem, selectedTableRow, selectedTask, tableTab } from './store.ts';

export type Scope =
  | 'global' | 'agents' | 'agents.list' | 'agents.pane' | 'agents.diff' | 'center' | 'chat' | 'chat.list' | 'chat.input' | 'table'
  | `conn.${'providers' | 'router' | 'accounts' | 'agents' | 'models' | 'vault'}`
  | `set.${'settings' | 'security' | 'device' | 'local-models' | 'plugins' | 'knowledge' | 'recipes' | 'setup' | 'about'}`;
export interface Binding {
  id: string;
  keys: string[];
  label: string;
  help: string;
  scope: Scope;
  /** Hidden from the palette (movement keys). */
  noPalette?: boolean;
  /** null = can act; a string says why not (shown instead of acting). */
  check?: (s: WsState) => string | null;
}

const needProject = (s: WsState): string | null => (s.projects !== null && s.projects.length > 0 ? null : 'add a project first (P new project, o open repo)');
const liveSession = (s: WsState): string | null => {
  const a = paneAgent(s);
  if (a === null) return 'no agent selected';
  if (a.session === null) return `${a.name} has no terminal session`;
  return isLiveSession(a.session.status) ? null : `${a.name} is ${a.session.status}`;
};
const taskIn = (verb: string, ok: readonly string[]) => (s: WsState): string | null => {
  const t = selectedTask(s);
  if (t === null) return 'select a task first';
  return ok.includes(t.status) ? null : `cannot ${verb} ${t.id}: it is ${t.status}`;
};
/** resume-after-checks-failed: a task the automatic checks blocked. */
export const blockedByChecks = (t: WsTask | null): boolean => t?.status === 'blocked' && t.blockedReason === 'checks-failed';
/** integration-conflict-redo: the selected conflicted task, else the first one. */
export const conflictTarget = (s: WsState): WsTask | null => {
  const t = selectedTask(s);
  const conflicted = (x: WsTask | null): boolean => x !== null && x.status === 'reviewed' && !!x.lastIntegrationConflict;
  return conflicted(t) ? t : (centerTasks(s).find(conflicted) ?? null);
};
/** `a` approve: the selected task awaiting review, else the first one in the list. */
export const approveTarget = (s: WsState): WsTask | null => {
  const t = selectedTask(s);
  return t?.status === 'awaiting-review' ? t : (centerTasks(s).find((x) => x.status === 'awaiting-review') ?? null);
};
/** The task a "Needs you" row's key acts on, so the hint is only shown on that row. */
export const needsKeyTaskId = (s: WsState, id: string): string | undefined => {
  const t = selectedTask(s);
  if (id === 'review') return approveTarget(s)?.id;
  if (id === 'integrate') return t?.status === 'reviewed' && !t.lastIntegrationConflict ? t.id : undefined;
  if (id === 'conflict') return conflictTarget(s)?.id;
  return undefined;
};
/** redo-with-note: the selected reviewable task without a conflict (redo needs a note). */
export const redoNoteTarget = (s: WsState): WsTask | null => {
  const t = selectedTask(s);
  return t !== null && (t.status === 'awaiting-review' || t.status === 'reviewed') && !t.lastIntegrationConflict ? t : null;
};
const rowNeeded = (s: WsState): string | null => (selectedTableRow(s) === null ? 'select a row first' : null);
const routerManual = (s: WsState): string | null => {
  const row = selectedTableRow(s);
  if (row === null) return 'select a row first';
  if (row.raw.mode !== 'manual') return 'switch to your order with m first';
  return null;
};
const rowKind = (prefix: string, what: string) => (s: WsState): string | null => (selectedTableRow(s)?.key.startsWith(prefix) ? null : `select ${what} first`);
const chatNeeded = (s: WsState): string | null => (s.chatSel === null ? 'select a chat first' : null);

export const LIVE = ['ready', 'leased', 'running', 'checkpointed', 'blocked', 'retryable'] as const;

export const BINDINGS: readonly Binding[] = [
  // screens
  { id: 'screen.agents', keys: ['f1', '1'], label: 'agents', help: 'Agents: every agent, its chat and terminal', scope: 'global' },
  { id: 'screen.center', keys: ['f2', '2'], label: 'command center', help: 'Command Center: KPIs, tasks, needs you, activity', scope: 'global' },
  { id: 'screen.chat', keys: ['f3', '3'], label: 'chat & spec', help: 'Chat & spec: requirements chats → BRS → OpenSpec → tasks', scope: 'global' },
  { id: 'screen.conn', keys: ['f4', '4'], label: 'connections', help: 'Connections: providers, accounts, agents, models, vault', scope: 'global' },
  { id: 'screen.settings', keys: ['f5', '5'], label: 'settings', help: 'Settings, security, device, local models, plugins, knowledge, recipes, setup, about', scope: 'global' },
  { id: 'learn', keys: ['L'], label: 'learn', help: 'Open Learn missions', scope: 'global' },
  // agents (list or pane)
  { id: 'agents.raw', keys: ['ctrl-t'], label: 'raw CLI', help: 'Raw CLI: the live terminal screen (again: back to Chat)', scope: 'agents' },
  { id: 'agents.diff', keys: ['ctrl-d'], label: 'full diff', help: 'Diff: what the agent changed (again: back to Chat)', scope: 'agents' },
  { id: 'agents.ponytail', keys: ['ctrl-p'], label: 'cycle', help: 'Ponytail level: off → lite → full → ultra (stored for the project)', scope: 'agents' },
  { id: 'agents.review', keys: ['ctrl-r'], label: 'review', help: 'Review: approve a task waiting for review, else ask the agent for a Ponytail review', scope: 'agents', check: (s) => (paneAgent(s) === null ? 'no agent selected' : null) },
  { id: 'pt.review', keys: [], label: 'Ponytail review', help: 'Ask the agent to review its diff for over-engineering', scope: 'agents', check: liveSession },
  { id: 'pt.audit', keys: [], label: 'Ponytail audit', help: 'Ask the agent for a whole-repo bloat audit', scope: 'agents', check: liveSession },
  { id: 'pt.debt', keys: [], label: 'Ponytail debt', help: 'Ask the agent to list shortcut and TODO debt', scope: 'agents', check: liveSession },
  { id: 'agents.info', keys: ['ctrl-o'], label: 'info', help: 'Info: task and session details', scope: 'agents' },
  { id: 'agents.runs', keys: ['ctrl-e'], label: 'checks', help: 'Show or hide the full automatic-checks record for this task', scope: 'agents', check: (s) => (s.agentTab === 'info' && (paneAgent(s)?.task ?? null) !== null ? null : 'open the info tab of an agent with a task') },
  // Diff tab (list focus): file and hunk jumps; outranks n new task and N new agent while the diff shows.
  { id: 'diff.nextHunk', keys: ['n'], label: 'next hunk', help: 'Diff: jump to the next hunk', scope: 'agents.diff' },
  { id: 'diff.prevHunk', keys: ['N'], label: 'prev hunk', help: 'Diff: jump to the previous hunk', scope: 'agents.diff' },
  { id: 'diff.nextFile', keys: [']'], label: 'next file', help: 'Diff: jump to the next file', scope: 'agents.diff' },
  { id: 'diff.prevFile', keys: ['['], label: 'prev file', help: 'Diff: jump to the previous file', scope: 'agents.diff' },
  // agents list
  { id: 'agents.open', keys: ['enter'], label: 'open', help: 'Focus the agent (type to it); on a project: expand or collapse', scope: 'agents.list', check: (s) => (selectedItem(s) === null ? 'no agent yet — n new task, N new agent' : null) },
  { id: 'agents.newTask', keys: ['n'], label: 'new task', help: 'Create a task (title, objective, agent, model)', scope: 'agents.list', check: needProject },
  { id: 'agents.newAgent', keys: ['N'], label: 'new agent', help: 'Start an interactive agent session (CLI, model, prompt, worktree)', scope: 'agents.list', check: (s) => s.sessionsNote ?? needProject(s) },
  { id: 'agents.attach', keys: ['A'], label: 'attach', help: 'Take over the agent terminal (detach: Ctrl-b d)', scope: 'agents.list', check: liveSession },
  { id: 'agents.kill', keys: ['x'], label: 'kill', help: 'Stop the agent session (confirm)', scope: 'agents.list', check: liveSession },
  { id: 'agents.revive', keys: ['v'], label: 'revive', help: 'Continue a stopped session', scope: 'agents.list', check: (s) => {
    const x = paneAgent(s)?.session;
    return x && ['exited', 'killed', 'failed'].includes(x.status) ? null : 'select a stopped session';
  } },
  { id: 'agents.project', keys: ['p'], label: 'switch project', help: 'Make the selected (or next) project current', scope: 'agents.list', check: needProject },
  { id: 'center.project', keys: ['p'], label: 'switch project', help: 'Switch to the next project', scope: 'center', check: needProject },
  { id: 'project.new', keys: ['P'], label: 'new project', help: 'Create a folder with a git repo and register it', scope: 'agents.list' },
  { id: 'project.open', keys: ['o'], label: 'open repo', help: 'Register an existing repository', scope: 'agents.list' },
  // agents pane (typing goes to the message input)
  { id: 'agents.send', keys: ['enter'], label: 'send', help: 'Send the message (/brs /spec /tasks /model run commands)', scope: 'agents.pane' },
  // command center
  { id: 'center.open', keys: ['enter'], label: 'open in Agents', help: 'Open the task in Agents; a draft missing detail opens “fill in”', scope: 'center', check: (s) => (selectedTask(s) === null ? 'no task selected' : null) },
  { id: 'center.approve', keys: ['a'], label: 'approve', help: 'Approve the review (selected, else the first waiting) (confirm)', scope: 'center', check: (s) => (centerTasks(s).some((t) => t.status === 'awaiting-review') ? null : 'nothing is waiting for review') },
  { id: 'center.integrate', keys: ['i'], label: 'integrate', help: 'Merge a reviewed task into ai/integration (confirm)', scope: 'center', check: taskIn('integrate', ['reviewed']) },
  { id: 'center.redo', keys: ['r'], label: 'redo on latest', help: 'Keep a task\'s work on a backup branch and run it again from ai/integration (conflict: confirm; review: add a note)', scope: 'center', check: (s) => (redoNoteTarget(s) ?? conflictTarget(s) ? null : 'select a task in review, or one with an integration conflict') },
  { id: 'center.merge', keys: ['M'], label: 'merge into main', help: 'Merge ai/integration into the target branch, approve merged tasks (confirm)', scope: 'center', check: (s) => (centerTasks(s).some((t) => t.status === 'integrated') ? null : 'nothing integrated to merge') },
  { id: 'center.undo', keys: ['u'], label: 'undo integration', help: 'Revert an integrated task on ai/integration and reject it (reason required)', scope: 'center', check: taskIn('undo', ['integrated']) },
  { id: 'center.newTask', keys: ['n'], label: 'new task', help: 'Create a task', scope: 'center', check: needProject },
  { id: 'center.edit', keys: ['e'], label: 'fill in', help: 'Edit title, objective and acceptance of the task', scope: 'center', check: taskIn('edit', ['draft', 'ready', 'blocked', 'retryable']) },
  { id: 'center.start', keys: ['s'], label: 'start', help: 'Mark a draft ready (or resume a paused task, or one blocked by failed checks)', scope: 'center', check: (s) => {
    const why = taskIn('start', ['draft', 'checkpointed', 'blocked'])(s);
    const t = selectedTask(s);
    if (why !== null || t === null || t.status !== 'draft') return why;
    const missing = [...(t.objective ? [] : ['objective']), ...(t.acceptance ? [] : ['acceptance criteria'])];
    return missing.length === 0 ? null : `cannot start ${t.id}: add ${missing.join(' and ')} (e fill in)`;
  } },
  { id: 'center.changes', keys: ['x'], label: 'request changes', help: 'Send the task back with a comment', scope: 'center', check: taskIn('request changes on', ['awaiting-review', 'reviewed']) },
  { id: 'center.steer', keys: ['m'], label: 'message', help: 'Leave a note the agent reads on its next call', scope: 'center', check: (s) => {
    const t = selectedTask(s);
    if (t === null) return 'select a task first';
    return (LIVE as readonly string[]).includes(t.status) ? null : `No agent is running ${t.id} (${t.status}).`;
  } },
  { id: 'center.diff', keys: ['d'], label: 'diff', help: 'Show the changes in Agents › Diff', scope: 'center', check: (s) => (selectedTask(s) === null ? 'no task selected' : null) },
  { id: 'center.cancel', keys: ['c'], label: 'cancel', help: 'Cancel the task (confirm)', scope: 'center', check: taskIn('cancel', ['draft', 'ready', 'leased', 'running', 'checkpointed', 'blocked', 'retryable', 'awaiting-review', 'escalated']) },
  { id: 'center.retry', keys: ['R'], label: 'retry', help: 'Run a failed task again (confirm)', scope: 'center', check: taskIn('retry', ['failed', 'rejected', 'cancelled']) },
  { id: 'center.hold', keys: ['H'], label: 'hold', help: 'Keep the task from being scheduled (confirm)', scope: 'center', check: taskIn('hold', ['draft', 'ready', 'blocked', 'retryable']) },
  { id: 'center.release', keys: ['U'], label: 'release hold', help: 'Let a held task be scheduled again', scope: 'center', check: (s) => (blockedByChecks(selectedTask(s)) ? 'blocked by checks: press s to resume' : taskIn('release the hold on', ['draft', 'ready', 'blocked', 'retryable'])(s)) },
  { id: 'center.delete', keys: ['D'], label: 'delete', help: 'Delete the task (confirm, cannot be undone)', scope: 'center', check: taskIn('delete', ['draft', 'ready', 'cancelled', 'failed', 'rejected']) },
  // chat & spec
  { id: 'chat.new', keys: ['n'], label: 'new chat', help: 'Start a new chat (created with your first message)', scope: 'chat.list' },
  { id: 'chat.open', keys: ['enter'], label: 'open', help: 'Type in the selected chat', scope: 'chat.list' },
  { id: 'chat.rename', keys: ['r'], label: 'rename', help: 'Rename the chat', scope: 'chat.list', check: chatNeeded },
  { id: 'chat.delete', keys: ['D'], label: 'delete', help: 'Delete the chat (saved BRS/OpenSpec files stay) (confirm)', scope: 'chat.list', check: chatNeeded },
  { id: 'chat.model', keys: ['m'], label: 'model', help: 'Choose the provider or agent CLI and model for the chat', scope: 'chat.list' },
  { id: 'chat.brs', keys: ['b'], label: 'BRS', help: 'Save the requirements (BRS) from the chat', scope: 'chat.list', check: chatNeeded },
  { id: 'chat.spec', keys: ['s'], label: 'OpenSpec', help: 'Draft and validate an OpenSpec change from the chat', scope: 'chat.list', check: chatNeeded },
  { id: 'chat.tasks', keys: ['t'], label: 'tasks', help: 'Validate the change and create its tasks', scope: 'chat.list', check: chatNeeded },
  { id: 'chat.send', keys: ['enter'], label: 'send', help: 'Send (/brs /spec /tasks /model run the spec rail)', scope: 'chat.input' },
  // tables (F4/F5)
  { id: 'tab.next', keys: ['tab', ']'], label: 'next tab', help: 'Next tab (also Chat / Raw CLI / Diff / Info in Agents)', scope: 'global' },
  { id: 'tab.prev', keys: ['shift-tab', '['], label: 'prev tab', help: 'Previous tab', scope: 'global' },
  { id: 'table.reload', keys: ['r'], label: 'reload', help: 'Reload this tab', scope: 'table' },
  { id: 'prov.add', keys: ['a'], label: 'add', help: 'Add a provider (POST /v1/providers)', scope: 'conn.providers' },
  { id: 'prov.edit', keys: ['e'], label: 'edit', help: 'Edit name, base URL, vault key and models', scope: 'conn.providers', check: rowNeeded },
  { id: 'prov.test', keys: ['t'], label: 'test', help: 'Test the connection (one minimal request)', scope: 'conn.providers', check: rowNeeded },
  { id: 'prov.toggle', keys: [' '], label: 'enable/disable', help: 'Enable or disable the provider', scope: 'conn.providers', check: rowNeeded },
  { id: 'prov.delete', keys: ['D'], label: 'delete', help: 'Remove the provider (confirm)', scope: 'conn.providers', check: rowNeeded },
  { id: 'router.toggle', keys: [' '], label: 'enable/disable', help: 'Enable or disable this free-router source', scope: 'conn.router', check: rowNeeded },
  { id: 'router.consent', keys: ['a'], label: 'accept terms', help: 'Accept this source\'s terms so it can be used', scope: 'conn.router', check: rowNeeded },
  { id: 'router.connect', keys: ['e'], label: 'attach key', help: 'Attach a vault key (and account id when the source needs one)', scope: 'conn.router', check: rowNeeded },
  { id: 'router.test', keys: ['t'], label: 'test', help: 'Test the connection (one minimal request)', scope: 'conn.router', check: rowNeeded },
  { id: 'router.mode', keys: ['m'], label: 'order mode', help: 'Switch automatic order ↔ your order (then move rows with J/K)', scope: 'conn.router', check: rowNeeded },
  { id: 'router.up', keys: ['K'], label: 'move up', help: 'Move this source up one place in your order (m first to switch to your order)', scope: 'conn.router', check: routerManual },
  { id: 'router.down', keys: ['J'], label: 'move down', help: 'Move this source down one place in your order (m first to switch to your order)', scope: 'conn.router', check: routerManual },
  { id: 'acct.add', keys: ['a'], label: 'add', help: 'Add an account (id + provider, no secrets)', scope: 'conn.accounts' },
  { id: 'acct.signin', keys: ['s'], label: 'sign in', help: 'Mark the account signed in', scope: 'conn.accounts', check: rowNeeded },
  { id: 'acct.signout', keys: ['o'], label: 'sign out', help: 'Mark the account signed out', scope: 'conn.accounts', check: rowNeeded },
  { id: 'acct.pause', keys: ['p'], label: 'pause', help: 'Pause the account until a time (no work is routed to it)', scope: 'conn.accounts', check: rowNeeded },
  { id: 'acct.clear', keys: ['c'], label: 'clear pause', help: 'Clear a limit pause', scope: 'conn.accounts', check: rowNeeded },
  { id: 'agentreg.add', keys: ['a'], label: 'add', help: 'Register a custom agent CLI', scope: 'conn.agents' },
  { id: 'agentreg.edit', keys: ['e'], label: 'edit', help: 'Edit a custom agent CLI', scope: 'conn.agents', check: rowNeeded },
  { id: 'agentreg.toggle', keys: [' '], label: 'enable/disable', help: 'Enable or disable the agent CLI', scope: 'conn.agents', check: rowNeeded },
  { id: 'agentreg.delete', keys: ['D'], label: 'delete', help: 'Remove a custom agent CLI (confirm)', scope: 'conn.agents', check: rowNeeded },
  { id: 'models.refresh', keys: ['u'], label: 'refresh catalogue', help: 'Re-pull the model catalogue snapshot', scope: 'conn.models' },
  { id: 'vault.add', keys: ['a'], label: 'add key', help: 'Add a provider key (typed once, masked, never shown again)', scope: 'conn.vault' },
  { id: 'vault.verify', keys: ['v'], label: 'verify', help: 'Verify the key against its provider', scope: 'conn.vault', check: rowKind('', 'a key') },
  { id: 'vault.rotate', keys: ['R'], label: 'rotate', help: 'Replace the key\'s secret (typed once, masked)', scope: 'conn.vault', check: rowKind('', 'a key') },
  { id: 'vault.export', keys: ['e'], label: 'export', help: 'Write an encrypted backup of every key to a file (passphrase)', scope: 'conn.vault' },
  { id: 'vault.import', keys: ['i'], label: 'import', help: 'Import keys from an encrypted backup file (passphrase)', scope: 'conn.vault' },
  { id: 'vault.delete', keys: ['D'], label: 'delete', help: 'Delete the key and its secret (confirm)', scope: 'conn.vault', check: rowNeeded },
  { id: 'config.edit', keys: ['e'], label: 'edit', help: 'Change the setting (PUT /v1/config/<key>)', scope: 'set.settings', check: rowKind('config:', 'a setting') },
  { id: 'remote.pair', keys: ['p'], label: 'pair device', help: 'Issue a one-time pairing code for a remote device', scope: 'set.security' },
  { id: 'remote.revoke', keys: ['x'], label: 'revoke', help: 'Revoke the selected paired device (confirm)', scope: 'set.security', check: rowKind('device:', 'a paired device') },
  { id: 'plugin.install', keys: ['i'], label: 'install', help: 'Install the selected agent plugin (consent, confirm)', scope: 'set.plugins', check: rowNeeded },
  { id: 'knowledge.search', keys: ['s'], label: 'search', help: 'Search the project knowledge', scope: 'set.knowledge', check: needProject },
  { id: 'recipe.plan', keys: ['p'], label: 'plan', help: 'Dry-run the recipe on this machine (writes nothing)', scope: 'set.recipes', check: rowNeeded },
  { id: 'recipe.apply', keys: ['a'], label: 'apply', help: 'Plan, then apply the recipe (confirm)', scope: 'set.recipes', check: rowNeeded },
  { id: 'setup.install', keys: ['i'], label: 'install', help: 'Install the selected quality tool (OpenSpec or Graphify) on this machine (confirm)', scope: 'set.setup', check: (s) => (/^quality:(openspec|graphify)$/.test(selectedTableRow(s)?.key ?? '') ? null : 'select the OpenSpec or Graphify row') },
  { id: 'setup.openspec', keys: ['o'], label: 'set up OpenSpec', help: 'Set up OpenSpec in this project (confirm)', scope: 'set.setup' },
  { id: 'setup.graph', keys: ['b'], label: 'build graph', help: 'Build the Graphify knowledge graph for this project (confirm)', scope: 'set.setup' },
  { id: 'setup.auto', keys: ['a'], label: 'auto-integrate', help: 'Turn automatic integration after a passed review on or off for this project (confirm)', scope: 'set.setup', check: needProject },
  { id: 'setup.refresh', keys: ['u'], label: 'refresh discovery', help: 'Scan this machine for CLIs, servers and keys again', scope: 'set.setup' },
  // everywhere
  { id: 'move.down', keys: ['down', 'j'], label: 'down', help: 'Move down / scroll', scope: 'global', noPalette: true },
  { id: 'move.up', keys: ['up', 'k'], label: 'up', help: 'Move up / scroll', scope: 'global', noPalette: true },
  { id: 'move.top', keys: ['home', 'g'], label: 'top', help: 'First row', scope: 'global', noPalette: true },
  { id: 'move.bottom', keys: ['end', 'G'], label: 'bottom', help: 'Last row', scope: 'global', noPalette: true },
  { id: 'page.down', keys: ['pagedown'], label: 'page down', help: 'Page down', scope: 'global', noPalette: true },
  { id: 'page.up', keys: ['pageup'], label: 'page up', help: 'Page up', scope: 'global', noPalette: true },
  { id: 'back', keys: ['ctrl-q', 'esc'], label: 'back', help: 'Back: leave the input / pane, clear the filter', scope: 'global' },
  { id: 'filter', keys: ['/'], label: 'filter', help: 'Filter the list', scope: 'global' },
  { id: 'palette', keys: [':', 'ctrl-k'], label: 'commands', help: 'Command palette', scope: 'global', noPalette: true },
  { id: 'help', keys: ['?'], label: 'help', help: 'This help', scope: 'global' },
  { id: 'theme', keys: ['T'], label: 'theme', help: 'Cycle dark / light / high-contrast', scope: 'global' },
  { id: 'refresh', keys: ['ctrl-l'], label: 'refresh', help: 'Reload everything', scope: 'global' },
  { id: 'quit', keys: ['q', 'ctrl-c'], label: 'quit', help: 'Quit', scope: 'global' },
];

export function bindingById(id: string): Binding {
  const b = BINDINGS.find((x) => x.id === id);
  if (!b) throw new Error(`unknown binding ${id}`);
  return b;
}

/** Text is being typed: printable keys go to the input, not to commands. */
export function textMode(s: WsState): boolean {
  return s.filtering || (s.screen === 'agents' && s.agentFocus === 'pane') || (s.screen === 'chat' && s.chatFocus === 'input');
}

/** Scopes active now, most specific first. */
export function activeScopes(s: WsState): Scope[] {
  switch (s.screen) {
    case 'agents': return s.agentFocus === 'pane' ? ['agents.pane', 'agents', 'global'] : [...(s.agentTab === 'diff' ? ['agents.diff' as const] : []), 'agents.list', 'agents', 'global'];
    case 'center': return ['center', 'global'];
    case 'chat': return [s.chatFocus === 'input' ? 'chat.input' : 'chat.list', 'chat', 'global'];
    default: return [`${s.screen === 'conn' ? 'conn' : 'set'}.${tableTab(s)}` as Scope, 'table', 'global'];
  }
}
/** Every scope of the current screen (help and palette list them all). */
export function screenScopes(s: WsState): Scope[] {
  if (s.screen === 'agents') return [...(s.agentTab === 'diff' ? ['agents.diff' as const] : []), 'agents.list', 'agents.pane', 'agents', 'global'];
  if (s.screen === 'chat') return ['chat.list', 'chat.input', 'chat', 'global'];
  return activeScopes(s);
}

/** A printable key in text mode types; only named, ctrl and F keys command. */
const isPrintable = (token: string): boolean => [...token].length === 1 && token >= ' ';

export function resolveKey(s: WsState, token: string): Binding | null {
  if (textMode(s) && isPrintable(token)) return null;
  for (const scope of activeScopes(s)) {
    const b = BINDINGS.find((x) => x.scope === scope && x.keys.includes(token));
    if (b) return b;
  }
  return null;
}

export const canRun = (s: WsState, b: Binding): string | null => (b.check ? b.check(s) : null);

const KEY_NAMES: Record<string, string> = { enter: '⏎', esc: 'Esc', tab: 'Tab', 'shift-tab': 'S-Tab', down: '↓', up: '↑', left: '←', right: '→', pagedown: 'PgDn', pageup: 'PgUp', home: 'Home', end: 'End', ' ': 'Space' };
export const keyLabel = (k: string): string => KEY_NAMES[k] ?? (k.startsWith('ctrl-') ? `ctrl+${k.slice(5)}` : /^f\d$/.test(k) ? k.toUpperCase() : k);

/** The footer per screen, in the prototype's order. */
const FOOTERS: Record<string, string[]> = {
  agents: ['back', 'agents.open', 'agents.newTask', 'agents.newAgent', 'agents.raw', 'screen.center', 'screen.chat', 'filter', 'palette', 'help'],
  'agents.diff': ['back', 'diff.nextHunk', 'diff.prevHunk', 'diff.nextFile', 'diff.prevFile', 'agents.diff', 'screen.center', 'palette', 'help'],
  'agents.pane': ['back', 'agents.send', 'agents.raw', 'agents.diff', 'agents.ponytail', 'screen.center', 'screen.chat', 'palette', 'help'],
  center: ['screen.agents', 'center.open', 'center.approve', 'center.integrate', 'center.redo', 'center.merge', 'center.undo', 'center.newTask', 'screen.chat', 'learn', 'help'],
  chat: ['screen.agents', 'screen.center', 'chat.new', 'chat.open', 'chat.brs', 'chat.spec', 'chat.tasks', 'chat.model', 'chat.rename', 'chat.delete', 'help'],
  'chat.input': ['back', 'chat.send', 'screen.agents', 'screen.center', 'palette', 'help'],
};
export const SCREEN_BADGE: Record<string, string> = { agents: 'Agents', 'agents.pane': 'Focused', center: 'Command Center', chat: 'Chat & spec', 'chat.input': 'Chat & spec', conn: 'Connections', settings: 'Settings' };

export function footerKey(s: WsState): string {
  if (s.screen === 'agents') return s.agentFocus === 'pane' ? 'agents.pane' : s.agentTab === 'diff' ? 'agents.diff' : 'agents';
  if (s.screen === 'chat') return s.chatFocus === 'input' ? 'chat.input' : 'chat';
  return s.screen;
}
/** Footer chips: the screen's keys; context actions that cannot act now are left out (help and screens stay). */
export function footerBindings(s: WsState): Binding[] {
  const key = footerKey(s);
  const ids = FOOTERS[key] ?? ['screen.agents', 'tab.next', ...BINDINGS.filter((b) => b.scope === activeScopes(s)[0]).map((b) => b.id), 'table.reload', 'filter', 'help'];
  const always = new Set(['back', 'help', 'palette', 'filter', 'tab.next', 'table.reload', 'learn']);
  return ids.map(bindingById).filter((b) => always.has(b.id) || b.id.startsWith('screen.') || canRun(s, b) === null);
}

/** Palette rows: every command of this screen (screens included). */
export function paletteCommands(s: WsState, text: string): Binding[] {
  const scopes = screenScopes(s);
  const needle = text.trim().toLowerCase();
  return BINDINGS.filter((b) => !b.noPalette && scopes.includes(b.scope))
    .filter((b) => needle === '' || `${b.label} ${b.help} ${b.id}`.toLowerCase().includes(needle));
}

const SCOPE_TITLES: Partial<Record<Scope, string>> = {
  'agents.list': 'Agents list', 'agents.pane': 'Agent pane (typing goes to the message)', agents: 'Agents (list or pane)', center: 'Command Center',
  'chat.list': 'Chats list', 'chat.input': 'Chat input (typing goes to the message)', chat: 'Chat & spec', table: 'Every tab', global: 'Everywhere',
};
/** Help lines for the current screen, generated from BINDINGS. */
export function helpLines(s: WsState): Array<{ heading?: string; key?: string; text?: string }> {
  const out: Array<{ heading?: string; key?: string; text?: string }> = [];
  for (const scope of screenScopes(s)) {
    const list = BINDINGS.filter((x) => x.scope === scope);
    if (list.length === 0) continue;
    out.push({ heading: SCOPE_TITLES[scope] ?? `${scope.split('.')[1] ?? scope} tab` });
    for (const b of list) out.push({ key: b.keys.length > 0 ? b.keys.map(keyLabel).join(' ') : ': or click', text: b.help });
  }
  out.push({ heading: 'Mouse' });
  out.push({ key: 'click', text: 'Select a row, tab, level or button; click a footer key to run it' });
  out.push({ key: 'double-click', text: 'Open (agent, task, chat)' });
  out.push({ key: 'wheel', text: 'Scroll the list or pane under the pointer' });
  return out;
}

/** Normalised key token from Ink's useInput arguments. */
export function keyToken(input: string, key: { upArrow?: boolean; downArrow?: boolean; leftArrow?: boolean; rightArrow?: boolean; pageUp?: boolean; pageDown?: boolean; home?: boolean; end?: boolean; return?: boolean; escape?: boolean; tab?: boolean; shift?: boolean; ctrl?: boolean; meta?: boolean; backspace?: boolean; delete?: boolean }): string {
  if (key.upArrow) return 'up';
  if (key.downArrow) return 'down';
  if (key.leftArrow) return 'left';
  if (key.rightArrow) return 'right';
  if (key.pageUp) return 'pageup';
  if (key.pageDown) return 'pagedown';
  if (key.home) return 'home';
  if (key.end) return 'end';
  if (key.return) return key.shift || key.meta ? 'shift-enter' : 'enter';
  if (key.escape) return 'esc';
  if (key.tab) return key.shift ? 'shift-tab' : 'tab';
  if (key.backspace || key.delete) return 'backspace';
  if (key.ctrl && input.length === 1) return `ctrl-${input.toLowerCase()}`;
  return input;
}

type KeyFlags = Parameters<typeof keyToken>[1];
/**
 * Split one stdin chunk into single keys. Ink 8 already splits escape sequences, Ctrl-C and
 * backspace, but leaves plain runs ("jj", "\t\t", "a\r") whole. Typed text stays whole unless
 * it holds Tab or Enter, so a paste lands as one edit.
 */
export function splitKeys(input: string, key: KeyFlags, textMode: boolean): Array<[string, KeyFlags]> {
  const special = key.ctrl === true || key.escape === true || key.upArrow === true || key.downArrow === true || key.leftArrow === true || key.rightArrow === true || key.pageUp === true || key.pageDown === true || key.home === true || key.end === true || key.backspace === true || key.delete === true;
  const chars = [...input];
  // eslint-disable-next-line no-control-regex
  const control = /[\u0000-\u001f\u007f]/;
  if (chars.length <= 1 || special || (textMode && !control.test(input))) return [[input, key]];
  // Control characters (Tab, Enter, Backspace, ctrl+letter such as ^S submit) are keys of their own, even inside typed text.
  const one = (ch: string): [string, KeyFlags] => ch === '\t' ? [ch, { tab: true }] : ch === '\r' || ch === '\n' ? [ch, { return: true }] : ch === '\x7f' || ch === '\b' ? ['', { backspace: true }]
    : ch === '\x1b' ? ['', { escape: true }] : ch < ' ' ? [String.fromCharCode(ch.charCodeAt(0) + 96), { ctrl: true }] : [ch, {}];
  if (!textMode) return chars.map(one);
  const out: Array<[string, KeyFlags]> = [];
  let run = '';
  for (const ch of chars) {
    if (control.test(ch)) { if (run) out.push([run, {}]); run = ''; out.push(one(ch)); } else run += ch;
  }
  if (run) out.push([run, {}]);
  return out;
}

/** F1–F5 sequences (xterm, VT220, linux console). Ink reports them with no flag, so they are read off stdin first. */
const FKEYS: Array<[string, string]> = [
  ['\x1bOP', 'f1'], ['\x1bOQ', 'f2'], ['\x1bOR', 'f3'], ['\x1bOS', 'f4'], ['\x1b[15~', 'f5'],
  ['\x1b[11~', 'f1'], ['\x1b[12~', 'f2'], ['\x1b[13~', 'f3'], ['\x1b[14~', 'f4'],
  ['\x1b[[A', 'f1'], ['\x1b[[B', 'f2'], ['\x1b[[C', 'f3'], ['\x1b[[D', 'f4'], ['\x1b[[E', 'f5'],
];
/** Pull F-key sequences out of a stdin chunk: the keys in order and the remaining text. */
export function splitFnKeys(chunk: string): { keys: string[]; rest: string } {
  const keys: string[] = [];
  let rest = '';
  let i = 0;
  outer: while (i < chunk.length) {
    if (chunk[i] === '\x1b') {
      for (const [seq, name] of FKEYS) if (chunk.startsWith(seq, i)) { keys.push(name); i += seq.length; continue outer; }
    }
    rest += chunk[i];
    i += 1;
  }
  return { keys, rest };
}

/** Pasted text for an input: CRLF/CR become newlines (spaces when single-line), tabs spaces, other control characters dropped. */
export function pasteClean(text: string, singleLine: boolean): string {
  // eslint-disable-next-line no-control-regex
  const out = text.replace(/\r\n?/g, '\n').replace(/\t/g, ' ').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, '');
  return singleLine ? out.replace(/\n+/g, ' ').trim() : out;
}
