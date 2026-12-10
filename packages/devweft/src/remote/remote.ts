// Git remote (ADR-028, ADR-021, ADR-022; PRD DW-014, DW-023): the optional
// remote for a project. A project works with no remote at all; connecting
// and changing scopes need the admitted `local` scope (enforced at the API
// admission layer and again in serve); auth is recorded by method *name*
// only — git's own credential helper or the SSH agent does the credential
// work, and the keychain method stores only the keychain reference. Every
// push passes `checkPush` before any git call: never `main`/target, only
// `task/<id>-<slug>` with `push-task` or `ai/integration` with `push-ai`,
// and never a force/non-fast-forward update. Repository settings are never
// changed. Auth or network failure keeps local commits intact with exactly
// one recorded attempt — no retry loop. GitHub operations each require
// their scope before any `gh` call. Git runs through the injected
// `GitRunner` from the checkout port (`execFile` argv arrays, no shell).
// Node built-ins only; no network calls in tests (local bare repositories
// and stubbed runners only).
import { execFileSync } from 'node:child_process';
import type { Store, StoredRemote } from '../store/index.ts';
import { REMOTE_SCOPES } from '../store/index.ts';
import { createRedactor } from '../log/index.ts';
import type { Redactor } from '../log/index.ts';
import type { GitRunner, GitRunResult } from '../checkout/index.ts';

export { REMOTE_SCOPES };

/** Error for remote validation and refusal outcomes. `code` is the wire-stable reason. */
export class RemoteError extends Error {
  readonly code: string;
  constructor(message: string, code = 'remote-error') {
    super(message);
    this.name = 'RemoteError';
    this.code = code;
  }
}

/** Auth method names recorded on a `remotes` row (never a credential value). */
export const REMOTE_AUTH_METHODS = ['gh', 'credential-helper', 'ssh-agent', 'keychain-token'] as const;

/** One recorded auth method name (ADR-021). */
export type RemoteAuthMethod = (typeof REMOTE_AUTH_METHODS)[number];

/** Result of one `gh` CLI invocation (argv array, no shell). */
export interface GhRunResult {
  status: number;
  stdout: string;
  stderr: string;
}

/** Injectable `gh` runner; the default spawns `gh` with an argument array and no shell. */
export type GhRunner = (args: string[]) => GhRunResult;

/** Input for `connect`: the approved scopes and the auth method name only. */
export interface ConnectInput {
  projectId: string;
  url: string;
  scopes: readonly string[];
  authMethod: string;
  keychainRef?: string;
}

/** `checkPush` input: the project and the branch ref about to be pushed. */
export interface CheckPushInput {
  projectId: string;
  ref: string;
  /** An explicitly force-requested push (`git push --force`); always refused. */
  force?: boolean;
}

/** `checkPush` outcome, using the living spec's exact reason strings. */
export type CheckPushResult =
  | { allowed: true }
  | { allowed: false; reason: 'no-remote' | 'protected-branch' | 'force' | 'unknown-branch' | 'scope-missing' };

/** Input for `push`: one branch of one local repository. */
export interface PushInput {
  projectId: string;
  repositoryPath: string;
  ref: string;
  force?: boolean;
  /**
   * A known credential value used *only* to register itself with the shared
   * redactor before any output is emitted. It is never stored, logged or
   * returned; pushing never needs it (git's helper/agent authenticates).
   */
  credential?: string;
}

/** Outcome of one `push` attempt. Refusals carry `attempts: 0`; a failed attempt carries `attempts: 1`. */
export type PushOutcome =
  | { ok: true; ref: string; commit: string; attempts: 1 }
  | { ok: false; reason: 'no-remote' | 'protected-branch' | 'force' | 'unknown-branch' | 'scope-missing'; attempts: 0 }
  | { ok: false; kind: 'auth' | 'network'; detail: string; attempts: 1 };

/** One GitHub operation request; each `op` requires its own scope (ADR-028). */
export type GithubOpInput =
  | { projectId: string; op: 'open-pr'; branch: string }
  | { projectId: string; op: 'read-issues' }
  | { projectId: string; op: 'comment-issues'; issue: number; body: string };

/** Outcome of one GitHub operation. */
export type GithubOutcome =
  | { ok: true; op: 'open-pr'; url: string }
  | { ok: true; op: 'read-issues'; issues: unknown[] }
  | { ok: true; op: 'comment-issues'; issue: number }
  | { ok: false; reason: 'no-remote' | 'scope-missing' | 'gh-failed'; detail?: string };

/** Options for `createRemoteService`. */
export interface RemoteServiceOptions {
  store: Store;
  /** Injectable git runner (checkout port); defaults to `execFile` argv, no shell. */
  gitRunner?: GitRunner;
  /** Absolute path to the git binary for the default runner. Default `git`. */
  gitPath?: string;
  /** Injectable `gh` runner; defaults to `execFile` argv, no shell. */
  ghRunner?: GhRunner;
  /** Absolute path to the gh binary for the default runner. Default `gh`. */
  ghPath?: string;
  /** Shared redactor (ADR-033); defaults to a fresh one. */
  redactor?: Redactor;
}

export interface RemoteService {
  /** Record (or replace) a project's remote with exactly the approved scopes. */
  connect(input: ConnectInput): StoredRemote;
  /** Replace a project's granted scopes with exactly the approved set. */
  setScopes(input: { projectId: string; scopes: readonly string[] }): StoredRemote;
  /** The project's remote record, or `null`. */
  status(projectId: string): StoredRemote | null;
  /** Every project's remote record, in project-id order. */
  list(): StoredRemote[];
  /** Remove a project's remote record; `true` when one existed. */
  disconnect(projectId: string): boolean;
  /** The push gate; pure over the stored record (no git call). */
  checkPush(input: CheckPushInput): CheckPushResult;
  /** Run `checkPush`, then push exactly once. Refusals and failures record one event. */
  push(input: PushInput): Promise<PushOutcome>;
  /** Run one scope-gated GitHub operation (zero `gh` calls when refused). */
  githubOp(input: GithubOpInput): Promise<GithubOutcome>;
  /** Always refused: DevWeft never changes repository settings (ADR-028). */
  requestSettingsChange(input: { projectId: string; setting: string }): never;
}

const KNOWN_SCOPES: ReadonlySet<string> = new Set(REMOTE_SCOPES);
const KNOWN_AUTH_METHODS: ReadonlySet<string> = new Set(REMOTE_AUTH_METHODS);
const TASK_BRANCH_RE = /^task\/[A-Za-z0-9][A-Za-z0-9._-]*-[A-Za-z0-9][A-Za-z0-9._-]*$/;

/** A task branch must also pass the checkout segment discipline (no `..`, no trailing `.`). */
function isTaskBranch(branch: string): boolean {
  return TASK_BRANCH_RE.test(branch) && !branch.includes('..') && !branch.endsWith('-') && !branch.endsWith('.');
}
const INTEGRATION_BRANCH = 'ai/integration';

// Accepted remote URL forms. A leading '-' would reach git as an option
// (`--upload-pack=<cmd>`) and '<transport>::' forms (ext::) run commands,
// so only these shapes are stored; git also receives the URL after '--'.
const REMOTE_URL_RE = /^(?:(?:https|ssh|file):\/\/[^\s]+|[A-Za-z0-9._-]+@[A-Za-z0-9.-]+:[^\s]+|\/[^\s]*|[A-Za-z]:[\\/][^\s]*)$/;

function requireRemoteUrl(raw: string): string {
  const url = raw.trim();
  if (url === '') throw new RemoteError('url is required', 'bad-request');
  // eslint-disable-next-line no-control-regex
  if (url.startsWith('-') || url.includes('::') || /[\u0000-\u001f\u007f]/.test(url) || !REMOTE_URL_RE.test(url)) {
    throw new RemoteError('url must be https://, ssh://, user@host:path, file:// or an absolute local path', 'bad-request');
  }
  return url;
}
const AUTH_FAILURE_RE = /authentication failed|permission denied|could not read username|401|403|invalid credentials?/i;

function defaultGitRunner(gitPath: string): GitRunner {
  return (args, options) => {
    try {
      const stdout = execFileSync(gitPath, args, {
        cwd: options?.cwd,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
        maxBuffer: 16 * 1024 * 1024,
      });
      return { status: 0, stdout, stderr: '' };
    } catch (err) {
      const e = err as { status?: number | null; stdout?: unknown; stderr?: unknown; message?: string };
      return {
        status: typeof e.status === 'number' ? e.status : 1,
        stdout: typeof e.stdout === 'string' ? e.stdout : '',
        stderr: typeof e.stderr === 'string' ? e.stderr : (e.message ?? String(err)),
      };
    }
  };
}

function defaultGhRunner(ghPath: string): GhRunner {
  return (args) => {
    try {
      const stdout = execFileSync(ghPath, args, {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
        maxBuffer: 16 * 1024 * 1024,
      });
      return { status: 0, stdout, stderr: '' };
    } catch (err) {
      const e = err as { status?: number | null; stdout?: unknown; stderr?: unknown; message?: string };
      return {
        status: typeof e.status === 'number' ? e.status : 1,
        stdout: typeof e.stdout === 'string' ? e.stdout : '',
        stderr: typeof e.stderr === 'string' ? e.stderr : (e.message ?? String(err)),
      };
    }
  };
}

function requireProjectId(projectId: string): string {
  const trimmed = projectId.trim();
  if (trimmed === '') throw new RemoteError('projectId is required', 'bad-request');
  return trimmed;
}

function validateScopes(scopes: readonly string[]): string[] {
  const out: string[] = [];
  for (const scope of scopes) {
    if (!KNOWN_SCOPES.has(scope)) throw new RemoteError(`unknown remote scope "${scope}"`, 'unknown-scope');
    if (!out.includes(scope)) out.push(scope);
  }
  return out;
}

function validateAuthMethod(authMethod: string): string {
  const method = authMethod.trim();
  if (!KNOWN_AUTH_METHODS.has(method)) {
    throw new RemoteError(`unknown auth method "${authMethod}"; expected one of ${REMOTE_AUTH_METHODS.join(', ')}`, 'unknown-auth-method');
  }
  return method;
}

/** Normalize a pushed ref: strip an optional `refs/heads/` prefix. */
function branchName(ref: string): string {
  const trimmed = ref.trim();
  return trimmed.startsWith('refs/heads/') ? trimmed.slice('refs/heads/'.length) : trimmed;
}

export function createRemoteService(options: RemoteServiceOptions): RemoteService {
  const store = options.store;
  const gitRunner = options.gitRunner ?? defaultGitRunner(options.gitPath ?? 'git');
  const ghRunner = options.ghRunner ?? defaultGhRunner(options.ghPath ?? 'gh');
  const redactor = options.redactor ?? createRedactor();

  function redact(text: string): string {
    return redactor.redact(text);
  }

  function appendRemoteEvent(kind: string, projectId: string, payload: Record<string, unknown>): void {
    // Every emitted payload is redacted before it reaches the store (DW-023):
    // a URL or git error carrying a credential can never land in an event.
    const safe: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(payload)) {
      safe[key] = typeof value === 'string' ? redact(value) : value;
    }
    store.appendEvent({ projectId, kind, actor: 'remote', payload: safe });
  }

  function connect(input: ConnectInput): StoredRemote {
    const projectId = requireProjectId(input.projectId);
    const url = requireRemoteUrl(input.url);
    const scopes = validateScopes(input.scopes);
    const auth = validateAuthMethod(input.authMethod);
    const keychainRef = auth === 'keychain-token' ? (input.keychainRef?.trim() || null) : null;
    if (auth === 'keychain-token' && keychainRef === null) {
      throw new RemoteError('keychain-token requires a keychain reference (a name, never a token value)', 'bad-request');
    }
    store.upsertRemote({ projectId, url, scopes, auth, keychainRef });
    appendRemoteEvent('remote.connected', projectId, {
      url: redact(url),
      scopes: scopes.join(','),
      auth,
    });
    const row = store.getRemote(projectId);
    if (row === null) throw new RemoteError(`remote for project "${projectId}" was not stored`, 'internal');
    return row;
  }

  function setScopes(input: { projectId: string; scopes: readonly string[] }): StoredRemote {
    const projectId = requireProjectId(input.projectId);
    const row = store.getRemote(projectId);
    if (row === null) throw new RemoteError(`no remote connected for project "${projectId}"`, 'no-remote');
    const scopes = validateScopes(input.scopes);
    store.upsertRemote({ projectId, url: row.url, scopes, auth: row.auth, keychainRef: row.keychainRef });
    appendRemoteEvent('remote.scopes-changed', projectId, { scopes: scopes.join(',') });
    const updated = store.getRemote(projectId);
    if (updated === null) throw new RemoteError(`remote for project "${projectId}" was not stored`, 'internal');
    return updated;
  }

  function status(projectId: string): StoredRemote | null {
    return store.getRemote(requireProjectId(projectId));
  }

  function list(): StoredRemote[] {
    return store.listRemotes();
  }

  function disconnect(projectId: string): boolean {
    const trimmed = requireProjectId(projectId);
    const removed = store.deleteRemote(trimmed);
    if (removed) appendRemoteEvent('remote.disconnected', trimmed, {});
    return removed;
  }

  function checkPush(input: CheckPushInput): CheckPushResult {
    const projectId = requireProjectId(input.projectId);
    const row = store.getRemote(projectId);
    if (row === null) return { allowed: false, reason: 'no-remote' };
    const branch = branchName(input.ref);
    // Protected/default refs are refused before any scope consideration:
    // `main` never accepts a push from DevWeft, even with every scope
    // approved (ADR-028). Owner approval for protected pushes is deferred
    // (see design §Deferred); force is refused next.
    if (branch === 'main') return { allowed: false, reason: 'protected-branch' };
    if (input.force === true) return { allowed: false, reason: 'force' };
    if (branch === INTEGRATION_BRANCH) {
      return row.scopes.includes('push-ai') ? { allowed: true } : { allowed: false, reason: 'scope-missing' };
    }
    if (isTaskBranch(branch)) {
      return row.scopes.includes('push-task') ? { allowed: true } : { allowed: false, reason: 'scope-missing' };
    }
    return { allowed: false, reason: 'unknown-branch' };
  }

  function refused(projectId: string, ref: string, reason: 'no-remote' | 'protected-branch' | 'force' | 'unknown-branch' | 'scope-missing'): PushOutcome {
    appendRemoteEvent('remote.push-refused', projectId, { ref, reason });
    return { ok: false, reason, attempts: 0 };
  }

  async function push(input: PushInput): Promise<PushOutcome> {
    const projectId = requireProjectId(input.projectId);
    const branch = branchName(input.ref);
    // A caller-supplied credential is registered for redaction only — never
    // stored, logged or returned (DW-023).
    if (input.credential !== undefined && input.credential !== '') redactor.registerSecret(input.credential);
    const gate = checkPush({ projectId, ref: branch, force: input.force === true });
    if (!gate.allowed) return refused(projectId, branch, gate.reason);
    const row = store.getRemote(projectId) as StoredRemote;

    const local = gitRunner(['-C', input.repositoryPath, 'rev-parse', '--verify', '--quiet', `refs/heads/${branch}`]);
    if (local.status !== 0) {
      const detail = redact((local.stderr || local.stdout).trim());
      appendRemoteEvent('remote.push-failed', projectId, { ref: branch, kind: 'network', detail });
      return { ok: false, kind: 'network', detail, attempts: 1 };
    }
    const localCommit = local.stdout.trim();

    // Fast-forward check: a remote ref that does not exist is a new branch;
    // an existing remote commit must be an ancestor of the local commit.
    const remote = gitRunner(['ls-remote', '--', row.url, `refs/heads/${branch}`]);
    const remoteCommit = remote.status === 0 ? remote.stdout.trim().split(/\s+/)[0] ?? '' : '';
    if (remote.status === 0 && remoteCommit !== '' && remoteCommit !== localCommit) {
      const ancestor = gitRunner(['-C', input.repositoryPath, 'merge-base', '--is-ancestor', remoteCommit, localCommit]);
      if (ancestor.status !== 0) return refused(projectId, branch, 'force');
    }

    // Exactly one push attempt, never forced, never a widening refspec.
    const pushed = gitRunner(['-C', input.repositoryPath, 'push', '--', row.url, `${branch}:${branch}`]);
    if (pushed.status !== 0) {
      const raw = (pushed.stderr || pushed.stdout).trim();
      const kind: 'auth' | 'network' = AUTH_FAILURE_RE.test(raw) ? 'auth' : 'network';
      const detail = redact(raw);
      appendRemoteEvent('remote.push-failed', projectId, { ref: branch, kind, detail });
      return { ok: false, kind, detail, attempts: 1 };
    }
    appendRemoteEvent('remote.push', projectId, { ref: branch, commit: localCommit });
    return { ok: true, ref: branch, commit: localCommit, attempts: 1 };
  }

  async function githubOp(input: GithubOpInput): Promise<GithubOutcome> {
    const projectId = requireProjectId(input.projectId);
    const requiredScope = input.op;
    const row = store.getRemote(projectId);
    if (row === null || !row.scopes.includes(requiredScope)) {
      appendRemoteEvent('remote.github-refused', projectId, { op: input.op, reason: row === null ? 'no-remote' : 'scope-missing' });
      return { ok: false, reason: row === null ? 'no-remote' : 'scope-missing' };
    }
    switch (input.op) {
      case 'open-pr': {
        const r = ghRunner(['pr', 'create', '--head', branchName(input.branch), '--base', INTEGRATION_BRANCH]);
        if (r.status !== 0) {
          const detail = redact((r.stderr || r.stdout).trim());
          appendRemoteEvent('remote.github-refused', projectId, { op: input.op, reason: 'gh-failed', detail });
          return { ok: false, reason: 'gh-failed', detail };
        }
        return { ok: true, op: 'open-pr', url: redact(r.stdout.trim()) };
      }
      case 'read-issues': {
        const r = ghRunner(['issue', 'list', '--json', 'number,title,state,url']);
        if (r.status !== 0) {
          const detail = redact((r.stderr || r.stdout).trim());
          appendRemoteEvent('remote.github-refused', projectId, { op: input.op, reason: 'gh-failed', detail });
          return { ok: false, reason: 'gh-failed', detail };
        }
        let issues: unknown[] = [];
        try {
          const parsed = JSON.parse(r.stdout) as unknown;
          if (Array.isArray(parsed)) issues = parsed;
        } catch { /* a non-JSON reply is an empty list, never a crash */ }
        return { ok: true, op: 'read-issues', issues };
      }
      case 'comment-issues': {
        const r = ghRunner(['issue', 'comment', String(input.issue), '--body', input.body]);
        if (r.status !== 0) {
          const detail = redact((r.stderr || r.stdout).trim());
          appendRemoteEvent('remote.github-refused', projectId, { op: input.op, reason: 'gh-failed', detail });
          return { ok: false, reason: 'gh-failed', detail };
        }
        return { ok: true, op: 'comment-issues', issue: input.issue };
      }
    }
  }

  function requestSettingsChange(input: { projectId: string; setting: string }): never {
    const projectId = requireProjectId(input.projectId);
    // Refused before any git/`gh` call: repository settings, rulesets and
    // branch protections are never changed through DevWeft (ADR-028).
    appendRemoteEvent('remote.settings-refused', projectId, { setting: input.setting.trim() });
    throw new RemoteError(
      'repository settings changes are refused: DevWeft never changes repository settings, rulesets or branch protections (ADR-028)',
      'settings-change-refused',
    );
  }

  return { connect, setScopes, status, list, disconnect, checkPush, push, githubOp, requestSettingsChange };
}
