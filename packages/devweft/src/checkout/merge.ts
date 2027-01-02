// Plumbing merge of a task branch into ai/integration (R-N15,
// integrate-merges-ai-integration). `merge-tree --write-tree` computes
// the merge without any checkout, `commit-tree` makes the --no-ff merge
// commit and `update-ref` moves refs/heads/ai/integration atomically
// (old value pinned), so the user's checked-out branch and working
// tree are never touched. Only ai/integration is ever written; the
// target/protected branch is a read-only input (ADR-028).
//
// Review R-N15 B1/B2 (see design.md): the task tip is resolved from
// the per-task checkout via a FETCH_HEAD-only fetch — never the
// source repository's own task ref, which stays at the branch base
// while the work commit lives in the checkout (F3). And a checked-out
// ai/integration (any worktree, clean or dirty) refuses outright:
// moving the ref would silently revert or dirty the user's view.
import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync } from 'node:fs';
import { resolve } from 'node:path';
import { hardenedGitArgs, hardenedGitEnv, type GitRunner } from './index.ts';

export type IntegrateBranchResult =
  | { status: 'merged'; mergeSha: string; created: boolean; taskSha?: string; baseSha?: string }
  | { status: 'conflict'; paths: string[] }
  | { status: 'refusing'; message: string; code?: 'tip-moved' };

export interface IntegrateBranchInput {
  /** Project source repository (may be bare). */
  repositoryPath: string;
  /** Task branch to merge, e.g. `task/<id>-<slug>`. */
  taskBranch: string;
  /**
   * Per-task checkout holding the work commit (R-N15 B1): the task tip
   * is fetched from here (`FETCH_HEAD` only) because the source
   * repository's own task ref stays at the branch base. Missing or
   * invalid refuses — there is no safe fallback to the source ref.
   */
  checkoutPath: string;
  /** Project target branch; `ai/integration` is created from it when missing. */
  targetBranch: string;
  /** Refuse unless the fetched tip is this commit. */
  expectedTaskSha?: string | undefined;
}

const INTEGRATION_BRANCH = 'ai/integration';
const BRANCH_RE = /^[A-Za-z0-9][A-Za-z0-9._/-]*$/;
const COMMITTER_NAME = 'DevWeft';
const COMMITTER_EMAIL = 'devweft@localhost';

export function integrationBranchName(): string {
  return INTEGRATION_BRANCH;
}

/**
 * Validate the checkout path itself before it is handed to
 * `fetch <path> ...` (R-N15 B1, R-M03): a real directory (never a
 * symlink), free of `..` segments and option-like prefixes — the
 * hardened argv keeps an option smuggled in the path inert, this keeps
 * the intent explicit.
 */
function checkoutPathProblem(checkoutPath: string): string | null {
  if (checkoutPath === '') return 'checkout path is empty';
  if (checkoutPath.startsWith('-')) return `checkout path looks like an option: ${JSON.stringify(checkoutPath)}`;
  if (checkoutPath.split(/[\\/]/).includes('..')) return `checkout path contains a ".." segment: ${JSON.stringify(checkoutPath)}`;
  const resolved = resolve(checkoutPath);
  let stat;
  try {
    stat = lstatSync(resolved);
  } catch {
    return 'no worker checkout exists for this task (it never ran here, or its clone was removed), so there is no work to integrate';
  }
  if (stat.isSymbolicLink()) return `task checkout path is a symlink: ${resolved}`;
  if (!stat.isDirectory()) return `task checkout path is not a directory: ${resolved}`;
  if (!existsSync(resolve(resolved, '.git'))) return `task checkout at ${resolved} has no .git entry`;
  return null;
}

function validBranch(name: string): boolean {
  return (
    BRANCH_RE.test(name) &&
    !name.includes('..') &&
    !name.endsWith('/') &&
    !name.endsWith('.lock') &&
    !name.startsWith('-')
  );
}

export function defaultRunner(gitPath: string): GitRunner {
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

/**
 * Merge `taskBranch` into `ai/integration` with plumbing only. Creates
 * `ai/integration` from `targetBranch` when missing. Never writes the
 * target branch, never checks anything out. The task tip is fetched
 * from the per-task checkout (FETCH_HEAD only): the source repo's own
 * task ref is stale by design (R-N15 B1/F3) and is never trusted —
 * `merged` is reported only when `ai/integration` contains that tip.
 * Refuses when `ai/integration` is checked out in any worktree
 * (R-N15 B2), dirty or clean.
 */
export function integrateTaskBranch(
  input: IntegrateBranchInput,
  options: { gitPath?: string; gitRunner?: GitRunner; now?: (() => number) | undefined } = {},
): IntegrateBranchResult {
  const repo = input.repositoryPath;
  if (!validBranch(input.taskBranch)) {
    return { status: 'refusing', message: `invalid task branch name: ${JSON.stringify(input.taskBranch)}` };
  }
  if (!validBranch(input.targetBranch)) {
    return { status: 'refusing', message: `invalid target branch name: ${JSON.stringify(input.targetBranch)}` };
  }
  if (input.targetBranch === INTEGRATION_BRANCH) {
    return { status: 'refusing', message: 'target branch must not be ai/integration itself' };
  }
  const run: GitRunner = options.gitRunner ?? defaultRunner(options.gitPath ?? 'git');
  const git = (args: string[]): { status: number; stdout: string; stderr: string } =>
    run(hardenedGitArgs(['-C', repo, ...args]));
  const shaOf = (ref: string): string | null => {
    const r = git(['rev-parse', '--verify', '--quiet', `${ref}^{commit}`]);
    return r.status === 0 && r.stdout.trim() !== '' ? r.stdout.trim() : null;
  };
  const tail = (r: { stdout: string; stderr: string }): string =>
    (r.stderr || r.stdout).trim().split('\n').slice(-2).join(' | ').slice(0, 200);

  // Checkout guard (R-N15 B1): the work commit lives in the per-task
  // checkout; the source repo's task ref still points at the base, so
  // it is never trusted as the merge tip. A missing/invalid checkout
  // refuses — falling back to the stale source ref would silently
  // "merge" the base (or nothing at all).
  const checkoutProblem = checkoutPathProblem(input.checkoutPath);
  if (checkoutProblem !== null) {
    return { status: 'refusing', message: checkoutProblem };
  }
  // Fetch the task tip from the checkout into FETCH_HEAD only: no
  // source ref moves, the work commit becomes reachable here.
  const fetchRun = git(['fetch', '--no-tags', input.checkoutPath, `refs/heads/${input.taskBranch}`]);
  if (fetchRun.status !== 0) {
    return {
      status: 'refusing',
      message: `could not fetch ${input.taskBranch} from task checkout ${input.checkoutPath}: ${tail(fetchRun)}`,
    };
  }
  const taskSha = shaOf('FETCH_HEAD');
  if (taskSha === null) {
    return { status: 'refusing', message: `task checkout ${input.checkoutPath} has no tip for ${input.taskBranch}` };
  }

  if (input.expectedTaskSha !== undefined && taskSha !== input.expectedTaskSha) {
    return { status: 'refusing', code: 'tip-moved', message: `tip-moved: ${input.taskBranch} is at ${taskSha.slice(0, 8)}, but ${input.expectedTaskSha.slice(0, 8)} was reviewed` };
  }

  // Checked-out guard (R-N15 B2): `update-ref` moves the branch under
  // any user viewing it — dirty or clean — so their worktree would
  // silently look reverted or dirty. Refuse whenever ai/integration
  // is checked out anywhere (main tree, a linked worktree, a task
  // checkout's own tree), and say to switch branches first.
  const listed = git(['worktree', 'list', '--porcelain']);
  if (listed.status !== 0) {
    return { status: 'refusing', message: `could not list worktrees: ${tail(listed)}` };
  }
  for (const line of listed.stdout.split('\n')) {
    if (line.trim() === `branch refs/heads/${INTEGRATION_BRANCH}`) {
      return {
        status: 'refusing',
        message: `${INTEGRATION_BRANCH} is checked out in a worktree; switch that worktree to another branch before integrating`,
      };
    }
  }

  let integRef = `refs/heads/${INTEGRATION_BRANCH}`;
  let integSha = shaOf(integRef);
  let created = false;
  if (integSha === null) {
    const targetSha = shaOf(`refs/heads/${input.targetBranch}`);
    if (targetSha === null) {
      return {
        status: 'refusing',
        message: `target branch ${input.targetBranch} not found in ${repo}; cannot create ${INTEGRATION_BRANCH}`,
      };
    }
    const made = git(['update-ref', integRef, targetSha, '0000000000000000000000000000000000000000']);
    if (made.status !== 0) {
      return { status: 'refusing', message: `could not create ${INTEGRATION_BRANCH}: ${tail(made)}` };
    }
    integSha = targetSha;
    created = true;
  }

  // Already contained: the fetched checkout tip is already an
  // ancestor of ai/integration, so ai/integration really does contain
  // it — the tip itself is the merge result (idempotent re-run).
  const ancestor = git(['merge-base', '--is-ancestor', taskSha, integSha]);
  if (ancestor.status === 0) {
    return { status: 'merged', mergeSha: integSha, created };
  }

  const treeRun = git(['merge-tree', '--write-tree', '--name-only', integSha, taskSha]);
  if (treeRun.status !== 0) {
    // --name-only output: line 1 = tree SHA, then conflicting paths,
    // a blank line, then human messages (which are not paths).
    const lines = treeRun.stdout.split('\n').slice(1);
    const paths: string[] = [];
    for (const line of lines) {
      if (line.trim() === '') break;
      paths.push(line.trim());
    }
    return {
      status: 'conflict',
      paths: paths.length > 0 ? paths : ['(merge conflict)'],
    };
  }
  const treeSha = treeRun.stdout.split('\n')[0]?.trim() ?? '';
  if (treeSha === '') {
    return { status: 'refusing', message: `git merge-tree produced no tree: ${tail(treeRun)}` };
  }

  const message = `Merge ${input.taskBranch} into ${INTEGRATION_BRANCH} (DevWeft integrate)`;
  const commitRun = run(
    hardenedGitArgs([
      '-C', repo,
      '-c', `user.name=${COMMITTER_NAME}`,
      '-c', `user.email=${COMMITTER_EMAIL}`,
      'commit-tree', treeSha, '-p', integSha, '-p', taskSha, '-m', message,
    ]),
    { cwd: repo },
  );
  if (commitRun.status !== 0) {
    return { status: 'refusing', message: `git commit-tree failed: ${tail(commitRun)}` };
  }
  const mergeSha = commitRun.stdout.trim();
  if (mergeSha === '') {
    return { status: 'refusing', message: 'git commit-tree produced no commit' };
  }
  const moved = git(['update-ref', integRef, mergeSha, integSha]);
  if (moved.status !== 0) {
    return {
      status: 'refusing',
      message: `${INTEGRATION_BRANCH} moved during integration; refusing to clobber: ${tail(moved)}`,
    };
  }
  return { status: 'merged', mergeSha, created, taskSha, baseSha: integSha };
}

export interface DependencyBranch {
  /** Dependency task id (named in the skipped report). */
  id: string;
  /** Its task branch, `task/<id>-<slug>`. */
  branch: string;
  /** Merge commit message; defaults to the reviewed-dependency wording. */
  message?: string;
  /** Its per-task checkout, which holds the reviewed work commit (R-N15 B1). */
  checkoutPath: string;
}

/**
 * sequential-drafted-tasks: merge each reviewed, not yet integrated
 * dependency's task branch into a NEW task clone, in order, before the
 * worker starts. The tip is fetched from the dependency's checkout into
 * FETCH_HEAD only (its source ref stays at the base). A failed fetch or
 * a conflicting merge is aborted and reported, leaving the clone at its
 * previous clean HEAD.
 */
export function mergeDependencyBranches(
  clonePath: string,
  dependencies: readonly DependencyBranch[],
  options: { gitPath?: string; gitRunner?: GitRunner } = {},
): { merged: string[]; skipped: Array<{ dependency: string; reason: string }> } {
  const run: GitRunner = options.gitRunner ?? defaultRunner(options.gitPath ?? 'git');
  const git = (args: string[]): { status: number; stdout: string; stderr: string } =>
    run(hardenedGitArgs(['-C', clonePath, '-c', `user.name=${COMMITTER_NAME}`, '-c', 'user.email=devweft@localhost.invalid', ...args]));
  const tail = (r: { stdout: string; stderr: string }): string =>
    (r.stderr || r.stdout).trim().split('\n').slice(-2).join(' | ').slice(0, 200);
  const merged: string[] = [];
  const skipped: Array<{ dependency: string; reason: string }> = [];
  for (const dep of dependencies) {
    if (!validBranch(dep.branch)) { skipped.push({ dependency: dep.id, reason: `invalid branch name: ${JSON.stringify(dep.branch)}` }); continue; }
    const problem = checkoutPathProblem(dep.checkoutPath);
    if (problem !== null) { skipped.push({ dependency: dep.id, reason: problem }); continue; }
    const fetched = git(['fetch', '--no-tags', dep.checkoutPath, `refs/heads/${dep.branch}`]);
    if (fetched.status !== 0) { skipped.push({ dependency: dep.id, reason: `fetch failed: ${tail(fetched)}` }); continue; }
    const mergeRun = git(['merge', '--no-ff', '--no-edit', '-m', dep.message ?? `Merge reviewed dependency ${dep.id} (${dep.branch})`, 'FETCH_HEAD']);
    if (mergeRun.status !== 0) {
      git(['merge', '--abort']);
      skipped.push({ dependency: dep.id, reason: `merge conflict: ${tail(mergeRun)}` });
      continue;
    }
    merged.push(dep.id);
  }
  return { merged, skipped };
}

export type RedoBranchResult =
  | { status: 'redone'; backupBranch: string; oldSha: string; baseSha: string }
  | { status: 'refusing'; message: string };

/**
 * integration-conflict-redo: keep the task's work tip as
 * `<taskBranch>-conflict-<n>` (created, never overwritten) and point the
 * task branch at the current `ai/integration` tip, in the source
 * repository, with plumbing only. The tip comes from the per-task
 * checkout (FETCH_HEAD only, R-N15 B1) when one exists, else the source
 * ref. The caller removes the checkout afterwards.
 */
export function redoTaskBranchOnLatest(
  input: { repositoryPath: string; taskBranch: string; checkoutPath: string },
  options: { gitPath?: string; gitRunner?: GitRunner } = {},
): RedoBranchResult {
  if (!validBranch(input.taskBranch)) {
    return { status: 'refusing', message: `invalid task branch name: ${JSON.stringify(input.taskBranch)}` };
  }
  const run: GitRunner = options.gitRunner ?? defaultRunner(options.gitPath ?? 'git');
  const git = (args: string[]): { status: number; stdout: string; stderr: string } =>
    run(hardenedGitArgs(['-C', input.repositoryPath, ...args]));
  const shaOf = (ref: string): string | null => {
    const r = git(['rev-parse', '--verify', '--quiet', `${ref}^{commit}`]);
    return r.status === 0 && r.stdout.trim() !== '' ? r.stdout.trim() : null;
  };
  const tail = (r: { stdout: string; stderr: string }): string =>
    (r.stderr || r.stdout).trim().split('\n').slice(-2).join(' | ').slice(0, 200);
  const taskRef = `refs/heads/${input.taskBranch}`;
  const baseSha = shaOf(`refs/heads/${INTEGRATION_BRANCH}`);
  if (baseSha === null) return { status: 'refusing', message: `${INTEGRATION_BRANCH} not found in ${input.repositoryPath}` };
  const sourceSha = shaOf(taskRef);
  let oldSha = sourceSha;
  if (checkoutPathProblem(input.checkoutPath) === null) {
    const fetched = git(['fetch', '--no-tags', input.checkoutPath, taskRef]);
    if (fetched.status !== 0) {
      return { status: 'refusing', message: `could not fetch ${input.taskBranch} from task checkout ${input.checkoutPath}: ${tail(fetched)}` };
    }
    oldSha = shaOf('FETCH_HEAD');
  }
  if (oldSha === null) return { status: 'refusing', message: `no tip found for ${input.taskBranch}; nothing to back up` };
  const listed = git(['worktree', 'list', '--porcelain']);
  if (listed.status !== 0) return { status: 'refusing', message: `could not list worktrees: ${tail(listed)}` };
  if (listed.stdout.split('\n').some((l) => l.trim() === `branch ${taskRef}`)) {
    return { status: 'refusing', message: `${input.taskBranch} is checked out in a worktree; switch that worktree to another branch first` };
  }
  const zero = '0000000000000000000000000000000000000000';
  for (let n = 1; n <= 1000; n += 1) {
    const backupBranch = `${input.taskBranch}-conflict-${n}`;
    if (shaOf(`refs/heads/${backupBranch}`) !== null) continue;
    const kept = git(['update-ref', `refs/heads/${backupBranch}`, oldSha, zero]);
    if (kept.status !== 0) return { status: 'refusing', message: `could not create ${backupBranch}: ${tail(kept)}` };
    const moved = git(['update-ref', taskRef, baseSha, sourceSha ?? zero]);
    if (moved.status !== 0) return { status: 'refusing', message: `${input.taskBranch} moved meanwhile; refusing to clobber: ${tail(moved)}` };
    return { status: 'redone', backupBranch, oldSha, baseSha };
  }
  return { status: 'refusing', message: `too many backup branches for ${input.taskBranch}` };
}

/** The task tip as integration would fetch it; null when unavailable. */
export function fetchTaskTip(input: { repositoryPath: string; taskBranch: string; checkoutPath: string }): string | null {
  if (!validBranch(input.taskBranch) || checkoutPathProblem(input.checkoutPath) !== null) return null;
  const run = defaultRunner('git');
  const git = (args: string[]) => run(hardenedGitArgs(['-C', input.repositoryPath, ...args]));
  if (git(['fetch', '--no-tags', input.checkoutPath, `refs/heads/${input.taskBranch}`]).status !== 0) return null;
  const r = git(['rev-parse', '--verify', '--quiet', 'FETCH_HEAD^{commit}']);
  return r.status === 0 && r.stdout.trim() !== '' ? r.stdout.trim() : null;
}

/** The commit a checkout's working tree matches; null when HEAD is off the task branch or tracked files changed. */
export function cleanCheckoutHead(checkoutPath: string, taskBranch: string | null, requireClean = true): string | null {
  if (taskBranch === null || !validBranch(taskBranch) || checkoutPathProblem(checkoutPath) !== null) return null;
  const run = defaultRunner('git');
  const git = (args: string[]) => run(hardenedGitArgs(['-C', checkoutPath, ...args]));
  if (git(['symbolic-ref', '--quiet', 'HEAD']).stdout.trim() !== `refs/heads/${taskBranch}`) return null;
  if (requireClean) {
    const st = git(['status', '--porcelain', '--untracked-files=no']);
    if (st.status !== 0 || st.stdout.trim() !== '') return null;
  }
  const r = git(['rev-parse', '--verify', '--quiet', 'HEAD^{commit}']);
  return r.status === 0 && r.stdout.trim() !== '' ? r.stdout.trim() : null;
}
