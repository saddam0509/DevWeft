import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { initOpenSpec, openSpecStatus } from './quality-tools.ts';

const git = (cwd: string, ...args: string[]) => spawnSync('git', args, { cwd, encoding: 'utf8' }).stdout.trim();

// shortcut: needs a real openspec CLI (CI has none), so it runs only where one is installed
const noOpenSpec = !(await openSpecStatus(tmpdir())).installed && 'openspec CLI not installed';

test('openspec init leaves the work tree clean (excludes use `/` on every platform)', { skip: noOpenSpec }, async () => {
  const repo = mkdtempSync(join(tmpdir(), 'dw-qt-'));
  try {
    git(repo, 'init', '-q', '-b', 'main');
    const made = await initOpenSpec(repo);
    assert.equal(made.ok, true, made.output);
    assert.equal(git(repo, 'status', '--porcelain', '--untracked-files=all'), '');
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});
