// Session worktrees beside the repository (ADR-044 §8): `<repo>-worktrees/<slug>`
// on branch `dw/<slug>`, and merge-back into a chosen branch with plumbing
// (merge-tree + commit-tree + update-ref, the integrate pattern of
// checkout/merge.ts) so no checkout is touched. Hardened git argv/env.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { basename, dirname, join, resolve, sep } from 'node:path';
import { hardenedGitArgs, hardenedGitEnv } from '../checkout/index.ts';

export const WORKTREE_SLUG_RE = /^[a-z0-9][a-z0-9-]{0,47}$/;
const BRANCH_RE = /^[A-Za-z0-9][A-Za-z0-9._/-]{0,199}$/;

interface GitResult { status: number; stdout: string; stderr: string }

function git(repo: string, args: readonly string[]): GitResult {
  try {
    const stdout = execFileSync('git', hardenedGitArgs(['-C', repo, ...args]), {
      encoding: 'utf8', env: hardenedGitEnv(), stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 16 * 1024 * 1024,
    });
    return { status: 0, stdout, stderr: '' };
  } catch (err) {
    const e = err as { status?: number | null; stdout?: unknown; stderr?: unknown; message?: string };
    return { status: typeof e.status === 'number' ? e.status : 1, stdout: typeof e.stdout === 'string' ? e.stdout : '', stderr: typeof e.stderr === 'string' ? e.stderr : (e.message ?? '') };
  }
}
const tail = (r: GitResult): string => (r.stderr || r.stdout).trim().split('\n').slice(-2).join(' | ').slice(0, 200);

/** `<repo>-worktrees`, the only place session worktrees are created. */
export function worktreesDirFor(repoRoot: string): string {
  const root = resolve(repoRoot);
  return join(dirname(root), `${basename(root)}-worktrees`);
}

/** True when `path` is the repo root, inside it, or inside its worktrees dir. */
export function insideProject(path: string, repoRoot: string): boolean {
  const p = resolve(path);
  const root = resolve(repoRoot);
  const wt = worktreesDirFor(root);
  return p === root || p.startsWith(root + sep) || p === wt || p.startsWith(wt + sep);
}

export type WorktreeErrorCode = 'bad-request' | 'conflict' | 'dirty' | 'target-checked-out' | 'git-failed';
export class WorktreeError extends Error {
  readonly code: WorktreeErrorCode;
  readonly paths: string[];
  constructor(code: WorktreeErrorCode, message: string, paths: string[] = []) {
    super(message);
    this.code = code; this.paths = paths;
    this.name = 'WorktreeError';
  }
}

/** Create (or reuse) `<repo>-worktrees/<slug>` on `dw/<slug>` from `base` (default HEAD). */
export function createSessionWorktree(repoRoot: string, slug: string, base?: string): { path: string; branch: string } {
  if (!WORKTREE_SLUG_RE.test(slug)) throw new WorktreeError('bad-request', 'worktree name must match ^[a-z0-9][a-z0-9-]{0,47}$');
  if (base !== undefined && !BRANCH_RE.test(base)) throw new WorktreeError('bad-request', 'invalid base ref');
  const path = join(worktreesDirFor(repoRoot), slug);
  const branch = `dw/${slug}`;
  if (existsSync(path)) {
    const head = git(path, ['rev-parse', '--abbrev-ref', 'HEAD']);
    if (head.status === 0 && head.stdout.trim() === branch) return { path, branch };
    throw new WorktreeError('conflict', `${path} exists and is not on ${branch}`);
  }
  const hasBranch = git(repoRoot, ['rev-parse', '--verify', '--quiet', `refs/heads/${branch}`]).status === 0;
  const r = hasBranch
    ? git(repoRoot, ['worktree', 'add', path, branch])
    : git(repoRoot, ['worktree', 'add', '-b', branch, path, base ?? 'HEAD']);
  if (r.status !== 0) throw new WorktreeError('git-failed', `git worktree add failed: ${tail(r)}`);
  return { path, branch };
}

export type MergeResult = { status: 'merged'; mergeSha: string; target: string; branch: string } | { status: 'up-to-date'; target: string; branch: string };

/**
 * Merge the session branch into `target` (--no-ff, plumbing). Refuses a dirty
 * session worktree, a target checked out in any worktree (moving its ref
 * would silently change that checkout), and conflicts (paths reported).
 */
export function mergeSessionBranch(input: { repoRoot: string; worktree: string; branch: string; target: string }): MergeResult {
  const { repoRoot, worktree, branch, target } = input;
  if (!BRANCH_RE.test(target) || target.includes('..') || target.endsWith('.lock')) throw new WorktreeError('bad-request', 'invalid target branch');
  if (target === branch) throw new WorktreeError('bad-request', 'target must differ from the session branch');
  const dirty = git(worktree, ['status', '--porcelain']);
  if (dirty.status !== 0) throw new WorktreeError('git-failed', `git status failed: ${tail(dirty)}`);
  if (dirty.stdout.trim() !== '') {
    throw new WorktreeError('dirty', 'the session worktree has uncommitted changes; commit or discard them first',
      dirty.stdout.split('\n').filter(Boolean).map((l) => l.slice(3)));
  }
  const listed = git(repoRoot, ['worktree', 'list', '--porcelain']);
  if (listed.status !== 0) throw new WorktreeError('git-failed', `could not list worktrees: ${tail(listed)}`);
  let wtPath = '';
  for (const line of listed.stdout.split('\n')) {
    if (line.startsWith('worktree ')) wtPath = line.slice(9);
    if (line.trim() === `branch refs/heads/${target}`) {
      throw new WorktreeError('target-checked-out', `${target} is checked out at ${wtPath}; merge there (git merge --no-ff ${branch}) or switch that worktree to another branch`, [wtPath]);
    }
  }
  const sha = (ref: string): string | null => {
    const r = git(repoRoot, ['rev-parse', '--verify', '--quiet', `${ref}^{commit}`]);
    return r.status === 0 && r.stdout.trim() !== '' ? r.stdout.trim() : null;
  };
  const targetSha = sha(`refs/heads/${target}`);
  const branchSha = sha(`refs/heads/${branch}`);
  if (targetSha === null) throw new WorktreeError('bad-request', `target branch ${target} not found`);
  if (branchSha === null) throw new WorktreeError('bad-request', `session branch ${branch} not found`);
  if (git(repoRoot, ['merge-base', '--is-ancestor', branchSha, targetSha]).status === 0) return { status: 'up-to-date', target, branch };
  const tree = git(repoRoot, ['merge-tree', '--write-tree', '--name-only', targetSha, branchSha]);
  if (tree.status !== 0) {
    const paths: string[] = [];
    for (const line of tree.stdout.split('\n').slice(1)) { if (line.trim() === '') break; paths.push(line.trim()); }
    throw new WorktreeError('conflict', `merging ${branch} into ${target} conflicts`, paths);
  }
  const treeSha = tree.stdout.split('\n')[0]?.trim() ?? '';
  const commit = git(repoRoot, ['-c', 'user.name=DevWeft', '-c', 'user.email=devweft@localhost', 'commit-tree', treeSha,
    '-p', targetSha, '-p', branchSha, '-m', `Merge ${branch} into ${target} (DevWeft session)`]);
  const mergeSha = commit.stdout.trim();
  if (commit.status !== 0 || mergeSha === '') throw new WorktreeError('git-failed', `git commit-tree failed: ${tail(commit)}`);
  const moved = git(repoRoot, ['update-ref', `refs/heads/${target}`, mergeSha, targetSha]);
  if (moved.status !== 0) throw new WorktreeError('git-failed', `${target} moved during the merge; nothing changed: ${tail(moved)}`);
  return { status: 'merged', mergeSha, target, branch };
}
