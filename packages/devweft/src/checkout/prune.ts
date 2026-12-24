// Checkout hygiene (ORC-13, orchestration-hardening): every task attempt
// leaves a `git clone --shared` work tree under
// `<checkoutsRoot>/<project>/<task>`. Once the task's work is safe elsewhere,
// the clone is removed:
//  - integrated / approved-merge: the work is in ai/integration, so the clone
//    goes at once (its diff is saved first for review and `task diff`) and the source repository's `task/*` ref is deleted when it
//    is an ancestor of ai/integration (it never holds unmerged work then);
//  - cancelled / rejected / deleted: the clone is the only copy of any
//    commits, so it is kept for a retention window (default 7 days) after the
//    cancel/reject event for the owner to recover work, then removed; with no
//    such event it is kept; the source `task/*` ref is kept;
//  - every other status (running, awaiting review, failed, …) is kept.
// Only the task's own clone and `task/*` ref are ever touched (ADR-022/028).
import { existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { hardenedGitArgs, hardenedGitEnv, type GitRunner } from './index.ts';
import { execFileSync } from 'node:child_process';
import { integrationBranchName } from './merge.ts';
import { savedDiffPath } from './diff.ts';

export const CHECKOUT_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;

const MERGED = new Set(['integrated', 'approved-merge']);
const ABANDONED = new Set(['cancelled', 'rejected']);

export interface PruneCheckoutsInput {
  checkoutsRoot: string;
  /** Task status, or null when the task no longer exists (deleted). */
  statusOf: (projectId: string, taskId: string) => string | null;
  /** When the task was cancelled/rejected (epoch ms), or null when unknown. */
  abandonedAt: (projectId: string, taskId: string) => number | null;
  /** Target branch per project; without it a merged clone is kept (no diff to save). */
  targetBranchOf: (projectId: string) => string | null;
  /** Source repository per project (for deleting merged `task/*` refs). */
  repositories?: Readonly<Record<string, string>>;
  /** Tasks with a live attempt are never touched. */
  live?: ReadonlySet<string>;
  now?: number;
  retentionMs?: number;
  git?: GitRunner;
}

export interface PrunedCheckout {
  projectId: string;
  taskId: string;
  reason: 'merged' | 'abandoned';
  branchDeleted: string | null;
}

function defaultGit(args: string[]): { status: number; stdout: string; stderr: string } {
  try {
    const stdout = execFileSync('git', hardenedGitArgs(args, { diff: args.includes('diff') }), { encoding: 'utf8', env: hardenedGitEnv(), maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
    return { status: 0, stdout, stderr: '' };
  } catch (err) {
    const e = err as { status?: number; stdout?: string; stderr?: string };
    return { status: typeof e.status === 'number' ? e.status : 1, stdout: e.stdout ?? '', stderr: e.stderr ?? '' };
  }
}

/** Sweep the checkouts root once; returns what was removed. Never throws for one bad entry. */
export function pruneCheckouts(input: PruneCheckoutsInput): PrunedCheckout[] {
  const now = input.now ?? Date.now();
  const retention = input.retentionMs ?? CHECKOUT_RETENTION_MS;
  const git = input.git ?? defaultGit;
  const out: PrunedCheckout[] = [];
  if (!existsSync(input.checkoutsRoot)) return out;
  for (const projectId of readdirSync(input.checkoutsRoot)) {
    const projectDir = join(input.checkoutsRoot, projectId);
    let taskIds: string[];
    try {
      if (!statSync(projectDir).isDirectory()) continue;
      taskIds = readdirSync(projectDir);
    } catch { continue; }
    for (const taskId of taskIds) {
      if (taskId.startsWith('.') || input.live?.has(taskId)) continue;
      const dir = join(projectDir, taskId);
      try {
        const status = input.statusOf(projectId, taskId);
        let reason: PrunedCheckout['reason'] | null = null;
        if (status !== null && MERGED.has(status)) reason = 'merged';
        else if (status === null || ABANDONED.has(status)) {
          const at = input.abandonedAt(projectId, taskId);
          if (at !== null && now - at >= retention) reason = 'abandoned';
        }
        if (reason === null) continue;
        if (reason === 'merged') {
          // The clone is the only source of the task's diff: save it first, keep the clone if that fails.
          const target = input.targetBranchOf(projectId);
          if (target === null) continue;
          // Same base as the live review diff (task-base-integration): the clone's origin/ai/integration is the task's base snapshot.
          const base = ['origin/ai/integration', 'ai/integration', `origin/${target}`, target].find((ref) => git(['-C', dir, 'rev-parse', '--verify', '--quiet', ref]).status === 0);
          if (base === undefined) continue;
          const diff = git(['-C', dir, 'diff', '--no-color', `${base}...HEAD`]);
          if (diff.status !== 0) continue;
          const saved = savedDiffPath(input.checkoutsRoot, projectId, taskId);
          mkdirSync(join(projectDir, '.diffs'), { recursive: true, mode: 0o700 });
          writeFileSync(saved, diff.stdout, { mode: 0o600 });
        }
        let branchDeleted: string | null = null;
        const repo = input.repositories?.[projectId];
        if (reason === 'merged' && repo !== undefined) {
          const head = git(['-C', dir, 'symbolic-ref', '--quiet', '--short', 'HEAD']);
          const branch = head.status === 0 ? head.stdout.trim() : '';
          if (branch.startsWith('task/')) {
            const ancestor = git(['-C', repo, 'merge-base', '--is-ancestor', `refs/heads/${branch}`, `refs/heads/${integrationBranchName()}`]);
            if (ancestor.status === 0 && git(['-C', repo, 'update-ref', '-d', `refs/heads/${branch}`]).status === 0) branchDeleted = branch;
          }
        }
        rmSync(dir, { recursive: true, force: true });
        out.push({ projectId, taskId, reason, branchDeleted });
      } catch { /* one unreadable entry never stops the sweep */ }
    }
  }
  return out;
}
