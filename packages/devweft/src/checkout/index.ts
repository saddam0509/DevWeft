// CheckoutProvider port (ADR-022, ADR-028; PRD DW-009, DW-014). Creates one
// `git clone --shared` checkout per task on branch `task/<id>-<slug>` so a
// sandboxed worker can write only inside its clone while the main object store
// is mounted read-only through the clone's alternates. Cleanup removes the
// clone directory only: `git gc --prune` never runs on the main repository
// while clones borrow its objects.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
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

  function describe(input: CreateCheckoutInput, branch: string, path: string): Checkout {
    const repositoryPath = resolve(input.repositoryPath);
    const objectsPath = objectsPathFor(repositoryPath);
    return {
      path,
      branch,
      repositoryPath,
      objectsPath,
      writablePaths: [path],
      readOnlyPaths: [objectsPath],
    };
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
      const current = git(['-C', path, 'rev-parse', '--abbrev-ref', 'HEAD']).stdout.trim();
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
    if (!refExists(repositoryPath, branchRef)) {
      const startPoint = input.baseRef ?? gitOk(['-C', repositoryPath, 'rev-parse', 'HEAD']).trim();
      gitOk(['-C', repositoryPath, 'update-ref', branchRef, startPoint]);
    }

    mkdirSync(dirname(path), { recursive: true });
    try {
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
    const resolved = isAbsolute(alternatesTarget)
      ? alternatesTarget
      : resolve(join(path, '.git', 'objects', 'info'), alternatesTarget);
    if (resolved !== objectsPath) {
      rmSync(path, { recursive: true, force: true });
      throw new Error(`shared clone alternates point at ${resolved}, expected the main object store ${objectsPath}`);
    }

    return describe(input, branch, path);
  }

  async function remove(checkout: Checkout): Promise<void> {
    // Directory removal only. The alternates file lives inside the clone, so
    // it dies with it; the main repository is never written and `git gc
    // --prune` never runs on it (ADR-022). Idempotent by construction.
    rmSync(checkout.path, { recursive: true, force: true });
  }

  return { create, remove };
}
