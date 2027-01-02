// One-click merge of ai/integration into the project's target branch
// (one-click-merge; ADR-028 amendment 2026-12-23: a local human may ask
// DevWeft to do it). Checked out target: a real `git merge` in that
// checkout, refused with tracked changes and pre-checked for conflicts
// (nothing written on a conflict). Not checked out: plumbing, no checkout
// touched. Hardened git argv/env.
import { onlyPonytailEdit } from '../execution/index.ts';
import { execFileSync } from 'node:child_process';
import { hardenedGitArgs, hardenedGitEnv } from './index.ts';

const INTEGRATION = 'ai/integration';
const BRANCH_RE = /^[A-Za-z0-9][A-Za-z0-9._/-]{0,199}$/;
const IDENTITY = ['-c', 'user.name=DevWeft', '-c', 'user.email=devweft@localhost'];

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
const tail = (r: GitResult): string => (r.stderr || r.stdout).trim().split('\n').slice(-3).join(' | ').slice(0, 300);

export type MergeIntegrationCode = 'bad-request' | 'nothing-to-merge' | 'dirty' | 'conflict' | 'git-failed' | 'integration-moved';
export class MergeIntegrationError extends Error {
  readonly code: MergeIntegrationCode;
  readonly paths: string[];
  constructor(code: MergeIntegrationCode, message: string, paths: string[] = []) {
    super(message);
    this.code = code;
    this.paths = paths;
    this.name = 'MergeIntegrationError';
  }
}

export type MergeIntegrationResult =
  | { status: 'merged'; target: string; mergeSha: string; fastForward: boolean; checkout: string | null }
  | { status: 'up-to-date'; target: string };

export function integrationTip(repoRoot: string): string | null {
  const r = git(repoRoot, ['rev-parse', '--verify', '--quiet', `refs/heads/${INTEGRATION}^{commit}`]);
  return r.status === 0 && r.stdout.trim() !== '' ? r.stdout.trim() : null;
}

export function mergeIntegrationIntoTarget(repoRoot: string, target: string, expectedSha?: string): MergeIntegrationResult {
  if (!BRANCH_RE.test(target) || target.includes('..') || target.endsWith('.lock') || target === INTEGRATION) {
    throw new MergeIntegrationError('bad-request', 'invalid target branch');
  }
  const sha = (ref: string): string | null => {
    const r = git(repoRoot, ['rev-parse', '--verify', '--quiet', `${ref}^{commit}`]);
    return r.status === 0 && r.stdout.trim() !== '' ? r.stdout.trim() : null;
  };
  const targetSha = sha(`refs/heads/${target}`);
  const integSha = sha(`refs/heads/${INTEGRATION}`);
  if (targetSha === null) throw new MergeIntegrationError('bad-request', `target branch ${target} not found`);
  if (expectedSha !== undefined && integSha !== expectedSha) throw new MergeIntegrationError('integration-moved', `${INTEGRATION} changed since you looked; review it again`);
  if (integSha === null) throw new MergeIntegrationError('nothing-to-merge', 'nothing is integrated yet (no ai/integration branch)');
  if (git(repoRoot, ['merge-base', '--is-ancestor', integSha, targetSha]).status === 0) return { status: 'up-to-date', target };
  const fastForward = git(repoRoot, ['merge-base', '--is-ancestor', targetSha, integSha]).status === 0;

  // Conflicts are found before anything is written.
  const tree = git(repoRoot, ['merge-tree', '--write-tree', '--name-only', targetSha, integSha]);
  if (tree.status !== 0) {
    const paths: string[] = [];
    for (const line of tree.stdout.split('\n').slice(1)) { if (line.trim() === '') break; paths.push(line.trim()); }
    throw new MergeIntegrationError('conflict', `merging ${INTEGRATION} into ${target} conflicts; resolve it with git`, paths);
  }

  const listed = git(repoRoot, ['worktree', 'list', '--porcelain']);
  if (listed.status !== 0) throw new MergeIntegrationError('git-failed', `could not list worktrees: ${tail(listed)}`);
  let wt = '';
  let checkout: string | null = null;
  for (const line of listed.stdout.split('\n')) {
    if (line.startsWith('worktree ')) wt = line.slice(9);
    if (line.trim() === `branch refs/heads/${target}`) checkout = wt;
  }

  if (checkout !== null) {
    const dirty = git(checkout, ['status', '--porcelain', '--untracked-files=no']);
    if (dirty.status !== 0) throw new MergeIntegrationError('git-failed', `git status failed: ${tail(dirty)}`);
    const blocking = dirty.stdout.split('\n').filter((l) => l !== '' && !(l.slice(3) === 'AGENTS.md' && onlyPonytailEdit(checkout)));
    if (blocking.length > 0) {
      throw new MergeIntegrationError('dirty', `${target} has uncommitted changes in ${checkout}; commit or stash them first`,
        blocking.map((l) => l.slice(3)));
    }
    const merged = fastForward
      ? git(checkout, ['merge', '--ff-only', expectedSha ?? INTEGRATION])
      : git(checkout, [...IDENTITY, 'merge', '--no-ff', '--no-edit', '-m', `Merge ${INTEGRATION} into ${target} (DevWeft one-click)`, expectedSha ?? INTEGRATION]);
    if (merged.status !== 0) {
      if (sha('MERGE_HEAD') !== null) git(checkout, ['merge', '--abort']);
      throw new MergeIntegrationError('git-failed', `git merge failed; ${target} is unchanged: ${tail(merged)}`);
    }
    const now = sha(`refs/heads/${target}`) ?? '';
    return { status: 'merged', target, mergeSha: now, fastForward, checkout };
  }

  let newSha = integSha;
  if (!fastForward) {
    const treeSha = tree.stdout.split('\n')[0]?.trim() ?? '';
    const commit = git(repoRoot, [...IDENTITY, 'commit-tree', treeSha, '-p', targetSha, '-p', integSha, '-m', `Merge ${INTEGRATION} into ${target} (DevWeft one-click)`]);
    newSha = commit.stdout.trim();
    if (commit.status !== 0 || newSha === '') throw new MergeIntegrationError('git-failed', `git commit-tree failed: ${tail(commit)}`);
  }
  const moved = git(repoRoot, ['update-ref', `refs/heads/${target}`, newSha, targetSha]);
  if (moved.status !== 0) throw new MergeIntegrationError('git-failed', `${target} moved during the merge; nothing changed: ${tail(moved)}`);
  return { status: 'merged', target, mergeSha: newSha, fastForward, checkout: null };
}
