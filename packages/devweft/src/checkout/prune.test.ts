import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pruneCheckouts, taskBranchDiff } from './index.ts';

// ORC-13 (orchestration-hardening): finished task clones are removed; work
// that exists nowhere else is kept for the retention window.
const gitMissing = spawnSync('git', ['--version']).error !== undefined;

function git(cwd: string, ...args: string[]): string {
  const r = spawnSync('git', ['-c', 'user.email=t@example.invalid', '-c', 'user.name=t', ...args], { cwd, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout.trim();
}

test('ORC-13: merged clones go at once (diff saved) with their merged task ref; abandoned clones wait for retention; others stay', { skip: gitMissing }, async () => {
  const root = mkdtempSync(join(tmpdir(), 'devweft-prune-'));
  try {
    const repo = join(root, 'repo');
    mkdirSync(repo);
    git(repo, 'init', '-q', '-b', 'main');
    git(repo, 'commit', '-q', '--allow-empty', '-m', 'init');
    git(repo, 'branch', 'ai/integration');
    git(repo, 'branch', 'task/t1-a');
    const checkouts = join(root, 'checkouts');
    const mk = (task: string, branch: string): string => {
      const dir = join(checkouts, 'p1', task);
      mkdirSync(join(checkouts, 'p1'), { recursive: true });
      git(root, 'clone', '-q', '--shared', '--branch', branch, '--', repo, dir);
      return dir;
    };
    const t1 = mk('t1', 'task/t1-a');
    writeFileSync(join(t1, 'work.txt'), 'integrated work\n');
    git(t1, 'add', 'work.txt');
    git(t1, 'commit', '-q', '-m', 'work');
    git(repo, 'branch', 'task/t2-b');
    const t2 = mk('t2', 'task/t2-b');
    git(repo, 'branch', 'task/t3-c');
    mk('t3', 'task/t3-c');
    git(repo, 'branch', 'task/t4-d');
    mk('t4', 'task/t4-d');
    const status: Record<string, string | null> = { t1: 'integrated', t2: 'cancelled', t3: 'awaiting-review', t4: null, t5: 'cancelled' };
    const now = Date.now();
    // t2's clone is old, but it was only just cancelled; t5 has no cancel event at all.
    const old = new Date(now - 30 * 24 * 3600 * 1000);
    utimesSync(t2, old, old);
    git(repo, 'branch', 'task/t5-e');
    const t5 = mk('t5', 'task/t5-e');
    utimesSync(t5, old, old);
    let cancelledAt = now;
    const sweep = () => pruneCheckouts({
      checkoutsRoot: checkouts, statusOf: (_p, t) => status[t] ?? null, repositories: { p1: repo }, now, live: new Set(['t4']),
      abandonedAt: (_p, t) => (t === 't2' ? cancelledAt : null), targetBranchOf: () => 'main',
    });
    const first = sweep();
    assert.deepEqual(first.map((p) => [p.taskId, p.reason, p.branchDeleted]), [['t1', 'merged', 'task/t1-a']]);
    assert.equal(existsSync(join(checkouts, 'p1', 't1')), false);
    assert.equal(spawnSync('git', ['-C', repo, 'rev-parse', '--verify', '--quiet', 'refs/heads/task/t1-a']).status, 1, 'merged task ref deleted');
    assert.ok(existsSync(t2), 'cancelled clone kept inside the retention window');
    const diff = await taskBranchDiff({ checkoutsRoot: checkouts, projectId: 'p1', taskId: 't1', targetBranch: 'main' });
    assert.match(diff, /\+integrated work/, 'diff of an integrated, pruned task survives');
    cancelledAt = now - 8 * 24 * 3600 * 1000;
    const second = sweep();
    assert.deepEqual(second.map((p) => [p.taskId, p.reason, p.branchDeleted]), [['t2', 'abandoned', null]]);
    assert.ok(existsSync(t5), 'unknown cancel time: never deleted');
    assert.ok(existsSync(join(checkouts, 'p1', 't3')), 'awaiting-review clone kept');
    assert.ok(existsSync(join(checkouts, 'p1', 't4')), 'live attempt never touched');
    assert.equal(spawnSync('git', ['-C', repo, 'rev-parse', '--verify', '--quiet', 'refs/heads/task/t2-b']).status, 0, 'abandoned task ref kept');
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('the saved diff of a merged task is measured from ai/integration, so spec commits there are not shown as the task\'s work (task-base-integration)', { skip: gitMissing }, async () => {
  const root = mkdtempSync(join(tmpdir(), 'devweft-prune-base-'));
  try {
    const repo = join(root, 'repo');
    mkdirSync(repo);
    git(repo, 'init', '-q', '-b', 'main');
    git(repo, 'commit', '-q', '--allow-empty', '-m', 'init');
    git(repo, 'checkout', '-q', '-b', 'ai/integration');
    writeFileSync(join(repo, 'spec.md'), 'drafted spec\n');
    git(repo, 'add', 'spec.md');
    git(repo, 'commit', '-q', '-m', 'spec');
    git(repo, 'checkout', '-q', 'main');
    git(repo, 'branch', 'task/t1-a', 'ai/integration');
    const checkouts = join(root, 'checkouts');
    mkdirSync(join(checkouts, 'p1'), { recursive: true });
    const t1 = join(checkouts, 'p1', 't1');
    git(root, 'clone', '-q', '--shared', '--branch', 'task/t1-a', '--', repo, t1);
    writeFileSync(join(t1, 'work.txt'), 'task work\n');
    git(t1, 'add', 'work.txt');
    git(t1, 'commit', '-q', '-m', 'work');
    pruneCheckouts({ checkoutsRoot: checkouts, statusOf: () => 'approved-merge', repositories: { p1: repo }, now: Date.now(), live: new Set(), abandonedAt: () => null, targetBranchOf: () => 'main' });
    const diff = await taskBranchDiff({ checkoutsRoot: checkouts, projectId: 'p1', taskId: 't1', targetBranch: 'main' });
    assert.match(diff, /\+task work/);
    assert.doesNotMatch(diff, /drafted spec/, 'the spec on ai/integration is not the task\'s change');
  } finally { rmSync(root, { recursive: true, force: true }); }
});
