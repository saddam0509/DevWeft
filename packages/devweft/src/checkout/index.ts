// CheckoutProvider port (ADR-022, ADR-028; PRD DW-009, DW-014). Creates one
// `git clone --shared` checkout per task on branch `task/<id>-<slug>` so a
// sandboxed worker can write only inside its clone while the main object store
// is mounted read-only through the clone's alternates. Cleanup removes the
// clone directory only: `git gc --prune` never runs on the main repository
// while clones borrow its objects.
import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { dirname, isAbsolute, join, resolve, sep } from 'node:path';

/** Result of one git CLI invocation (argv array, no shell). */
export interface GitRunResult {
  status: number;
  stdout: string;
  stderr: string;
}

export interface GitRunOptions {
  cwd?: string | undefined;
}

/** Injectable git runner; the default spawns `git` with an argument array and no shell. */
export type GitRunner = (args: string[], options?: GitRunOptions) => GitRunResult;

export interface CreateCheckoutInput {
  /** Absolute (or resolvable) path of the project repository; may be bare. */
  repositoryPath: string;
  /** Caller-given root, e.g. `<data>/checkouts`; the clone lands at `<root>/<projectId>/<taskId>`. */
  checkoutsRoot: string;
  projectId: string;
  taskId: string;
  slug: string;
  /** Branch start point for a new task branch. Default: the repository's current HEAD. */
  baseRef?: string;
}

export interface Checkout {
  /** The clone working tree (writable inside the sandbox). */
  path: string;
  /** `task/<id>-<slug>`. */
  branch: string;
  /**
   * Resolved start-point commit SHA the task branch was created from
   * (R-M04, #115): the explicit `baseRef` resolved to a commit, or the
   * repository HEAD when none was given. Callers persist it so the
   * completion leak scan can diff `<baseSha>...HEAD` even though the task
   * row's `baseRef` is usually null. On resume this is the existing
   * branch tip — the caller must not overwrite a recorded value with it.
   */
  baseSha?: string | undefined;
  /** Absolute path of the main repository the clone borrows objects from. */
  repositoryPath: string;
  /** Main object store path (read-only mount): `<repo>/.git/objects`, or `<repo>/objects` when bare. */
  objectsPath: string;
  /** Mounts for the sandbox spec: the clone, writable. */
  writablePaths: string[];
  /** Mounts for the sandbox spec: the main object store, read-only. */
  readOnlyPaths: string[];
}

export interface CheckoutProvider {
  create(input: CreateCheckoutInput): Promise<Checkout>;
  remove(checkout: Checkout): Promise<void>;
}

export interface CheckoutFactoryOptions {
  /** Absolute path to the git binary. Default: `git` resolved through PATH by the child process. */
  gitPath?: string;
  /** Injectable git runner for tests. Default: `execFileSync` with an argument array, no shell. */
  gitRunner?: GitRunner;
}

const SEGMENT_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const SLUG_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

function validateSegment(name: 'projectId' | 'taskId', value: string): void {
  if (
    !SEGMENT_RE.test(value) ||
    value.includes('..') ||
    value.includes('/') ||
    value.includes('\\') ||
    value.endsWith('.')
  ) {
    throw new Error(
      `${name} must be a single path segment matching ${SEGMENT_RE.source} without "..": ${JSON.stringify(value)}`,
    );
  }
}

function validateSlug(slug: string): void {
  if (
    !SLUG_RE.test(slug) ||
    slug.includes('..') ||
    slug.includes('/') ||
    slug.includes('\\') ||
    slug.endsWith('.') ||
    slug.endsWith('/')
  ) {
    throw new Error(
      `slug must match ${SLUG_RE.source} without ".." or a trailing "." or "/": ${JSON.stringify(slug)}`,
    );
  }
}

/**
 * Platform null device (ADR-023): `/dev/null` on Linux/macOS, `NUL` on
 * Windows. Used as a `core.hooksPath` / `GIT_CONFIG_GLOBAL` value that
 * names no program and no file content.
 */
export const NULL_DEVICE = process.platform === 'win32' ? 'NUL' : '/dev/null';

/**
 * Hardened argv prefix for host git on an **agent-writable** checkout
 * (R-M03, #114): config in the checkout cannot make the host execute an
 * fsmonitor program, a hook, an ssh command or a pager. `-c` values
 * outrank the checkout's local config. `diff: true` additionally inserts
 * `--no-ext-diff --no-textconv` immediately after the subcommand (they
 * are diff options, not top-level git options): probe evidence (git
 * 2.53) shows `-c diff.external=` (empty) makes git exec the empty
 * string and fail the diff, while the flags produce the normal
 * internal diff. Callers pass a plain argv whose subcommand is the
 * first non-option token (after any `-C <path>` pair).
 */
export function hardenedGitArgs(args: readonly string[], options: { diff?: boolean | undefined } = {}): string[] {
  const prefix = [
    '-c', 'core.fsmonitor=false',
    '-c', `core.hooksPath=${NULL_DEVICE}`,
    '-c', 'core.sshCommand=false',
    '-c', 'core.pager=cat',
  ];
  if (options.diff !== true) return [...prefix, ...args];
  let subcommandAt = -1;
  for (let i = 0; i < args.length; i += 1) {
    const token = args[i] as string;
    if (token === '-C') { i += 1; continue; }
    if (token.startsWith('-')) continue;
    subcommandAt = i;
    break;
  }
  if (subcommandAt === -1) return [...prefix, ...args];
  return [...prefix, ...args.slice(0, subcommandAt + 1), '--no-ext-diff', '--no-textconv', ...args.slice(subcommandAt + 1)];
}

/**
 * Hardened child environment for host git on an agent-writable checkout
 * (R-M03): system/global config ignored, no terminal prompts, no
 * optional locks. Pair with {@link hardenedGitArgs} in the default
 * runner; arbitrary injected runners keep their own env seam.
 */
export function hardenedGitEnv(baseEnv: Readonly<Record<string, string | undefined>> = process.env): Record<string, string | undefined> {
  return {
    ...baseEnv,
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_CONFIG_GLOBAL: NULL_DEVICE,
    GIT_TERMINAL_PROMPT: '0',
    GIT_OPTIONAL_LOCKS: '0',
  };
}

/**
 * Expected `git worktree` gitdir area for a repository: `.git/worktrees/`
 * for a working repository, `worktrees/` for a bare one. A `gitdir:`
 * pointer in a task checkout is accepted only when it resolves inside
 * this area (plus the task's own `<area>/<taskId>` binding checked by
 * the caller shape below).
 */
export function worktreesAreaFor(repositoryPath: string): string {
  const repo = resolve(repositoryPath);
  const isBare =
    existsSync(join(repo, 'HEAD')) && existsSync(join(repo, 'objects')) && !existsSync(join(repo, '.git'));
  return isBare ? join(repo, 'worktrees') : join(repo, '.git', 'worktrees');
}

/**
 * Validate a task checkout's `.git` entry before any host git runs on
 * it (R-M03). Uses `lstat` and never follows symlinks:
 * - a real directory is accepted only when it looks like the shared
 *   clone DevWeft created: a `HEAD` file, an `objects/info/alternates`
 *   file whose target is the repository's object store;
 * - a regular `gitdir:` pointer file is accepted only when its target
 *   resolves strictly inside the repository's `worktrees/` area;
 * - a symlink, any other shape, or a pointer escaping that area fails
 *   closed with a clear error.
 */
export function validateCheckoutGitDir(checkoutPath: string, repositoryPath: string): void {
  const checkout = resolve(checkoutPath);
  const repo = resolve(repositoryPath);
  const gitEntry = join(checkout, '.git');
  let stat;
  try {
    stat = lstatSync(gitEntry);
  } catch {
    throw new Error(`checkout at ${checkout} has no readable .git entry; refusing host git`);
  }
  if (stat.isSymbolicLink()) {
    throw new Error(`checkout .git at ${gitEntry} is a symlink; refusing host git (R-M03)`);
  }
  if (stat.isDirectory()) {
    const head = join(gitEntry, 'HEAD');
    const alternates = join(gitEntry, 'objects', 'info', 'alternates');
    if (!existsSync(head) || !existsSync(alternates)) {
      throw new Error(`checkout .git directory at ${gitEntry} does not look like a DevWeft shared clone; refusing host git`);
    }
    const target = readFileSync(alternates, 'utf8').trim();
    const resolved = resolve(isAbsolute(target) ? target : join(gitEntry, 'objects', 'info'), target);
    const expected = objectsPathFor(repo);
    if (resolved !== expected) {
      throw new Error(`checkout alternates point at ${resolved}, expected the main object store ${expected}; refusing host git`);
    }
    return;
  }
  if (stat.isFile()) {
    const text = readFileSync(gitEntry, 'utf8');
    const match = /^gitdir:\s*(.+?)\s*$/m.exec(text);
    if (!match) {
      throw new Error(`checkout .git file at ${gitEntry} is not a gitdir pointer; refusing host git`);
    }
    const target = (match[1] as string).trim();
    const resolved = isAbsolute(target) ? resolve(target) : resolve(checkout, target);
    const area = worktreesAreaFor(repo);
    if (!resolved.startsWith(area + sep)) {
      throw new Error(`checkout gitdir pointer resolves to ${resolved}, outside the expected worktrees area ${area}; refusing host git`);
    }
    let targetStat;
    try {
      targetStat = lstatSync(resolved);
    } catch {
      throw new Error(`checkout gitdir target ${resolved} does not exist; refusing host git`);
    }
    if (!targetStat.isDirectory() || targetStat.isSymbolicLink()) {
      throw new Error(`checkout gitdir target ${resolved} is not a real directory; refusing host git`);
    }
    return;
  }
  throw new Error(`checkout .git entry at ${gitEntry} is neither a directory nor a gitdir pointer; refusing host git`);
}

/**
 * Main object store for a repository: `<repo>/.git/objects` for a working
 * repository, `<repo>/objects` for a bare one (detected by a `HEAD` file and
 * an `objects` directory with no `.git` entry).
 */
export function objectsPathFor(repositoryPath: string): string {
  const repo = resolve(repositoryPath);
  const isBare =
    existsSync(join(repo, 'HEAD')) && existsSync(join(repo, 'objects')) && !existsSync(join(repo, '.git'));
  return isBare ? join(repo, 'objects') : join(repo, '.git', 'objects');
}

function defaultGitRunner(gitPath: string): GitRunner {
  return (args, options) => {
    try {
      const stdout = execFileSync(gitPath, args, {
        cwd: options?.cwd,
        encoding: 'utf8',
        env: hardenedGitEnv(),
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

export function createCheckoutProvider(options: CheckoutFactoryOptions = {}): CheckoutProvider {
  const gitRunner = options.gitRunner ?? defaultGitRunner(options.gitPath ?? 'git');

  function git(args: string[], opts?: GitRunOptions): GitRunResult {
    return gitRunner(args, opts);
  }

  function gitOk(args: string[], opts?: GitRunOptions): string {
    const r = git(args, opts);
    if (r.status !== 0) {
      const tail = (r.stderr || r.stdout).trim().split('\n').slice(-3).join(' | ');
      throw new Error(`git ${args.join(' ')} failed (exit ${r.status})${tail ? `: ${tail}` : ''}`);
    }
    return r.stdout;
  }

  function refExists(repositoryPath: string, ref: string): boolean {
    return git(['-C', repositoryPath, 'rev-parse', '--verify', '--quiet', ref]).status === 0;
  }

  function describe(input: CreateCheckoutInput, branch: string, path: string, baseSha?: string | undefined): Checkout {
    const repositoryPath = resolve(input.repositoryPath);
    const objectsPath = objectsPathFor(repositoryPath);
    return {
      path,
      branch,
      ...(baseSha !== undefined ? { baseSha } : {}),
      repositoryPath,
      objectsPath,
      writablePaths: [path],
      readOnlyPaths: [objectsPath],
    };
  }

  /**
   * Resolve a ref to a commit SHA in the (trusted) repository. Throws when
   * the ref does not resolve — callers treat that as unavailable, never as
   * an empty/guessed base (R-M04).
   */
  function resolveCommitSha(repositoryPath: string, ref: string): string {
    const sha = gitOk(['-C', repositoryPath, 'rev-parse', '--verify', `${ref}^{commit}`]).trim();
    if (sha === '') throw new Error(`base ref ${ref} did not resolve to a commit in ${repositoryPath}`);
    return sha;
  }

  async function create(input: CreateCheckoutInput): Promise<Checkout> {
    // Validate before any git invocation or directory creation (delta scenario).
    validateSegment('projectId', input.projectId);
    validateSegment('taskId', input.taskId);
    validateSlug(input.slug);
    const branch = `task/${input.taskId}-${input.slug}`;
    const repositoryPath = resolve(input.repositoryPath);
    const root = resolve(input.checkoutsRoot);
    const path = join(root, input.projectId, input.taskId);
    // Defense in depth: the resolved clone path must stay inside the root.
    if (!path.startsWith(root + sep)) {
      throw new Error(`checkout path escapes the checkouts root: ${path}`);
    }

    if (existsSync(join(path, '.git'))) {
      // Resume: an existing clone on the task branch is returned unchanged,
      // keeping committed worker work (design decision 4 in m1-09-checkout).
      // R-M03: the checkout is agent-writable — validate its .git entry
      // before any host git, then run hardened (fsmonitor/hooks/ssh/pager
      // neutralized, host git config ignored).
      validateCheckoutGitDir(path, repositoryPath);
      const current = git(hardenedGitArgs(['-C', path, 'rev-parse', '--abbrev-ref', 'HEAD'])).stdout.trim();
      if (current !== branch) {
        throw new Error(`existing checkout at ${path} is on branch ${current || '(detached)'}, expected ${branch}`);
      }
      return describe(input, branch, path);
    }
    if (existsSync(path)) {
      throw new Error(`checkout path exists but is not a git clone: ${path}; remove it before recreating`);
    }

    const objectsPath = objectsPathFor(repositoryPath);
    if (!existsSync(objectsPath)) {
      throw new Error(`main object store not found at ${objectsPath} (repositoryPath: ${repositoryPath})`);
    }

    // The one deliberate write to the main repository: create the task's own
    // branch in its namespace (ADR-028). `main` and protected branches are
    // never written. An existing task branch is reused as-is.
    const branchRef = `refs/heads/${branch}`;
    // R-M04 (#115): resolve the start point to a commit SHA before creating
    // the branch, and return it so the caller can record it on the task row.
    // A branch that already exists (recreated checkout) yields its current
    // tip: recording semantics for resume are the caller's (never overwrite
    // an already-recorded base).
    let baseSha: string;
    if (!refExists(repositoryPath, branchRef)) {
      // task-base-integration: the drafted spec and earlier integrated work live on ai/integration.
      const startPoint = input.baseRef
        ?? (refExists(repositoryPath, 'refs/heads/ai/integration') ? 'refs/heads/ai/integration' : gitOk(['-C', repositoryPath, 'rev-parse', 'HEAD']).trim());
      baseSha = resolveCommitSha(repositoryPath, startPoint);
      gitOk(['-C', repositoryPath, 'update-ref', branchRef, baseSha]);
    } else {
      baseSha = resolveCommitSha(repositoryPath, branchRef);
    }

    mkdirSync(dirname(path), { recursive: true });
    try {
      // Hardened env inside the default runner; argv stays plain here
      // because the destination does not exist yet and the source is the
      // trusted repository.
      gitOk(['clone', '--shared', '--branch', branch, '--', repositoryPath, path]);
    } catch (err) {
      // Leave no half-created clone counted as success.
      rmSync(path, { recursive: true, force: true });
      throw err;
    }

    const alternatesPath = join(path, '.git', 'objects', 'info', 'alternates');
    if (!existsSync(alternatesPath)) {
      rmSync(path, { recursive: true, force: true });
      throw new Error(`shared clone at ${path} has no alternates file; expected it to borrow ${objectsPath}`);
    }
    const alternatesTarget = readFileSync(alternatesPath, 'utf8').trim();
    const resolved = resolve(isAbsolute(alternatesTarget) ? alternatesTarget : join(path, '.git', 'objects', 'info'), alternatesTarget);
    if (resolved !== objectsPath) {
      rmSync(path, { recursive: true, force: true });
      throw new Error(`shared clone alternates point at ${resolved}, expected the main object store ${objectsPath}`);
    }

    return describe(input, branch, path, baseSha);
  }

  async function remove(checkout: Checkout): Promise<void> {
    // Directory removal only. The alternates file lives inside the clone, so
    // it dies with it; the main repository is never written and `git gc
    // --prune` never runs on it (ADR-022). Idempotent by construction.
    rmSync(checkout.path, { recursive: true, force: true });
  }

  return { create, remove };
}
export { taskBranchDiff, pinnedTaskDiff } from './diff.ts';
export { findRevert, revertIntegration, type RevertResult } from './revert.ts';
export { fetchTaskTip, cleanCheckoutHead, integrateTaskBranch, integrationBranchName, mergeDependencyBranches, redoTaskBranchOnLatest } from './merge.ts';
export type { DependencyBranch, IntegrateBranchInput, IntegrateBranchResult, RedoBranchResult } from './merge.ts';
export { CHECKOUT_RETENTION_MS, pruneCheckouts } from './prune.ts';
export type { PruneCheckoutsInput, PrunedCheckout } from './prune.ts';

// Integration-branch merge (used by `devweft serve`).
export { integrationTip, MergeIntegrationError, mergeIntegrationIntoTarget, type MergeIntegrationResult } from './merge-integration.ts';
