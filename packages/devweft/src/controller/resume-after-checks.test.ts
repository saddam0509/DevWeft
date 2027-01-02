// resume-after-checks-failed 1.1/1.2: the same task returns to ready with a note for the next worker.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { harness, completeTaskInput } from './harness.ts';
import { ownerActionFor } from './classify.ts';
import { NOTE_MAX_CHARS, promptNotes } from './notes.ts';
import { IllegalTransitionError, ValidationError } from './types.ts';

function blocked(reason = 'checks-failed') {
  const h = harness();
  h.controller.createTask(completeTaskInput('t1'));
  h.controller.createTask(completeTaskInput('dep', { dependencies: ['t1'] }));
  h.controller.tick();
  const lease = h.store.currentLease('t1');
  assert.ok(lease);
  h.controller.markRunning('t1', lease.owner, lease.token);
  h.controller.blockTask('t1', lease.owner, lease.token, reason);
  return h;
}

function addRun(h: ReturnType<typeof harness>, tail: string) {
  h.store.insertTaskRun({
    taskId: 't1', projectId: 'p1', passed: false, level: 'L1', failures: 3, now: 1,
    results: [
      { name: 'lint', outcome: 'passed', exitCode: 0, ms: 5, tail: 'lint-ok' },
      { name: 'test', outcome: 'failed', exitCode: 2, ms: 5, tail },
    ],
  });
}

test('resume keeps the same task, its dependents and run rows, and releases the lease', () => {
  const h = blocked();
  try {
    addRun(h, 'boom');
    const before = h.store.getTask('t1')!;
    const dep = h.store.getTask('dep');
    assert.equal(h.controller.blockedReason('t1'), 'checks-failed');
    const moved = h.controller.resumeAfterChecks('t1', 'owner', 'check the fixture');
    assert.equal(moved.id, 't1');
    assert.equal(moved.status, 'ready');
    assert.equal(moved.branch, before.branch);
    assert.equal(h.store.currentLease('t1'), null);
    assert.equal(h.controller.blockedReason('t1'), null);
    assert.deepEqual(h.store.getTask('dep'), dep);
    assert.equal(h.store.listTaskRuns('t1').length, 1);
    const last = h.store.listEvents({ taskId: 't1' }).filter((e) => e.kind === 'transition').at(-1);
    assert.equal((last?.payload as { reason?: string } | undefined)?.reason, 'checks-resumed');
    const text = promptNotes(h.store, 't1').notes[0]!.text;
    assert.match(text, /test \(failed, exit 2\)/);
    assert.match(text, /check the fixture/);
    assert.match(text, /boom/);
    assert.doesNotMatch(text, /lint/);
    assert.throws(() => h.controller.resumeAfterChecks('t1', 'owner'), IllegalTransitionError);
    h.controller.tick();
    assert.ok(h.store.currentLease('t1'), 'the scheduler leases it again');
  } finally { h.cleanup(); }
});

test('the note is capped and keeps the end of the output', () => {
  const h = blocked();
  try {
    addRun(h, 'x'.repeat(5000) + 'THE-END');
    assert.throws(() => h.controller.resumeAfterChecks('t1', 'owner', 'n'.repeat(1001)), ValidationError);
    assert.equal(h.store.getTask('t1')?.status, 'blocked');
    h.controller.resumeAfterChecks('t1', 'owner', 'n'.repeat(1000));
    const text = promptNotes(h.store, 't1').notes[0]!.text;
    assert.ok(text.length <= NOTE_MAX_CHARS);
    assert.match(text, /test \(failed/);
    assert.ok(text.includes('n'.repeat(1000)));
    assert.ok(text.endsWith('THE-END'));
  } finally { h.cleanup(); }
});

test('resume works without a run row', () => {
  const h = blocked();
  try {
    h.controller.resumeAfterChecks('t1', 'owner');
    assert.equal(promptNotes(h.store, 't1').notes[0]!.text, 'Resumed after failed checks.');
  } finally { h.cleanup(); }
});

test('other block reasons are refused', () => {
  const h = blocked('secret-detected');
  try {
    assert.throws(() => h.controller.resumeAfterChecks('t1', 'owner'), IllegalTransitionError);
    assert.equal(h.store.getTask('t1')?.status, 'blocked');
  } finally { h.cleanup(); }
});

test('checks-failed has its own owner action', () => {
  assert.match(ownerActionFor('checks-failed'), /resume the task/);
});
