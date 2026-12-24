import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { trustAgyWorktree } from './agy-trust.ts';

function settings(content: unknown): string {
  const dir = mkdtempSync(join(tmpdir(), 'agy-trust-'));
  const file = join(dir, 'settings.json');
  writeFileSync(file, typeof content === 'string' ? content : JSON.stringify(content));
  return file;
}
const read = (f: string): Record<string, unknown> => JSON.parse(readFileSync(f, 'utf8')) as Record<string, unknown>;

test('adds the worktree when the project folder is trusted, keeping every other key', () => {
  const f = settings({ model: 'x', trustedWorkspaces: ['/home/u', '/repos/app'] });
  assert.equal(trustAgyWorktree(f, '/repos/app', '/repos/app-worktrees/fix'), true);
  assert.deepEqual(read(f), { model: 'x', trustedWorkspaces: ['/home/u', '/repos/app', '/repos/app-worktrees/fix'] });
  assert.equal(trustAgyWorktree(f, '/repos/app', '/repos/app-worktrees/fix'), false, 'no duplicate entry');
  assert.equal((read(f)['trustedWorkspaces'] as string[]).length, 3);
});

test('does nothing when the project folder is not trusted (a trusted parent does not count)', () => {
  const f = settings({ trustedWorkspaces: ['/repos'] });
  assert.equal(trustAgyWorktree(f, '/repos/app', '/repos/app-worktrees/fix'), false);
  assert.deepEqual(read(f), { trustedWorkspaces: ['/repos'] });
});

test('never creates the file and leaves unreadable or odd files alone', () => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-trust-'));
  const missing = join(dir, 'settings.json');
  assert.equal(trustAgyWorktree(missing, '/a', '/a-worktrees/b'), false);
  assert.equal(existsSync(missing), false);
  for (const bad of ['{not json', '[]', JSON.stringify({ trustedWorkspaces: 'x' }), JSON.stringify({ trustedWorkspaces: [1] })]) {
    const f = settings(bad);
    assert.equal(trustAgyWorktree(f, '/a', '/a-worktrees/b'), false);
    assert.equal(readFileSync(f, 'utf8'), bad);
  }
});
