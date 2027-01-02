// Git remote (ADR-028, ADR-021, ADR-022; PRD DW-014, DW-023): the optional
// remote for a project. A project works with no remote at all; connecting
// and changing scopes need the admitted `local` scope (enforced at the API
// admission layer and again in serve); auth is recorded by method *name*
// only — git's own credential helper or the SSH agent does the credential
// work. `keychain-token` is refused by `connectVerified` (git-remote-fixes). Every
// push passes `checkPush` before any git call: never `main`/target, only
// `task/<id>-<slug>` with `push-task` or `ai/integration` with `push-ai`,
// and never a force/non-fast-forward update. Repository settings are never
// changed. Auth or network failure keeps local commits intact with exactly
// one recorded attempt — no retry loop. GitHub operations each require
// their scope before any `gh` call. Git runs through the injected
// `GitRunner` from the checkout port (`execFile` argv arrays, no shell).
// Node built-ins only; no network calls in tests (local bare repositories
// and stubbed runners only).
import { execFile, execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { isIPv6 } from 'node:net';
import type { Store, StoredRemote } from '../store/index.ts';
import { REMOTE_SCOPES } from '../store/index.ts';
import { createRedactor } from '../log/index.ts';
import type { Redactor } from '../log/index.ts';
import { hardenedGitArgs, hardenedGitEnv, validateCheckoutGitDir } from '../checkout/index.ts';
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
export type GhRunner = (args: string[]) => GhRunResult | Promise<GhRunResult>;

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
  /** The task owning this branch; its commits live in the checkout, not on the repository ref. */
  task?: { checkoutPath: string; baseRef: string | null };
}

/** Outcome of one `push` attempt. Refusals carry `attempts: 0`; a failed attempt carries `attempts: 1`. */
export type PushOutcome =
  | { ok: true; ref: string; commit: string; attempts: 1 }
  | { ok: false; reason: 'no-remote' | 'protected-branch' | 'force' | 'unknown-branch' | 'scope-missing'; attempts: 0 }
  | { ok: false; kind: PushFailureKind; detail: string; attempts: 1 };

export type PushFailureKind = 'auth' | 'network' | 'local' | 'secret';

/** One GitHub operation request; each `op` requires its own scope (ADR-028). */
export type GithubOpInput =
  | { projectId: string; op: 'open-pr'; branch: string; title?: string; body?: string }
  | { projectId: string; op: 'read-issues' }
  | { projectId: string; op: 'comment-issues'; issue: number; body: string };

/** Outcome of one GitHub operation. */
export type GithubOutcome =
  | { ok: true; op: 'open-pr'; url: string }
  | { ok: true; op: 'read-issues'; issues: unknown[] }
  | { ok: true; op: 'comment-issues'; issue: number }
  | { ok: false; reason: 'no-remote' | 'scope-missing' | 'gh-failed' | 'unsupported-remote' | 'bad-request'; detail?: string };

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
  /** Registered repository for a project; enables the project check in `connectVerified`. */
  projectRepository?: (projectId: string) => string | null;
  /** GitHub Enterprise hosts (host or host:port) allowed for `gh --repo`; defaults to GH_HOST and DEVWEFT_GITHUB_HOSTS. */
  githubHosts?: readonly string[];
  /** Overrides the network timeouts (tests). */
  networkTimeoutMs?: number;
  /** Secret findings in a unified diff; any finding stops a task push. */
  scanDiff?: (diff: string) => ReadonlyArray<{ file: string; line: number; kind: string }>;
}

export interface RemoteService {
  /** Record (or replace) a project's remote with exactly the approved scopes. */
  connect(input: ConnectInput): StoredRemote;
  /** `connect` after checking the project, the auth pairing and reachability. */
  connectVerified(input: ConnectInput): Promise<StoredRemote>;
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
const REMOTE_URL_RE = /^(?:(?:https|ssh|file):\/\/[^\s]+|[A-Za-z0-9._-]+@(?:[A-Za-z0-9._-]+|\[[0-9A-Fa-f:.]+\]):[^\s]+|\/[^\s]*|[A-Za-z]:[\\/][^\s]*)$/;

const TOKEN_SHAPE_RE = /(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|glpat-[A-Za-z0-9_-]{16,})/;
const SCP_RE = /^([A-Za-z0-9._-]+)@([A-Za-z0-9._-]+|\[[0-9A-Fa-f:.]+\]):(.+)$/;
const CREDENTIAL_IN_URL = 'url must not contain a user name, password, token or query string; sign in with gh, Git or SSH instead';
const KEYCHAIN_UNSUPPORTED = 'keychain-token is not supported yet; use gh, credential-helper or ssh-agent';

type Transport = 'https' | 'ssh' | 'local';
function transportOf(url: string): Transport {
  if (url.startsWith('https://')) return 'https';
  if (url.startsWith('ssh://') || SCP_RE.test(url)) return 'ssh';
  return 'local';
}

function requireRemoteUrl(raw: string): string {
  const url = raw.trim();
  if (url === '') throw new RemoteError('url is required', 'bad-request');
  // eslint-disable-next-line no-control-regex
  if (url.startsWith('-') || url.replace(/^((?:https|ssh):\/\/(?:[^/@]*@)?|[^/@:]+@)\[[0-9A-Fa-f:.]+\]/, '$1').includes('::') || /[\u0000-\u001f\u007f]/.test(url) || !REMOTE_URL_RE.test(url)) {
    throw new RemoteError('url must be https://, ssh://, user@host:path, file:// or an absolute local path', 'bad-request');
  }
  if (TOKEN_SHAPE_RE.test(url)) throw new RemoteError(CREDENTIAL_IN_URL, 'bad-request');
  const bad = (message: string): never => { throw new RemoteError(message, 'bad-request'); };
  const drive = /^[A-Za-z]:[\\/]/.test(url);
  const scp = SCP_RE.exec(url);
  const scheme = /^(https|ssh|file):\/\//.exec(url)?.[1];
  if (!drive && url.includes('\\')) bad('url must not contain backslashes');
  if ((scheme || scp) && /[?#]/.test(url)) throw new RemoteError(CREDENTIAL_IN_URL, 'bad-request');
  let decoded = url;
  try { decoded = decodeURIComponent(url); } catch { if (scheme || scp) bad('url is not a valid URL'); }
  if (TOKEN_SHAPE_RE.test(decoded)) throw new RemoteError(CREDENTIAL_IN_URL, 'bad-request');
  if (/(^|[\\/:])\.\.([\\/]|$)/.test(decoded)) bad('url must not contain ".." path segments');
  if (url.startsWith('//')) bad('network share paths are not supported; use a local path or a hosted URL');
  if (scp) {
    const path = decodeURIComponent(scp[3] as string);
    if (scp[2]?.startsWith('[') && !isIPv6(scp[2].slice(1, -1))) bad('url must include a valid host');
    if (scp[1]?.startsWith('-') || scp[2]?.startsWith('-') || /[\\?#]/.test(path) || path.startsWith('//') || path.replace(/^\/+/, '').split('/')[0]?.includes('@')) {
      throw new RemoteError(CREDENTIAL_IN_URL, 'bad-request');
    }
  } else if (scheme) {
    if (/[\\?#\u0000-\u001f]/.test(decoded)) bad('url contains unsupported characters');
    const rest = url.slice(scheme.length + 3);
    const authority = rest.split('/')[0] ?? '';
    if (scheme === 'file') {
      if (authority !== '' || rest.startsWith('//') || decoded.startsWith('file:////')) bad('file:// URLs must name a local path, such as file:///srv/repo.git');
      if (rest.includes('@')) throw new RemoteError(CREDENTIAL_IN_URL, 'bad-request');
    } else {
      const at = authority.split('@');
      const user = at.length > 1 ? (at[0] as string) : null;
      const hostPort = at[at.length - 1] as string;
      const path = decodeURIComponent(rest.slice(authority.length));
      // `user:1234/secret@host` parses as host:port, so '@' in a path is refused after a port.
      if (at.length > 2 || (path.includes('@') && /:\d+$/.test(hostPort))
        || (user !== null && (scheme !== 'ssh' || !/^[A-Za-z0-9_][A-Za-z0-9._-]*$/.test(user)))) {
        throw new RemoteError(CREDENTIAL_IN_URL, 'bad-request');
      }
      if (!/^(?:[A-Za-z0-9_][A-Za-z0-9._-]*|\[[0-9A-Fa-f:.]+\])(:\d{1,5})?$/.test(hostPort)) bad('url must include a valid host');
      let parsed: URL;
      try { parsed = new URL(url); } catch { throw new RemoteError('url is not a valid URL', 'bad-request'); }
      if (parsed.hostname === '' || parsed.pathname.replace(/\//g, '') === '') bad('url must include a host and a repository path');
    }
  }
  return url;
}

/** A stored URL safe to show: legacy rows may still carry credentials. */
export function redactRemoteUrl(url: string): string {
  try { return requireRemoteUrl(url); } catch { /* legacy or unsafe: strip below */ }
  let out = url.replace(new RegExp(TOKEN_SHAPE_RE.source, 'g'), '[REDACTED]');
  const m = /^([A-Za-z][A-Za-z0-9+.-]*:[\\/]+)(.*)$/s.exec(out);
  if (m && !/^[A-Za-z]:/.test(out)) {
    const scheme = m[1] as string;
    let rest = (m[2] as string).replace(/[?#].*$/s, '');
    const at = rest.lastIndexOf('@');
    if (at >= 0) {
      const user = rest.slice(0, at);
      rest = /^ssh:/i.test(scheme) && /^[A-Za-z0-9_][A-Za-z0-9._-]*$/.test(user) ? rest : rest.slice(at + 1);
    }
    return scheme + rest;
  }
  if (/^[A-Za-z]:[\\/]|^[\\/]/.test(out)) return out;
  out = out.replace(/[?#].*$/s, '');
  const at = out.lastIndexOf('@');
  if (at >= 0 && !/^[A-Za-z0-9_][A-Za-z0-9._-]*$/.test(out.slice(0, at))) out = out.slice(at + 1);
  return out;
}

function configuredGithubHosts(): string[] {
  return [process.env.GH_HOST ?? '', ...(process.env.DEVWEFT_GITHUB_HOSTS ?? '').split(',')].map((h) => h.trim()).filter(Boolean);
}

/** `HOST/OWNER/REPO` for `gh --repo`, or null unless the URL names a repository on GitHub or a configured host. */
export function githubRepoOf(url: string, extraHosts: readonly string[] = configuredGithubHosts()): string | null {
  let host: string;
  let path: string;
  let port = '';
  const scp = SCP_RE.exec(url);
  if (scp) {
    host = scp[2] as string;
    path = scp[3] as string;
  } else if (transportOf(url) !== 'local') {
    try {
      const parsed = new URL(url);
      host = parsed.hostname;
      path = parsed.pathname;
      // An SSH port says nothing about the API port; an https port does.
      if (parsed.protocol === 'https:') port = parsed.port;
    } catch { return null; }
  } else return null;
  host = host.toLowerCase();
  if (!/^[a-z0-9_][a-z0-9._-]*$/.test(host)) return null;
  if (host === 'ssh.github.com' || host === 'www.github.com') host = 'github.com';
  if (host === 'github.com') {
    if (port !== '') return null;
  } else {
    const allowed = extraHosts.map((h) => h.trim().toLowerCase().replace(/:443$/, ''));
    if (transportOf(url) === 'https') {
      host = port === '' ? host : `${host}:${port}`;
      if (!allowed.includes(host)) return null;
    } else {
      const match = allowed.find((h) => h === host) ?? allowed.find((h) => h.split(':')[0] === host);
      if (match === undefined || !/^[a-z0-9._-]+(:\d{1,5})?$/.test(match)) return null;
      host = match;
    }
  }
  const parts = path.replace(/^\/+|\/+$/g, '').replace(/\.git$/, '').split('/');
  if (parts.length !== 2 || !parts.every((p) => /^[A-Za-z0-9_.][A-Za-z0-9_.-]*$/.test(p) && !/^\.+$/.test(p))) return null;
  return `${host}/${parts[0]}/${parts[1]}`;
}

function requireAuthPairing(url: string, auth: string): void {
  if (auth === 'keychain-token') throw new RemoteError(KEYCHAIN_UNSUPPORTED, 'unsupported-auth-method');
  const transport = transportOf(url);
  if (transport === 'https' && auth === 'ssh-agent') {
    throw new RemoteError('ssh-agent needs an SSH URL such as git@github.com:owner/repo.git; for https:// choose gh or credential-helper', 'auth-mismatch');
  }
  if (transport === 'ssh' && auth !== 'ssh-agent') {
    throw new RemoteError(`${auth} needs an https:// URL; for an SSH URL choose ssh-agent`, 'auth-mismatch');
  }
}

/** Per-command git config for the chosen method; the user's own config is untouched. */
function authArgs(url: string, auth: string): string[] {
  if (auth !== 'gh' || transportOf(url) !== 'https') return [];
  return ['-c', 'credential.helper=', '-c', 'credential.helper=!gh auth git-credential'];
}

const AUTH_FAILURE_RE = /authentication failed|permission denied|could not read (username|password)|terminal prompts disabled|\b40[13]\b|invalid credentials?|host key verification failed/i;
const PROBE_TIMEOUT_MS = 20_000;
// Probe plus push must finish inside the CLI's 150 s wait.
const NETWORK_TIMEOUT_MS = 100_000;
const LOCAL_TIMEOUT_MS = 30_000;
const TIMED_OUT = ' did not answer within ';
const TOO_LARGE = 'git output exceeded 64 MB';

const STOPPING = 'DevWeft is stopping';
const inFlight = new Set<(detail: string) => void>();
/** Kill every network git or gh command still running; the controller calls this when it stops. */
export function stopRemoteCommands(): void {
  for (const stop of [...inFlight]) stop(STOPPING);
}

function runAsync(file: string, args: string[], env: NodeJS.ProcessEnv, timeout: number): Promise<GitRunResult> {
  return new Promise((resolveDone) => {
    let settled = false;
    const done = (r: GitRunResult): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      inFlight.delete(stop);
      resolveDone(r);
    };
    const late = { status: 124, stdout: '', stderr: `${file}${TIMED_OUT}${timeout / 1000} seconds` };
    const windows = process.platform === 'win32';
    const spawnOptions = { encoding: 'utf8' as const, env, maxBuffer: 16 * 1024 * 1024, windowsHide: true, detached: !windows };
    const child = execFile(file, args, spawnOptions, (err, stdout, stderr) => {
      if (!err) { done({ status: 0, stdout, stderr: '' }); return; }
      const e = err as NodeJS.ErrnoException & { code?: unknown };
      const detail = e.code === 'ENOENT' ? `${file} was not found on PATH; install it and restart DevWeft` : stderr || e.message;
      done({ status: typeof e.code === 'number' ? e.code : 1, stdout: stdout ?? '', stderr: detail });
    });
    // execFile's own timeout waits for pipes that ssh or a credential helper may hold open.
    const stop = (stderr: string): void => {
      // Take helpers such as git-remote-https down too, so a timed-out push cannot finish later.
      try {
        if (child.pid !== undefined && windows) execFileSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore', timeout: 5000, windowsHide: true });
        else if (child.pid !== undefined) process.kill(-child.pid, 'SIGKILL');
      } catch { /* already gone */ }
      child.kill('SIGKILL');
      child.stdout?.destroy();
      child.stderr?.destroy();
      done({ status: 124, stdout: '', stderr });
    };
    const timer = setTimeout(() => stop(late.stderr), timeout);
    if (inFlight.size === 0 && !process.listeners('exit').includes(stopRemoteCommands)) process.once('exit', stopRemoteCommands);
    inFlight.add(stop);
    child.stdin?.end();
  });
}

function defaultGitRunner(gitPath: string, env?: NodeJS.ProcessEnv): GitRunner {
  return (args, options) => {
    try {
      const stdout = execFileSync(gitPath, args, {
        cwd: options?.cwd,
        encoding: 'utf8',
        ...(env ? { env } : {}),
        stdio: ['ignore', 'pipe', 'pipe'],
        maxBuffer: 64 * 1024 * 1024,
        timeout: LOCAL_TIMEOUT_MS,
        killSignal: 'SIGKILL',
      });
      return { status: 0, stdout, stderr: '' };
    } catch (err) {
      const e = err as { status?: number | null; code?: unknown; stdout?: unknown; stderr?: unknown; message?: string };
      if (e.code === 'ENOBUFS' || e.code === 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER') return { status: 1, stdout: '', stderr: TOO_LARGE };
      return {
        status: typeof e.status === 'number' ? e.status : 1,
        stdout: typeof e.stdout === 'string' ? e.stdout : '',
        stderr: typeof e.stderr === 'string' ? e.stderr : (e.message ?? String(err)),
      };
    }
  };
}

function defaultGhRunner(ghPath: string): GhRunner {
  return (args) => runAsync(ghPath, args, { ...process.env, GH_PROMPT_DISABLED: '1', GH_NO_UPDATE_NOTIFIER: '1' }, 60_000);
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
  const safeGit = options.gitRunner ?? defaultGitRunner(options.gitPath ?? 'git', hardenedGitEnv());
  const netGit = (args: string[], timeout = NETWORK_TIMEOUT_MS): GitRunResult | Promise<GitRunResult> =>
    options.gitRunner ? options.gitRunner(args) : runAsync(options.gitPath ?? 'git', args, { ...process.env, GIT_TERMINAL_PROMPT: '0' }, options.networkTimeoutMs ?? timeout);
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

  async function connectVerified(input: ConnectInput): Promise<StoredRemote> {
    const projectId = requireProjectId(input.projectId);
    const url = requireRemoteUrl(input.url);
    validateScopes(input.scopes);
    const auth = validateAuthMethod(input.authMethod);
    const repo = options.projectRepository ? options.projectRepository(projectId) : null;
    if (options.projectRepository && repo === null) {
      throw new RemoteError(`project "${projectId}" is not registered; add it with devweft project add first`, 'unknown-project');
    }
    requireAuthPairing(url, auth);
    const probe = await netGit([...(repo === null ? [] : ['-C', repo]), ...authArgs(url, auth), 'ls-remote', '--', url, 'HEAD'], PROBE_TIMEOUT_MS);
    if (probe.status !== 0) {
      const raw = (probe.stderr || probe.stdout).trim();
      const hint = AUTH_FAILURE_RE.test(raw) ? ' Check that you are signed in and can access this repository.' : '';
      throw new RemoteError(`could not reach the remote: ${(redact(raw) || 'git ls-remote failed').replace(/\.$/, '')}.${hint}`, 'remote-unreachable');
    }
    return connect(input);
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
    const failed = (kind: PushFailureKind, raw: string): PushOutcome => {
      const detail = redact(raw.trim()) || 'git failed without a message';
      appendRemoteEvent('remote.push-failed', projectId, { ref: branch, kind, detail });
      return { ok: false, kind, detail, attempts: 1 };
    };
    try {
      requireRemoteUrl(row.url);
      if (row.auth === 'keychain-token') throw new RemoteError(KEYCHAIN_UNSUPPORTED);
    } catch (err) {
      return failed('auth', `${(err as Error).message}. Disconnect and connect the remote again.`);
    }
    const repo = input.repositoryPath;
    const local = gitRunner(['-C', repo, 'rev-parse', '--verify', '--quiet', `refs/heads/${branch}`]);
    let localCommit = local.status === 0 ? local.stdout.trim() : '';
    let refspec = `${branch}:${branch}`;
    const git = (...args: string[]): GitRunResult => safeGit(hardenedGitArgs(['-C', repo, ...args]));
    const sha = (...args: string[]): string => {
      const r = git(...args);
      const out = r.status === 0 ? r.stdout.trim() : '';
      return /^[0-9a-f]{40,64}$/.test(out) ? out : '';
    };
    const isAncestor = (a: string, b: string): boolean => git('merge-base', '--is-ancestor', a, b).status === 0;
    /** The commit the task started from; '' when none can be derived. */
    const baseOf = (tip: string, recorded: string | null): string => {
      const ref = recorded?.trim() ?? '';
      if (/^[0-9a-f]{7,64}$/i.test(ref)) return sha('rev-parse', '--verify', '--quiet', `${ref}^{commit}`);
      // A named ref may have moved on since the task started, so use the fork point.
      if (ref !== '' && branchName(ref) !== branch) {
        const named = sha('rev-parse', '--verify', '--quiet', '--end-of-options', `${ref}^{commit}`);
        if (named !== '') return sha('merge-base', named, tip);
      }
      let best = '';
      for (const start of [`refs/heads/${INTEGRATION_BRANCH}`, 'HEAD']) {
        const fork = sha('merge-base', start, tip);
        if (fork !== '' && (best === '' || isAncestor(best, fork))) best = fork;
      }
      return best;
    };

    if (isTaskBranch(branch) && (input.task || options.scanDiff)) {
      const checkoutPath = input.task?.checkoutPath ?? '';
      const baseRef = input.task?.baseRef ?? null;
      if (checkoutPath !== '' && existsSync(checkoutPath)) {
        try { validateCheckoutGitDir(checkoutPath, repo); } catch (err) { return failed('local', (err as Error).message); }
        const fetched = git('fetch', '--no-tags', '--no-recurse-submodules', '--', checkoutPath, `refs/heads/${branch}`);
        if (fetched.status !== 0) return failed('local', `could not read ${branch} from the task checkout: ${fetched.stderr}`);
        const tip = sha('rev-parse', '--verify', 'FETCH_HEAD^{commit}');
        if (tip === '') return failed('local', `could not read ${branch} from the task checkout`);
        const repoAhead = localCommit !== '' && localCommit !== tip && isAncestor(tip, localCommit);
        if (!repoAhead) localCommit = tip;
        const base = baseOf(tip, baseRef);
        if (base === '') return failed('local', `could not find the commit ${branch} started from, so nothing was pushed`);
        if (!isAncestor(base, tip)) return failed('local', `${branch} no longer descends from the commit the task started from, so nothing was pushed`);
        const blocked = scan(base);
        if (blocked) return blocked;
      } else if (localCommit !== '') {
        const base = baseOf(localCommit, baseRef);
        if (input.task && (base === '' || isAncestor(localCommit, base))) {
          return failed('local', `the checkout for ${branch} no longer exists, so its commits cannot be pushed; push ${INTEGRATION_BRANCH} if the task was integrated`);
        }
        if (input.task && !isAncestor(base, localCommit)) return failed('local', `${branch} no longer descends from the commit the task started from, so nothing was pushed`);
        const blocked = scan(base);
        if (blocked) return blocked;
      } else if (input.task) {
        return failed('local', `the checkout for ${branch} no longer exists, so its commits cannot be pushed; push ${INTEGRATION_BRANCH} if the task was integrated`);
      }
      // Publish exactly the commit that was checked.
      if (localCommit !== '') refspec = `${localCommit}:refs/heads/${branch}`;
    }
    function scan(base: string): PushOutcome | null {
      if (!options.scanDiff) return null;
      const unscanned = (): PushOutcome => failed('secret', 'could not scan the task commits for secrets, so nothing was pushed');
      if (base === '') return unscanned();
      // Every commit is published, so scan each one: merge results, binary-looking files and lines removed later.
      const log = git('log', '-p', '--root', '--text', '--diff-merges=first-parent', '--no-color', '--no-ext-diff', '--no-textconv', '--format=', `${base}..${localCommit}`, '--');
      if (log.status !== 0 && log.stderr === TOO_LARGE) return failed('secret', 'the task commits hold more than 64 MB of changes, too much to scan for secrets, so nothing was pushed');
      if (log.status !== 0) return unscanned();
      const hit = options.scanDiff(log.stdout)[0];
      return hit ? failed('secret', `possible secret (${hit.kind}) in ${hit.file} line ${hit.line}; nothing was pushed`) : null;
    }
    if (localCommit === '') return failed('local', `branch ${branch} does not exist in ${repo}`);

    const net = ['-C', repo, ...authArgs(row.url, row.auth)];
    // Fast-forward check: a remote ref that does not exist is a new branch;
    // an existing remote commit must be an ancestor of the local commit.
    const remote = await netGit([...net, 'ls-remote', '--', row.url, `refs/heads/${branch}`], PROBE_TIMEOUT_MS);
    if (remote.status === 124 && (remote.stderr.includes(TIMED_OUT) || remote.stderr === STOPPING)) return failed('network', remote.stderr);
    const again = checkPush({ projectId, ref: branch });
    if (!again.allowed) return refused(projectId, branch, again.reason);
    const now = store.getRemote(projectId);
    if (now?.url !== row.url || now.auth !== row.auth) return failed('local', 'the remote changed while the push was starting, so nothing was pushed; try again');
    const remoteCommit = remote.status === 0 ? remote.stdout.trim().split(/\s+/)[0] ?? '' : '';
    if (remote.status === 0 && remoteCommit !== '' && remoteCommit !== localCommit) {
      const ancestor = gitRunner(['-C', repo, 'merge-base', '--is-ancestor', remoteCommit, localCommit]);
      if (ancestor.status !== 0) return refused(projectId, branch, 'force');
    }

    // Exactly one push attempt, never forced, never a widening refspec.
    const pushed = await netGit([...net, 'push', '--no-follow-tags', '--', row.url, refspec]);
    if (pushed.status !== 0) {
      const raw = (pushed.stderr || pushed.stdout).trim();
      return failed(AUTH_FAILURE_RE.test(raw) ? 'auth' : 'network', raw);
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
    const refuse = (reason: 'gh-failed' | 'unsupported-remote' | 'bad-request', raw: string): GithubOutcome => {
      const detail = redact(raw.trim()) || 'gh failed without a message';
      appendRemoteEvent('remote.github-refused', projectId, { op: input.op, reason, detail });
      return { ok: false, reason, detail };
    };
    try {
      requireRemoteUrl(row.url);
      if (row.auth === 'keychain-token') throw new RemoteError(KEYCHAIN_UNSUPPORTED);
    } catch (err) {
      return refuse('unsupported-remote', `${(err as Error).message}. Disconnect and connect the remote again.`);
    }
    const target = githubRepoOf(row.url, options.githubHosts);
    if (target === null) return refuse('unsupported-remote', 'pull requests and issues need a GitHub URL such as https://github.com/owner/repo.git; add a GitHub Enterprise host to DEVWEFT_GITHUB_HOSTS');
    const run = async (args: string[]): Promise<string | GithubOutcome> => {
      const r = await ghRunner([...args, '--repo', target]);
      return r.status === 0 ? r.stdout : refuse('gh-failed', r.stderr || r.stdout);
    };
    switch (input.op) {
      case 'open-pr': {
        const head = branchName(input.branch);
        if (!isTaskBranch(head)) return refuse('bad-request', 'choose a task branch named task/<id>-<slug>');
        const title = input.title?.trim().replace(/\s+/g, ' ').slice(0, 200) || head;
        const body = input.body?.trim() || `Changes from \`${head}\`, opened by DevWeft.`;
        const out = await run(['pr', 'create', '--head', head, '--base', INTEGRATION_BRANCH, `--title=${title}`, `--body=${body}`]);
        if (typeof out !== 'string') return out;
        return { ok: true, op: 'open-pr', url: redact(out.trim().split(/\s+/).pop() ?? '') };
      }
      case 'read-issues': {
        const out = await run(['issue', 'list', '--limit', '100', '--json', 'number,title,state,url']);
        if (typeof out !== 'string') return out;
        let issues: unknown[] = [];
        try {
          const parsed = JSON.parse(out) as unknown;
          if (Array.isArray(parsed)) issues = parsed;
        } catch { /* a non-JSON reply is an empty list, never a crash */ }
        return { ok: true, op: 'read-issues', issues };
      }
      case 'comment-issues': {
        if (!Number.isInteger(input.issue) || input.issue < 1) return refuse('bad-request', 'issue must be a positive whole number');
        if (input.body.trim() === '') return refuse('bad-request', 'comment text is required');
        const out = await run(['issue', 'comment', String(input.issue), `--body=${input.body}`]);
        if (typeof out !== 'string') return out;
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

  return { connect, connectVerified, setScopes, status, list, disconnect, checkPush, push, githubOp, requestSettingsChange };
}
