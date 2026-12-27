import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MergeIntegrationError, mergeIntegrationIntoTarget } from './merge-integration.ts';

function repo(): { root: string; git: (...a: string[]) => string; done: () => void } {
  const root = mkdtempSync(join(tmpdir(), 'dw-merge-integ-'));
  const git = (...a: string[]) => execFileSync('git', ['-C', root, '-c', 'user.name=T', '-c', 'user.email=t@localhost', '-c', 'core.autocrlf=false', ...a], { encoding: 'utf8' }).trim();
  git('init', '-q', '-b', 'main');
  writeFileSync(join(root, 'a.txt'), 'one\n');
  git('add', '.'); git('commit', '-qm', 'init');
  git('branch', 'ai/integration');
  git('checkout', '-q', 'ai/integration');
  writeFileSync(join(root, 'b.txt'), 'two\n');
  git('add', '.'); git('commit', '-qm', 'work');
  git('checkout', '-q', 'main');
  return { root, git, done: () => rmSync(root, { recursive: true, force: true }) };
}

test('checked-out main fast-forwards and the files appear; a second call is up to date', () => {
  const r = repo();
  try {
    const out = mergeIntegrationIntoTarget(r.root, 'main');
    assert.equal(out.status, 'merged');
    if (out.status === 'merged') assert.equal(out.fastForward, true);
    assert.equal(readFileSync(join(r.root, 'b.txt'), 'utf8'), 'two\n');
    assert.equal(mergeIntegrationIntoTarget(r.root, 'main').status, 'up-to-date');
  } finally { r.done(); }
});

test('diverged main gets a merge commit; tracked changes refuse with nothing changed', () => {
  const r = repo();
  try {
    writeFileSync(join(r.root, 'c.txt'), 'main\n');
    r.git('add', '.'); r.git('commit', '-qm', 'main work');
    writeFileSync(join(r.root, 'a.txt'), 'edited\n');
    const before = r.git('rev-parse', 'main');
    assert.throws(() => mergeIntegrationIntoTarget(r.root, 'main'), (e: unknown) => e instanceof MergeIntegrationError && e.code === 'dirty');
    assert.equal(r.git('rev-parse', 'main'), before);
    r.git('checkout', '--', 'a.txt');
    const out = mergeIntegrationIntoTarget(r.root, 'main');
    assert.equal(out.status, 'merged');
    if (out.status === 'merged') assert.equal(out.fastForward, false);
    assert.match(r.git('log', '-1', '--format=%s'), /Merge ai\/integration into main/);
  } finally { r.done(); }
});

test('a conflict is reported with its paths and writes nothing; an unchecked-out target merges by plumbing', () => {
  const r = repo();
  try {
    writeFileSync(join(r.root, 'b.txt'), 'other\n');
    r.git('add', '.'); r.git('commit', '-qm', 'clash');
    const before = r.git('rev-parse', 'main');
    assert.throws(() => mergeIntegrationIntoTarget(r.root, 'main'), (e: unknown) => e instanceof MergeIntegrationError && e.code === 'conflict' && e.paths.includes('b.txt'));
    assert.equal(r.git('rev-parse', 'main'), before);
    assert.equal(r.git('status', '--porcelain'), '');
    r.git('checkout', '-q', '-b', 'scratch', 'HEAD~1');
    r.git('branch', 'release', 'HEAD');
    const out = mergeIntegrationIntoTarget(r.root, 'release');
    assert.equal(out.status, 'merged');
    if (out.status === 'merged') assert.equal(out.checkout, null);
    assert.equal(r.git('rev-parse', 'release'), r.git('rev-parse', 'ai/integration'));
  } finally { r.done(); }
});

test('invalid target and missing integration branch are refused', () => {
  const r = repo();
  try {
    assert.throws(() => mergeIntegrationIntoTarget(r.root, '../x'), /invalid target/);
    assert.throws(() => mergeIntegrationIntoTarget(r.root, 'ai/integration'), /invalid target/);
    r.git('branch', '-D', 'ai/integration');
    assert.throws(() => mergeIntegrationIntoTarget(r.root, 'main'), (e: unknown) => e instanceof MergeIntegrationError && e.code === 'nothing-to-merge');
  } finally { r.done(); }
});
