// Task branch diff for the review workspace (R-H10, DESIGN §06). Real
// workers commit on the task branch in `<checkoutsRoot>/<projectId>/<taskId>`
// and never record a checkpoint diff, so the API computes it from git.
// The checkout is agent-writable: argv only (no shell), hardened -c
// overrides and env from checkout/index.ts, a timeout and an output cap.
import { execFile } from 'node:child_process';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { join, sep } from 'node:path';
import { hardenedGitArgs, hardenedGitEnv } from './index.ts';
import { fetchTaskTip } from './merge.ts';

export const DIFF_CAP_BYTES = 512 * 1024;
const TIMEOUT_MS = 10_000;
const SEGMENT_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const BRANCH_RE = /^[A-Za-z0-9][A-Za-z0-9._/-]*$/;

function git(cwd: string, args: string[]): Promise<{ ok: boolean; stdout: string }> {
  // GIT_* overrides (GIT_DIR, GIT_WORK_TREE, ...) from our own env must not leak in.
  const env: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(hardenedGitEnv())) if (!k.startsWith('GIT_') || k.startsWith('GIT_CONFIG_') || k === 'GIT_TERMINAL_PROMPT' || k === 'GIT_OPTIONAL_LOCKS') env[k] = v;
  return new Promise((resolve) => {
    // diff: true inserts --no-ext-diff --no-textconv, so a planted driver in the checkout never runs.
    execFile('git', hardenedGitArgs(['-C', cwd, ...args], { diff: args[0] === 'diff' }), { env: env as NodeJS.ProcessEnv, timeout: TIMEOUT_MS, maxBuffer: DIFF_CAP_BYTES * 2, encoding: 'utf8' }, (err, stdout) => {
      // Over the buffer: keep what arrived; the caller truncates it.
      const overflow = (err as { code?: unknown } | null)?.code === 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER';
      resolve({ ok: err === null || overflow, stdout: typeof stdout === 'string' ? stdout : '' });
    });
  });
}

/** Where the sweep saves a merged task's diff before removing its clone. */
export function savedDiffPath(checkoutsRoot: string, projectId: string, taskId: string): string {
  return join(checkoutsRoot, projectId, '.diffs', `${taskId}.diff`);
}

function capped(diff: string): string {
  // shortcut: cap by UTF-16 length ~ bytes; multi-byte text may exceed 512 KiB slightly. Upgrade if a hard byte bound is needed.
  return diff.length > DIFF_CAP_BYTES ? `${diff.slice(0, DIFF_CAP_BYTES)}\n[diff truncated]\n` : diff;
}

/** Diff of the task branch against the project's target branch; '' when unavailable. */
export async function taskBranchDiff(input: { checkoutsRoot: string; projectId: string; taskId: string; targetBranch: string }): Promise<string> {
  const { checkoutsRoot, projectId, taskId, targetBranch } = input;
  if (!SEGMENT_RE.test(projectId) || !SEGMENT_RE.test(taskId) || projectId.includes('..') || taskId.includes('..')) return '';
  if (!BRANCH_RE.test(targetBranch) || targetBranch.includes('..') || targetBranch.endsWith('/') || targetBranch.endsWith('.lock')) return '';
  let dir: string;
  try {
    const root = realpathSync(checkoutsRoot);
    const candidate = join(root, projectId, taskId);
    if (!existsSync(candidate)) {
      const saved = savedDiffPath(root, projectId, taskId);
      if (!saved.startsWith(join(root, projectId, '.diffs') + sep) || projectId.includes('..')) return ''; // ids never escape the root
      return existsSync(saved) ? capped(readFileSync(saved, 'utf8')) : '';
    }
    dir = realpathSync(candidate);
    if (!dir.startsWith(root + sep)) return ''; // symlink escape
  } catch {
    return '';
  }
  // task-base-integration: a task branch starts at ai/integration, so the task's own change is measured from there.
  let base = '';
  for (const ref of ['origin/ai/integration', 'ai/integration', `origin/${targetBranch}`, targetBranch]) {
    if ((await git(dir, ['rev-parse', '--verify', '--quiet', ref])).ok) { base = ref; break; }
  }
  if (base === '') return '';
  // sequential-drafted-tasks merges reviewed dependencies into the branch before the worker starts; measure from the
  // newest such merge so a dependency's lines are not shown (and reviewed) as this task's work.
  const log = await git(dir, ['log', '--first-parent', '--format=%H %s', `${base}..HEAD`]);
  const depMerge = log.ok ? log.stdout.split('\n').find((l) => / Merge reviewed dependency /.test(l))?.split(' ')[0] : undefined;
  const out = await git(dir, ['diff', '--no-color', depMerge !== undefined && /^[0-9a-f]{40}$/.test(depMerge) ? `${depMerge}..HEAD` : `${base}...HEAD`]);
  if (!out.ok) return '';
  return capped(out.stdout);
}

/**
 * Diff of exactly one commit, computed in the source repository against its
 * own ai/integration, so nothing the worker wrote in its clone can hide lines.
 */
export async function pinnedTaskDiff(input: { repositoryPath: string; taskBranch: string; checkoutPath: string; targetBranch: string }): Promise<{ diff: string; headSha: string } | null> {
  if (!BRANCH_RE.test(input.targetBranch) || input.targetBranch.includes('..')) return null;
  const headSha = fetchTaskTip(input);
  if (headSha === null) return null;
  let base = '';
  for (const ref of ['refs/heads/ai/integration', `refs/heads/${input.targetBranch}`]) {
    const r = await git(input.repositoryPath, ['rev-parse', '--verify', '--quiet', `${ref}^{commit}`]);
    if (r.ok) { base = r.stdout.trim(); break; }
  }
  if (base === '') return null;
  const out = await git(input.repositoryPath, ['diff', '--no-color', `${base}...${headSha}`]);
  return out.ok && out.stdout.trim() !== '' ? { diff: capped(out.stdout), headSha } : null;
}
