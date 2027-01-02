import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { revertIntegration } from './revert.ts';

const git = (cwd: string, ...a: string[]) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', ...a], { cwd, encoding: 'utf8' }).trim();
function commit(dir: string, name: string, content: string): string {
  writeFileSync(join(dir, name), content);
  git(dir, 'add', '--', name);
  git(dir, 'commit', '-q', '-m', `edit ${name}`);
  return git(dir, 'rev-parse', 'HEAD');
}

function repo() {
  const dir = mkdtempSync(join(tmpdir(), 'dw-revert-'));
  git(dir, 'init', '-q', '-b', 'main');
  commit(dir, 'f', 'base\n');
  git(dir, 'checkout', '-qb', 'task/t1');
  const taskSha = commit(dir, 'f', 'work\n');
  git(dir, 'checkout', '-qb', 'ai/integration', 'main');
  git(dir, 'merge', '-q', '--no-ff', '-m', 'Merge task/t1 into ai/integration (DevWeft integrate)', 'task/t1');
  const mergeSha = git(dir, 'rev-parse', 'HEAD');
  git(dir, 'checkout', '-q', 'main');
  const undo = (over = {}) => revertIntegration({ repositoryPath: dir, targetBranch: 'main', mergeSha, taskSha, taskBranch: 'task/t1', taskId: 't1', ...over }) as any;
  const later = (file: string) => { git(dir, 'checkout', '-q', 'ai/integration'); commit(dir, file, 'later\n'); git(dir, 'checkout', '-q', 'main'); };
  return { dir, undo, later, mergeSha, taskSha, done: () => rmSync(dir, { recursive: true, force: true }) };
}

test('revert keeps history and later work, and is found again after a crash', () => {
  const r = repo();
  try {
    r.later('g');
    const out = r.undo({ taskSha: null });
    assert.equal(out.status, 'reverted');
    assert.equal(git(r.dir, 'show', 'ai/integration:f'), 'base');
    assert.equal(git(r.dir, 'show', 'ai/integration:g'), 'later');
    git(r.dir, 'merge-base', '--is-ancestor', r.mergeSha, 'ai/integration');
    assert.deepEqual(r.undo(), out);
  } finally { r.done(); }
});

test('revert refuses unsafe cases', () => {
  const r = repo();
  try {
    assert.equal(r.undo({ taskSha: r.mergeSha }).code, 'undo-unavailable');
    assert.equal(r.undo({ mergeSha: r.taskSha }).code, 'undo-unavailable');
    git(r.dir, 'checkout', '-q', 'ai/integration');
    assert.equal(r.undo().code, 'checked-out');
    git(r.dir, 'checkout', '-q', 'main');
    r.later('f');
    const c = r.undo();
    assert.equal(c.code, 'conflict');
    assert.match(c.message, /at f/);
    git(r.dir, 'merge', '-q', '--ff-only', 'ai/integration');
    assert.equal(r.undo().code, 'already-in-target');
  } finally { r.done(); }
});
