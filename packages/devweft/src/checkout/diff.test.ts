// R-H10 architect review: the task checkout is agent-writable, so a
// planted textconv / external diff driver must never execute, and a
// diff larger than the buffer is truncated rather than lost.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { taskBranchDiff, DIFF_CAP_BYTES } from './diff.ts';

function setup(): { root: string; dir: string; marker: string } {
  const root = mkdtempSync(join(tmpdir(), 'dw-diff-'));
  const dir = join(root, 'p', 't');
  mkdirSync(dir, { recursive: true });
  const g = (...a: string[]) => execFileSync('git', ['-C', dir, ...a], { stdio: 'pipe' });
  g('init', '-q', '-b', 'main');
  g('config', 'user.email', 'x@invalid'); g('config', 'user.name', 'x');
  writeFileSync(join(dir, 'a.txt'), 'one\n');
  g('add', '.'); g('commit', '-q', '-m', 'base');
  g('checkout', '-q', '-b', 'task/t');
  return { root, dir, marker: join(root, 'PWNED') };
}

test('a planted textconv or external diff driver never runs', async () => {
  const { root, dir, marker } = setup();
  try {
    const g = (...a: string[]) => execFileSync('git', ['-C', dir, ...a], { stdio: 'pipe' });
    g('config', 'diff.evil.textconv', `touch ${marker}; cat`);
    g('config', 'diff.external', `touch ${marker}; true`);
    writeFileSync(join(dir, '.gitattributes'), '*.txt diff=evil\n');
    writeFileSync(join(dir, 'a.txt'), 'two\n');
    g('add', '.'); g('commit', '-q', '-m', 'change');
    const diff = await taskBranchDiff({ checkoutsRoot: root, projectId: 'p', taskId: 't', targetBranch: 'main' });
    assert.match(diff, /\+two/);
    assert.equal(existsSync(marker), false, 'textconv/external diff executed');
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('a diff larger than the buffer is truncated, not lost', async () => {
  const { root, dir } = setup();
  try {
    const g = (...a: string[]) => execFileSync('git', ['-C', dir, ...a], { stdio: 'pipe' });
    writeFileSync(join(dir, 'big.txt'), 'x'.repeat(100) + '\n'.repeat(1) + ('y'.repeat(99) + '\n').repeat(Math.ceil((DIFF_CAP_BYTES * 3) / 100)));
    g('add', '.'); g('commit', '-q', '-m', 'big');
    const diff = await taskBranchDiff({ checkoutsRoot: root, projectId: 'p', taskId: 't', targetBranch: 'main' });
    assert.ok(diff.length > DIFF_CAP_BYTES / 2, `diff lost: ${diff.length}`);
    assert.match(diff, /\[diff truncated\]\n$/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("a merged reviewed dependency's lines are not shown as the task's own change", async () => {
  const { root, dir } = setup();
  try {
    const g = (...a: string[]) => execFileSync('git', ['-C', dir, ...a], { stdio: 'pipe' });
    g('checkout', '-q', '-b', 'dep', 'main');
    writeFileSync(join(dir, 'dep.txt'), 'from the dependency\n');
    g('add', '.'); g('commit', '-q', '-m', 'dep work');
    g('checkout', '-q', 'task/t');
    g('merge', '--no-ff', '--no-edit', '-m', 'Merge reviewed dependency d1 (dep)', 'dep');
    writeFileSync(join(dir, 'own.txt'), 'the task itself\n');
    g('add', '.'); g('commit', '-q', '-m', 'own work');
    const diff = await taskBranchDiff({ checkoutsRoot: root, projectId: 'p', taskId: 't', targetBranch: 'main' });
    assert.match(diff, /\+the task itself/);
    assert.doesNotMatch(diff, /from the dependency/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});
