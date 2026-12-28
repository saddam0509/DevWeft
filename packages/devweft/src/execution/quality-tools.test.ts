import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { emptyRepoIsOk, initOpenSpec, openSpecStatus } from './quality-tools.ts';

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

test('graphify finding no code files is not a build failure (scenario: New project with no code files)', () => {
  const empty = 'Updating code graph in . (no LLM needed)...\n[graphify watch] No code files found - nothing to rebuild.';
  assert.equal(emptyRepoIsOk({ ok: false, output: empty }).ok, true);
});

test('any other graphify failure is still reported (scenario: A real build failure is still reported)', () => {
  assert.deepEqual(emptyRepoIsOk({ ok: false, output: 'Traceback: boom' }), { ok: false, output: 'Traceback: boom' });
});
