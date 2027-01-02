import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { harness, completeTaskInput } from './harness.ts';

const git = (cwd: string, ...a: string[]) => execFileSync('git', ['-C', cwd, '-c', 'user.name=t', '-c', 'user.email=t@localhost', ...a], { encoding: 'utf8' }).trim();

function setup() {
  const seen: Array<string | undefined> = [];
  const h = harness({
    integration: (i) => { seen.push(i.expectedTaskSha); return { status: 'merged', mergeSha: 'a'.repeat(40), created: false }; },
    revert: () => ({ status: 'reverted', revertSha: 'b'.repeat(40) }),
  });
  const walk = (id: string, over: Record<string, unknown> = {}) => {
    h.controller.createTask(completeTaskInput(id, over));
    for (const to of ['ready', 'leased', 'running', 'awaiting-review'] as const) h.controller.transition(id, to, { actor: 't' });
    h.controller.recordReview(id, 'pass', 'r', undefined, 'c'.repeat(40));
    h.controller.integrate(id, 'r');
  };
  return { h, walk, seen };
}

test('undo rejects the task through its own edge only; retry starts fresh', () => {
  const { h, walk, seen } = setup();
  try {
    walk('t1');
    assert.deepEqual(seen, ['c'.repeat(40)]);
    assert.throws(() => h.controller.transition('t1', 'rejected', { actor: 'x', reason: 'integration-undone' }), /not declared/);
    assert.throws(() => h.controller.recordReview('t1', 'fail', 'x'), /not declared/);
    assert.throws(() => h.controller.undoIntegration('t1', 'me', '  '), /reason/);
    const r = h.controller.undoIntegration('t1', 'me', 'wrong approach');
    assert.equal(r.task.status, 'rejected');
    const ev = h.store.listEvents({ taskId: 't1' });
    assert.deepEqual(ev.find((e) => e.kind === 'integration-undone')?.payload, { mergeSha: 'a'.repeat(40), revertSha: 'b'.repeat(40), reason: 'wrong approach' });
    assert.equal((ev.filter((e) => e.kind === 'transition').at(-1)?.payload as any).reason, 'integration-undone');
    assert.equal(h.controller.retryTask('t1', 'me').task.baseRef ?? null, null);
  } finally { h.cleanup(); }
});

test('undo refuses once a dependent has started', () => {
  const { h, walk } = setup();
  try {
    walk('t1');
    h.controller.createTask(completeTaskInput('t2', { dependencies: ['t1'] }));
    h.controller.transition('t2', 'ready', { actor: 't' });
    assert.throws(() => h.controller.undoIntegration('t1', 'me', 'x'), (e: any) => e.code === 'dependents-started' && /t2/.test(e.message));
    assert.equal(h.store.getTask('t1')?.status, 'integrated');
  } finally { h.cleanup(); }
});

test('undo unticks the spec line, now or on a later sync', () => {
  const root = mkdtempSync(join(tmpdir(), 'dw-undo-spec-'));
  const { h, walk } = setup();
  try {
    git(root, 'init', '-q', '-b', 'main');
    writeFileSync(join(root, 'README.md'), 'hi\n');
    git(root, 'add', '.');
    git(root, 'commit', '-q', '-m', 'init');
    h.store.addProject({ id: 'p1', repositoryPath: root, targetBranch: 'main' });
    const line = () => git(root, 'show', 'ai/integration:openspec/changes/alpha/tasks.md');
    walk('t1', { changeName: 'alpha', title: 'First' });
    assert.match(line(), /- \[x\]/);
    writeFileSync(join(root, 'scratch'), 'dirty\n');
    h.controller.undoIntegration('t1', 'me', 'x');
    assert.match(line(), /- \[x\]/, 'the dirty tree delayed the untick');
    rmSync(join(root, 'scratch'));
    const follow = h.controller.retryTask('t1', 'me').task;
    h.controller.syncSpecs('p1');
    assert.match(line(), /- \[ \]/);
    assert.ok(h.store.listEvents({ taskId: 't1' }).some((e) => e.kind === 'spec-unticked'));
    assert.equal(h.store.getTask(follow.id)?.status, follow.status);
    for (const to of ['leased', 'running', 'awaiting-review'] as const) h.controller.transition(follow.id, to, { actor: 't' });
    h.controller.recordReview(follow.id, 'pass', 'r');
    h.controller.integrate(follow.id, 'r');
    assert.match(line(), /- \[x\]/);
    h.controller.undoIntegration(follow.id, 'me', 'again');
    assert.match(line(), /- \[ \]/);
  } finally { h.cleanup(); rmSync(root, { recursive: true, force: true }); }
});

test('an undo interrupted after the revert is finished and never approved', () => {
  let written: string | null = null;
  const h = harness({
    integration: () => ({ status: 'merged', mergeSha: 'a'.repeat(40), created: false }),
    revert: () => { written = 'b'.repeat(40); throw new Error('crash'); },
    findRevert: () => written,
  });
  try {
    h.controller.createTask(completeTaskInput('t1'));
    for (const to of ['ready', 'leased', 'running', 'awaiting-review'] as const) h.controller.transition('t1', to, { actor: 't' });
    h.controller.recordReview('t1', 'pass', 'r');
    h.controller.integrate('t1', 'r');
    assert.throws(() => h.controller.undoIntegration('t1', 'me', 'why'), /crash/);
    assert.throws(() => h.controller.approveMerge('t1', 'me', true), /undone/);
    h.controller.recoverUndos('p1');
    assert.equal(h.store.getTask('t1')?.status, 'rejected');
  } finally { h.cleanup(); }
});

test('migration 41 keeps the tested and reviewed commits', () => {
  const { h } = setup();
  try {
    h.controller.createTask(completeTaskInput('t'));
    const r = h.store.insertReview({ taskId: 't', projectId: 'p1', reviewer: null, verdict: null, notes: null });
    assert.equal(h.store.latestReviewForTask('t')?.headSha, undefined);
    h.store.setReviewHeadSha(r.id, 'abc');
    assert.equal(h.store.latestReviewForTask('t')?.headSha, 'abc');
    h.store.insertTaskRun({ taskId: 't', projectId: 'p1', passed: true, level: 'L1', failures: 0, results: [], headSha: 'abc', now: 1 });
    assert.equal(h.store.listTaskRuns('t')[0]?.headSha, 'abc');
  } finally { h.cleanup(); }
});
