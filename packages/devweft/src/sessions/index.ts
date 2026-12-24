// Live agent sessions (ADR-044, live-agent-sessions): the service that turns
// the SessionHost port into durable session records, events, worktrees and
// the API seam. Interactive sessions run unsandboxed (L0) by design; every
// record carries `sandbox: 'L0'` so each surface can label it.
import { randomBytes } from 'node:crypto';
import { existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import type { AgentSessionRow, Store } from '../store/index.ts';
import { cliAdapter, CLI_ADAPTERS } from '../execution/index.ts';
import { classifyWorkerOutput } from '../workers/index.ts';
import { NAMED_KEY_RE, SESSION_ID_RE, SessionHostError, createTmuxSessionHost, type SessionHost } from './host.ts';
import { createCliProbe, whichCommand } from './clis.ts';
import { readTaskTranscript } from './transcript.ts';
import { agySettingsPath, trustAgyWorktree } from './agy-trust.ts';
import { homedir } from 'node:os';
import { WorktreeError, createSessionWorktree, insideProject, mergeSessionBranch } from './worktree.ts';

export * from './host.ts';
export * from './worktree.ts';
export * from './transcript.ts';
export * from './clis.ts';

export interface CreateSessionInput {
  projectId: string;
  /** Adapter id (`claude-code`, `codex`, `cursor-agent`, `agy`, `opencode`, `gemini-cli`, `grok`) or `shell`. */
  agentId: string;
  model?: string | undefined;
  effort?: string | undefined;
  prompt?: string | undefined;
  taskId?: string | undefined;
  name?: string | undefined;
  /** Worktree slug: run in `<repo>-worktrees/<slug>` on `dw/<slug>`. */
  worktree?: string | undefined;
  /** Working directory inside the project (or its worktrees dir); default the project root. */
  cwd?: string | undefined;
  cols?: number | undefined;
  rows?: number | undefined;
}

type ArgvOptions = { prompt?: string | undefined; model?: string | undefined; effort?: string | undefined; resume: boolean };

export interface SessionServiceOptions {
  store: Store;
  host: SessionHost;
  projectRoot(projectId: string): string | undefined;
  /** Absolute path of a CLI binary on this host, or null. */
  resolveCommand(binary: string): string | null;
  /** Test seam: replaces adapter argv resolution (e.g. `bash`/`cat` as the agent). */
  resolveArgv?: (agentId: string, o: ArgvOptions) => string[] | null;
  /** Poll interval for screen streams (ms). */
  streamPollMs?: number;
  /** Poll interval for the background watcher (ms). */
  watcherInterval?: number;
  /** Stop a plain shell left at its prompt with no output, input or viewer for this long (ms); 0 = never. Default 60 min. */
  idleShellMs?: number;
  /** Clock seam for tests. */
  now?: () => number;
  randomId?: () => string;
  env?: Readonly<Record<string, string | undefined>>;
  /** Called after DevWeft creates a session worktree, before the CLI starts (Antigravity folder trust). */
  onWorktreeCreated?: (agentId: string, projectRoot: string, worktree: string) => void;
}

export class SessionError extends Error {
  readonly status: number;
  readonly code: string;
  readonly paths: string[];
  constructor(status: number, code: string, message: string, paths: string[] = []) {
    super(message);
    this.status = status; this.code = code; this.paths = paths;
    this.name = 'SessionError';
  }
}

const MODEL_RE = /^[A-Za-z0-9][A-Za-z0-9._:/#@+-]{0,127}$/;
const NAME_RE = /^[\w .:/#@+-]{1,80}$/;
const MAX_PROMPT = 32 * 1024;
const MAX_INPUT = 16 * 1024;
const clamp = (v: unknown, lo: number, hi: number, dflt: number): number =>
  typeof v === 'number' && Number.isInteger(v) ? Math.min(hi, Math.max(lo, v)) : dflt;

/** The last `n` non-empty lines of a screen, ANSI stripped (prompts end with option lines). */
function tailLines(screen: string, n: number): string[] {
  // eslint-disable-next-line no-control-regex
  const lines = screen.replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, '').split('\n').map((l) => l.trim()).filter((l) => l !== '');
  return lines.slice(-n);
}

/**
 * True when the screen shows the CLI blocked on the person: one of the last
 * lines asks a question or a permission (classifyWorkerOutput's needs-input).
 * Prompts end with option rows ("1. Yes", "Esc to cancel"), so the tail is scanned.
 */
export function classifySessionWaiting(screen: string): boolean {
  return tailLines(screen, 8).some((line) => classifyWorkerOutput(line).state === 'needs-input');
}

/** The public JSON shape of a session (argv stays internal: it may hold the prompt). */
export function serializeSession(row: AgentSessionRow): Record<string, unknown> {
  return {
    id: row.id, projectId: row.projectId, taskId: row.taskId, agentId: row.agentId, model: row.model,
    name: row.name, cwd: row.cwd, branch: row.branch, worktree: row.worktree, status: row.status,
    exitCode: row.exitCode, sandbox: row.sandbox, unsandboxed: true, command: row.argv[0] ?? null,
    createdAt: row.createdAt, updatedAt: row.updatedAt,
  };
}

export type ScreenFrame = { screen: string; status: string };

export interface SessionService {
  unavailableReason(): Promise<string | null>;
  create(input: CreateSessionInput): Promise<AgentSessionRow>;
  list(projectId?: string): Promise<AgentSessionRow[]>;
  get(id: string): Promise<AgentSessionRow>;
  screen(id: string, ansi?: boolean): Promise<{ session: AgentSessionRow; screen: string }>;
  send(id: string, input: { text?: unknown; keys?: unknown }): Promise<void>;
  resize(id: string, cols: unknown, rows: unknown): Promise<void>;
  kill(id: string): Promise<AgentSessionRow>;
  revive(id: string): Promise<AgentSessionRow>;
  merge(id: string, target: string): Promise<Record<string, unknown>>;
  /** Screen frames on change; polling stops when the last subscriber leaves. */
  subscribe(id: string, onFrame: (frame: ScreenFrame) => void): () => void;
  attachArgv(id: string): string[];
  /** Run one watcher tick now (for tests). */
  tick(): Promise<void>;
  /** Stop the background watcher. Idempotent; safe to call more than once. */
  close(): void;
}

export function createSessionService(options: SessionServiceOptions): SessionService {
  const { store, host } = options;
  const pollMs = options.streamPollMs ?? 250;
  const watcherInterval = options.watcherInterval ?? 0; // 0 = no timer (tests drive tick())
  const newId = options.randomId ?? ((): string => `dw-${randomBytes(5).toString('hex')}`);
  const env = options.env ?? process.env;
  const idleShellMs = options.idleShellMs ?? 60 * 60_000;
  const now = options.now ?? Date.now;
  // Last screen text and last activity (output change, input, create) per session; memory only.
  const lastScreen = new Map<string, string>();
  const lastActive = new Map<string, number>();
  const SHELL_COMMANDS = new Set(['bash', 'zsh', 'sh', 'dash', 'fish', 'ksh']);

  const requireRow = (id: string): AgentSessionRow => {
    if (!SESSION_ID_RE.test(id)) throw new SessionError(404, 'not-found', `session ${id} not found`);
    const row = store.getAgentSession(id);
    if (row === null) throw new SessionError(404, 'not-found', `session ${id} not found`);
    return row;
  };
  // Session events ride the global SSE (store events). Never the input text.
  const event = (kind: string, row: AgentSessionRow, extra: Record<string, unknown> = {}): void => {
    try {
      store.appendEvent({ projectId: row.projectId, ...(row.taskId !== null ? { taskId: row.taskId } : {}), kind, actor: 'sessions', payload: { session: serializeSession(row), ...extra } });
    } catch { /* store closing */ }
  };
  const ensureAvailable = async (): Promise<void> => {
    const reason = await host.unavailableReason();
    if (reason !== null) throw new SessionError(503, 'sessions-unavailable', reason);
  };
  const hostCall = async <T>(fn: () => Promise<T>): Promise<T> => {
    try {
      return await fn();
    } catch (err) {
      if (err instanceof SessionHostError) {
        throw new SessionError(err.code === 'not-found' ? 410 : err.code === 'sessions-unavailable' ? 503 : 502, err.code === 'not-found' ? 'session-gone' : err.code, err.message);
      }
      throw err;
    }
  };

  function customCli(agentId: string): { id: string; displayName: string | null; command: string[] } | undefined {
    const r = store.listAgents({ enabled: true }).find((x) => x.id === agentId && x.kind === 'custom-cli' && (x.command?.length ?? 0) > 0);
    return r === undefined ? undefined : { id: r.id, displayName: r.displayName, command: r.command as string[] };
  }

  function argvFor(agentId: string, o: ArgvOptions): string[] {
    const injected = options.resolveArgv?.(agentId, o);
    if (injected !== undefined && injected !== null) return injected;
    if (agentId === 'shell') {
      const shell = env.SHELL !== undefined && env.SHELL.startsWith('/') ? env.SHELL : '/bin/sh';
      return [shell];
    }
    const adapter = cliAdapter(agentId);
    if (adapter === undefined) {
      // A custom CLI registered under Connections › Agents runs its own command; it takes no model or resume flags.
      const custom = customCli(agentId);
      if (custom === undefined) throw new SessionError(400, 'bad-request', `unknown agent ${JSON.stringify(agentId)}; known: shell, ${CLI_ADAPTERS.map((a) => a.id).join(', ')}`);
      const command = options.resolveCommand(custom.command[0] as string);
      if (command === null) throw new SessionError(409, 'agent-not-installed', `${custom.displayName ?? custom.id} (${custom.command[0] as string}) is not installed on this host`);
      return [command, ...custom.command.slice(1)];
    }
    const command = options.resolveCommand(adapter.binary);
    if (command === null) throw new SessionError(409, 'agent-not-installed', `${adapter.label} (${adapter.binary}) is not installed on this host`);
    const rest = o.resume ? (adapter.resume({ model: o.model }) ?? adapter.interactive({ model: o.model, effort: o.effort })) : adapter.interactive(o);
    return [command, ...rest];
  }

  /** Reconcile record status with the host (exited panes, vanished sessions). */
  async function refresh(rows: AgentSessionRow[]): Promise<AgentSessionRow[]> {
    if (!rows.some((r) => r.status === 'running' || r.status === 'waiting')) return rows;
    let states: Awaited<ReturnType<SessionHost['list']>>;
    try { states = await host.list(); } catch { return rows; }
    const byName = new Map(states.map((s) => [s.name, s]));
    return rows.map((row) => {
      if (row.status !== 'running' && row.status !== 'waiting') return row;
      const state = byName.get(row.id);
      if (state !== undefined && !state.dead) return row;
      const updated = store.updateAgentSession(row.id, { status: 'exited', exitCode: state?.exitCode ?? null });
      event('session-exited', updated);
      return updated;
    });
  }

  /** Watcher: every ~2s, for sessions whose status is running|waiting, capture screen. */
  let watching = false;
  async function watcher(): Promise<void> {
    if (watching) return; // a slow tick must not overlap the next
    watching = true;
    try {
    const rows = store.listAgentSessions();
    const runningWaiting = rows.filter((r) => r.status === 'running' || r.status === 'waiting');
    if (runningWaiting.length === 0) return;
    for (const row of runningWaiting) {
      try {
        const { screen: text } = await screen(row.id, false);
        if (lastScreen.get(row.id) !== text) { lastScreen.set(row.id, text); lastActive.set(row.id, now()); }
      } catch { /* one broken pane must not stop the others */ }
    }
    if (idleShellMs > 0) await stopIdleShells(runningWaiting);
    } finally { watching = false; }
  }

  /**
   * A plain shell sitting at its own prompt (nothing running in it), with no
   * output change, no input and no one streaming it for idleShellMs, is
   * stopped so forgotten terminals do not pile up. Agent CLIs are never touched.
   */
  async function stopIdleShells(rows: AgentSessionRow[]): Promise<void> {
    const shells = rows.filter((r) => r.agentId === 'shell' && !streams.has(r.id));
    if (shells.length === 0) return;
    let states: Awaited<ReturnType<SessionHost['list']>>;
    try { states = await host.list(); } catch { return; }
    const byName = new Map(states.map((s) => [s.name, s]));
    for (const row of shells) {
      if (!lastActive.has(row.id)) lastActive.set(row.id, now()); // first sight after a restart starts the clock
      const since = lastActive.get(row.id) as number;
      const command = byName.get(row.id)?.command;
      if (command === undefined || !SHELL_COMMANDS.has(command) || now() - since < idleShellMs) continue;
      try { await host.kill(row.id); } catch (err) { if (!(err instanceof SessionHostError && err.code === 'not-found')) continue; }
      const updated = store.updateAgentSession(row.id, { status: 'killed' });
      lastActive.delete(row.id); lastScreen.delete(row.id);
      event('session-idle-stopped', updated, { idleMinutes: Math.round(idleShellMs / 60_000) });
    }
  }

  async function screen(id: string, ansi = true): Promise<{ session: AgentSessionRow; screen: string }> {
    const row = (await refresh([requireRow(id)]))[0] as AgentSessionRow;
    if (row.status === 'killed') return { session: row, screen: '' };
    try {
      const screen = await host.capture(id, { ansi });
      let updated = row;
      if (row.status === 'running' || row.status === 'waiting') {
        const waiting = classifySessionWaiting(screen);
        if (row.status === 'running' && waiting) {
          updated = store.updateAgentSession(row.id, { status: 'waiting' });
          event('session-waiting', updated);
        } else if (row.status === 'waiting' && !waiting) {
          updated = store.updateAgentSession(row.id, { status: 'running' });
          event('session-running', updated);
        }
      }
      return { session: updated, screen };
    } catch (err) {
      if (err instanceof SessionHostError && err.code === 'not-found') return { session: row, screen: '' };
      throw err;
    }
  }

  const streams = new Map<string, { listeners: Set<(f: ScreenFrame) => void>; timer: NodeJS.Timeout; last: ScreenFrame | null }>();
  let watcherTimer: NodeJS.Timeout | null = null;

  // Start the background watcher that updates session status between running/waiting/exited
  // every ~2s based on screen content, even when no viewer is actively calling screen().
  if (watcherInterval > 0) {
    watcherTimer = setInterval(() => { void watcher(); }, watcherInterval);
    watcherTimer.unref?.();
  }

  // Expose a close method to stop the watcher (called from serve.ts on shutdown)
  const close = (): void => {
    if (watcherTimer !== null) {
      clearInterval(watcherTimer);
      watcherTimer = null;
    }
  };

  return {
    unavailableReason: () => host.unavailableReason(),
    close,
    tick: async () => { await watcher(); },

    async create(input) {
      await ensureAvailable();
      if (typeof input.projectId !== 'string' || input.projectId === '') throw new SessionError(400, 'bad-request', 'projectId is required');
      if (typeof input.agentId !== 'string' || input.agentId === '') throw new SessionError(400, 'bad-request', 'agentId is required');
      if (input.model !== undefined && !MODEL_RE.test(input.model)) throw new SessionError(400, 'bad-request', `model must match ${MODEL_RE.source}`);
      if (input.effort !== undefined && !/^[a-z]{1,16}$/.test(input.effort)) throw new SessionError(400, 'bad-request', 'effort must be a lowercase word');
      if (input.prompt !== undefined && input.prompt.length > MAX_PROMPT) throw new SessionError(400, 'bad-request', 'prompt is too long');
      if (input.name !== undefined && !NAME_RE.test(input.name)) throw new SessionError(400, 'bad-request', 'name has invalid characters');
      if (input.taskId !== undefined && store.getTask(input.taskId) === null) throw new SessionError(404, 'not-found', `task ${input.taskId} not found`);
      const root = options.projectRoot(input.projectId);
      if (root === undefined) throw new SessionError(404, 'not-found', `project ${input.projectId} has no registered repository path`);
      let cwd = resolve(root);
      let branch: string | null = null;
      let worktree: string | null = null;
      if (input.worktree !== undefined && input.worktree !== '') {
        try {
          const wt = createSessionWorktree(root, input.worktree);
          cwd = wt.path; branch = wt.branch; worktree = wt.path;
          try { options.onWorktreeCreated?.(input.agentId, root, wt.path); } catch { /* the CLI then asks for trust itself */ }
        } catch (err) {
          if (err instanceof WorktreeError) throw new SessionError(err.code === 'bad-request' ? 400 : 409, err.code, err.message);
          throw err;
        }
      } else if (input.cwd !== undefined && input.cwd !== '') {
        cwd = resolve(input.cwd);
        if (!insideProject(cwd, root)) throw new SessionError(400, 'bad-request', 'cwd must be inside the project or its worktrees directory');
      }
      if (!existsSync(cwd) || !statSync(cwd).isDirectory()) throw new SessionError(400, 'bad-request', `cwd ${cwd} is not a directory`);
      const argv = argvFor(input.agentId, { prompt: input.prompt, model: input.model, effort: input.effort, resume: false });
      const id = newId();
      const cols = clamp(input.cols, 20, 500, 120);
      const rows = clamp(input.rows, 5, 200, 32);
      await hostCall(() => host.create({ name: id, cwd, argv, cols, rows, env: { DEVWEFT_SESSION_ID: id } }));
      // A custom CLI has no prompt flag: type the opening message into it instead of dropping it.
      if (input.prompt && cliAdapter(input.agentId) === undefined && customCli(input.agentId) !== undefined) {
        await hostCall(() => host.sendText(id, input.prompt as string));
        await hostCall(() => host.sendKeys(id, ['Enter']));
      }
      const row = store.insertAgentSession({
        id, projectId: input.projectId, taskId: input.taskId ?? null, agentId: input.agentId, model: input.model ?? null,
        name: input.name ?? (worktree !== null ? (input.worktree as string) : input.agentId), cwd, branch, worktree, argv,
      });
      event('session-created', row);
      return row;
    },

    async list(projectId) {
      return refresh(store.listAgentSessions(projectId !== undefined ? { projectId } : undefined));
    },

    async get(id) {
      return (await refresh([requireRow(id)]))[0] as AgentSessionRow;
    },

    screen,

    async send(id, input) {
      const row = (await refresh([requireRow(id)]))[0] as AgentSessionRow;
      if (row.status !== 'running' && row.status !== 'waiting') throw new SessionError(409, 'session-not-running', `session ${id} is ${row.status}; revive it first`);
      const text = typeof input.text === 'string' ? input.text : '';
      const keys = input.keys ?? [];
      if (!Array.isArray(keys) || keys.length > 64 || keys.some((k) => typeof k !== 'string' || !NAMED_KEY_RE.test(k))) {
        throw new SessionError(400, 'bad-request', 'keys must be up to 64 tmux key names (Enter, Escape, Tab, Up, C-c, ...)');
      }
      if (text === '' && keys.length === 0) throw new SessionError(400, 'bad-request', 'text or keys is required');
      if (text.length > MAX_INPUT) throw new SessionError(400, 'bad-request', 'text is too long');
      lastActive.set(id, now());
      if (text !== '') await hostCall(() => host.sendText(id, text));
      if (keys.length > 0) await hostCall(() => host.sendKeys(id, keys as string[]));
    },

    async resize(id, cols, rows) {
      const row = requireRow(id);
      if (typeof cols !== 'number' || typeof rows !== 'number' || !Number.isInteger(cols) || !Number.isInteger(rows) || cols < 20 || cols > 500 || rows < 5 || rows > 200) {
        throw new SessionError(400, 'bad-request', 'cols must be an integer 20..500 and rows 5..200');
      }
      if (row.status === 'killed') throw new SessionError(409, 'session-not-running', `session ${id} is killed`);
      await hostCall(() => host.resize(id, cols, rows));
    },

    async kill(id) {
      const row = requireRow(id);
      if (row.status === 'killed') return row;
      try { await host.kill(id); } catch (err) { if (!(err instanceof SessionHostError && err.code === 'not-found')) throw err; }
      const updated = store.updateAgentSession(id, { status: 'killed' });
      event('session-killed', updated);
      return updated;
    },

    async revive(id) {
      await ensureAvailable();
      const row = (await refresh([requireRow(id)]))[0] as AgentSessionRow;
      if (row.status === 'running' || row.status === 'waiting') throw new SessionError(409, 'session-running', `session ${id} is still running`);
      if (!existsSync(row.cwd)) throw new SessionError(409, 'cwd-missing', `working directory ${row.cwd} no longer exists`);
      const argv = argvFor(row.agentId, { model: row.model ?? undefined, resume: true });
      const alive = (await hostCall(() => host.list())).some((s) => s.name === id);
      if (alive) await hostCall(() => host.revive(id, row.cwd, argv, { DEVWEFT_SESSION_ID: id }));
      else await hostCall(() => host.create({ name: id, cwd: row.cwd, argv, cols: 120, rows: 32, env: { DEVWEFT_SESSION_ID: id } }));
      const updated = store.updateAgentSession(id, { status: 'running', exitCode: null, argv });
      event('session-revived', updated);
      return updated;
    },

    async merge(id, target) {
      const row = requireRow(id);
      if (row.worktree === null || row.branch === null) throw new SessionError(409, 'no-worktree', `session ${id} has no DevWeft worktree to merge`);
      const root = options.projectRoot(row.projectId);
      if (root === undefined) throw new SessionError(404, 'not-found', `project ${row.projectId} has no registered repository path`);
      try {
        const result = mergeSessionBranch({ repoRoot: root, worktree: row.worktree, branch: row.branch, target });
        event('session-merged', row, { target, result: result.status, ...(result.status === 'merged' ? { mergeSha: result.mergeSha } : {}) });
        return result;
      } catch (err) {
        if (err instanceof WorktreeError) {
          const status = err.code === 'bad-request' ? 400 : err.code === 'git-failed' ? 500 : 409;
          throw new SessionError(status, err.code, err.message, err.paths);
        }
        throw err;
      }
    },

    subscribe(id, onFrame) {
      requireRow(id);
      let entry = streams.get(id);
      if (entry === undefined) {
        const created: { listeners: Set<(f: ScreenFrame) => void>; timer: NodeJS.Timeout; last: ScreenFrame | null } = {
          listeners: new Set(), timer: undefined as unknown as NodeJS.Timeout, last: null,
        };
        let busy = false;
        const tick = async (): Promise<void> => {
          if (busy) return;
          busy = true;
          try {
            const frame = await screen(id);
            if (created.last === null || created.last.screen !== frame.screen || created.last.status !== frame.session.status) {
              created.last = { screen: frame.screen, status: frame.session.status };
              for (const l of created.listeners) l(created.last);
            }
          } catch { /* transient host error: retry next tick */ } finally {
            busy = false;
          }
        };
        created.timer = setInterval(() => { void tick(); }, pollMs);
        created.timer.unref?.();
        streams.set(id, created);
        entry = created;
        void tick();
      } else if (entry.last !== null) {
        onFrame(entry.last); // a late subscriber gets the current frame at once
      }
      entry.listeners.add(onFrame);
      const own = entry;
      return () => {
        own.listeners.delete(onFrame);
        if (own.listeners.size === 0) {
          clearInterval(own.timer);
          if (streams.get(id) === own) streams.delete(id);
        }
      };
    },

    attachArgv(id) {
      requireRow(id);
      return host.attachArgv(id);
    },
  };
}

/** The API seam serve passes to `createApiServer` (ADR-044). */
export function createSessionsSeam(options: {
  store: Store;
  /** DevWeft state root: names the private tmux socket. */
  home: string;
  /** `<logs>/tasks`, where worker transcripts live. */
  tasksRoot: string;
  projectRoot(projectId: string): string | undefined;
  host?: SessionHost;
  /** Poll interval for the background watcher (ms). */
  watcherInterval?: number;
  /** Config `agyTrustSessionWorktrees` (default on): trust new session worktrees in Antigravity. */
  agyTrustWorktrees?: () => boolean;
}): { service: SessionService; listClis: () => Promise<unknown>; transcript: (taskId: string, o: { attempt?: number | undefined; maxBytes?: number | undefined }) => unknown } {
  const probe = createCliProbe();
  const service = createSessionService({
    store: options.store,
    host: options.host ?? createTmuxSessionHost({ home: options.home }),
    projectRoot: options.projectRoot,
    resolveCommand: whichCommand,
    watcherInterval: options.watcherInterval ?? 2000,
    onWorktreeCreated: (agentId, root, wt) => {
      if (agentId === 'agy' && (options.agyTrustWorktrees?.() ?? true)) trustAgyWorktree(agySettingsPath(homedir()), root, wt);
    },
  });
  return {
    service,
    listClis: async () => {
      const built = await probe();
      const custom = options.store.listAgents({ enabled: true }).filter((r) => r.kind === 'custom-cli' && (r.command?.length ?? 0) > 0 && !built.some((b) => b.id === r.id))
        .map((r) => {
          const path = whichCommand((r.command as string[])[0] as string);
          return { id: r.id, label: r.displayName ?? r.id, binary: (r.command as string[])[0] as string, installed: path !== null, path, version: null, models: [], modelsSource: 'none' as const, efforts: [], paid: false, supportsResume: false, custom: true };
        });
      return [...built, ...custom];
    },
    transcript: (taskId, o) => readTaskTranscript(options.tasksRoot, taskId, o),
  };
}
