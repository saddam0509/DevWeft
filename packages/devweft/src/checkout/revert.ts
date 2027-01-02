// pinned-review-and-undo: plumbing revert of one integration merge on
// ai/integration. History is kept and the target branch is only read.
import { hardenedGitArgs } from './index.ts';
import { defaultRunner } from './merge.ts';

const REF = 'refs/heads/ai/integration';
const SHA = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;

export type RevertCode = 'already-in-target' | 'conflict' | 'checked-out' | 'undo-unavailable';
export type RevertResult = { status: 'reverted'; revertSha: string } | { status: 'refused'; code: RevertCode; message: string };

/** The revert an earlier undo wrote for this merge, if any. */
export function findRevert(repositoryPath: string, mergeSha: string): string | null {
  if (!SHA.test(mergeSha)) return null;
  const run = defaultRunner('git');
  const trailer = `DevWeft-Undo: ${mergeSha}`;
  const r = run(hardenedGitArgs(['-C', repositoryPath, 'log', '--first-parent', '--fixed-strings', `--grep=${trailer}`, '--format=%H%x00%B%x01', `${mergeSha}..${REF}`]));
  if (r.status !== 0) return null;
  for (const rec of r.stdout.split('\x01')) {
    const [c, body] = rec.trim().split('\0');
    if (c && body?.split('\n').includes(trailer)) return c;
  }
  return null;
}

export function revertIntegration(input: { repositoryPath: string; targetBranch: string; mergeSha: string; taskSha?: string | null; taskBranch: string | null; taskId: string }): RevertResult {
  const run = defaultRunner('git');
  const git = (args: string[]) => run(hardenedGitArgs(['-C', input.repositoryPath, ...args]));
  const no = (code: RevertCode, message: string): RevertResult => ({ status: 'refused', code, message });
  const sha = (ref: string): string | null => {
    const r = git(['rev-parse', '--verify', '--quiet', `${ref}^{commit}`]);
    return r.status === 0 && SHA.test(r.stdout.trim()) ? r.stdout.trim() : null;
  };
  const within = (a: string, b: string) => git(['merge-base', '--is-ancestor', a, b]).status === 0;
  const { mergeSha } = input;
  if (!SHA.test(mergeSha)) return no('undo-unavailable', 'no merge commit is recorded for this task');
  const tip = sha(REF);
  if (tip === null || !within(mergeSha, tip)) return no('undo-unavailable', 'the recorded merge commit is not on ai/integration');
  const parents = git(['rev-list', '--parents', '-n', '1', mergeSha]).stdout.trim().split(' ').slice(1);
  const subject = git(['log', '-n', '1', '--format=%s', mergeSha]).stdout.trim();
  const own = input.taskSha ? parents[1] === input.taskSha : subject === `Merge ${input.taskBranch} into ai/integration (DevWeft integrate)`;
  if (parents.length !== 2 || !own) return no('undo-unavailable', 'the recorded commit is not this task\'s own merge commit');

  // A revert written before a crash is found again by its trailer.
  const trailer = `DevWeft-Undo: ${mergeSha}`;
  const earlier = findRevert(input.repositoryPath, mergeSha);
  if (earlier !== null) return { status: 'reverted', revertSha: earlier };

  const target = sha(`refs/heads/${input.targetBranch}`);
  if (target === null) return no('undo-unavailable', `target branch ${input.targetBranch} not found`);
  if (within(mergeSha, target)) return no('already-in-target', `this work is already in ${input.targetBranch}; revert it there with git`);
  const listed = git(['worktree', 'list', '--porcelain']);
  if (listed.status !== 0) return no('undo-unavailable', 'could not list worktrees');
  if (listed.stdout.split('\n').some((l) => l.trim() === `branch ${REF}`)) return no('checked-out', 'ai/integration is checked out in a worktree; switch that worktree to another branch first');

  const tree = git(['merge-tree', '--write-tree', '--name-only', `--merge-base=${mergeSha}`, tip, parents[0] as string]);
  const lines = tree.stdout.split('\n');
  if (tree.status === 1 && SHA.test(lines[0]?.trim() ?? '')) {
    const paths: string[] = [];
    for (const l of lines.slice(1)) { if (l.trim() === '') break; paths.push(l.trim()); }
    return no('conflict', `undoing this task conflicts with later work at ${paths.join(', ') || 'unknown paths'}`);
  }
  if (tree.status !== 0) return no('undo-unavailable', 'git could not compute the revert (Git 2.40 or later is needed)');
  const commit = git(['-c', 'user.name=DevWeft', '-c', 'user.email=devweft@localhost', 'commit-tree', (lines[0] as string).trim(), '-p', tip, '-m', `Undo integration of ${input.taskId} (DevWeft)`, '-m', trailer]);
  const revertSha = commit.stdout.trim();
  if (commit.status !== 0 || !SHA.test(revertSha)) return no('undo-unavailable', 'git could not write the revert commit');
  if (git(['update-ref', REF, revertSha, tip]).status !== 0) return no('undo-unavailable', 'ai/integration moved during the undo; try again');
  return { status: 'reverted', revertSha };
}
