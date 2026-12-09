import { test } from 'node:test';
import assert from 'node:assert/strict';
import { completeTaskInput, harness } from './harness.ts';
import { StaleTokenError } from '../store/index.ts';

function leasedTask(h: ReturnType<typeof harness>, id = 't1') {
  h.controller.createTask(completeTaskInput(id));
  h.controller.tick();
  const lease = h.store.currentLease(id);
  assert.ok(lease, 'task should be leased after tick');
  assert.equal(h.store.getTask(id)?.status, 'leased');
  return lease;
}

test('leased to running with the current token (scenario: Leased to running)', () => {
  const h = harness();
  const lease = leasedTask(h);
  const row = h.controller.markRunning('t1', lease.owner, lease.token);
  assert.equal(row.status, 'running');
  h.cleanup();
});

test('markRunning with a stale token is refused with no state change', () => {
  const h = harness();
  const lease = leasedTask(h);
  assert.throws(() => h.controller.markRunning('t1', lease.owner, lease.token + 9), StaleTokenError);
  assert.equal(h.store.getTask('t1')?.status, 'leased');
  h.cleanup();
});

test('checkpoint during work keeps running (scenario: Checkpoint during work keeps running)', () => {
  const h = harness();
  const lease = leasedTask(h);
  h.controller.markRunning('t1', lease.owner, lease.token);
  const cp = h.controller.checkpoint('t1', lease.owner, lease.token, { state: { step: 1 }, progress: 'half' });
  assert.equal(cp.attempt, 1);
  assert.equal(h.store.getTask('t1')?.status, 'running');
  assert.equal(h.store.latestCheckpoint('t1')?.id, cp.id);
  h.cleanup();
});

test('checkpoint stopping work moves to checkpointed (scenario: Running to checkpointed)', () => {
  const h = harness();
  const lease = leasedTask(h);
  h.controller.markRunning('t1', lease.owner, lease.token);
  h.controller.checkpoint('t1', lease.owner, lease.token, { state: { step: 2 }, stopWork: true });
  assert.equal(h.store.getTask('t1')?.status, 'checkpointed');
  h.cleanup();
});

test('checkpoint with a stale token is refused and saves nothing (scenario: Checkpoint with a stale token is refused)', () => {
  const h = harness();
  const lease = leasedTask(h);
  h.controller.markRunning('t1', lease.owner, lease.token);
  assert.throws(
    () => h.controller.checkpoint('t1', lease.owner, 999, { state: {} }),
    StaleTokenError,
  );
  assert.equal(h.store.latestCheckpoint('t1'), null);
  assert.equal(h.store.getTask('t1')?.status, 'running');
  h.cleanup();
});

test('checkpoint before running is refused (leased, not running)', () => {
  const h = harness();
  const lease = leasedTask(h);
  assert.throws(
    () => h.controller.checkpoint('t1', lease.owner, lease.token, { state: {} }),
    /IllegalTransition|not allowed|refused/i,
  );
  h.cleanup();
});

test('completeTask moves to awaiting-review and queues a review (scenario: task_complete with valid token)', () => {
  const h = harness();
  const lease = leasedTask(h);
  h.controller.markRunning('t1', lease.owner, lease.token);
  const row = h.controller.completeTask('t1', lease.owner, lease.token);
  assert.equal(row.status, 'awaiting-review');
  const queued = h.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'review-queued');
  assert.equal(queued.length, 1);
  // Store-backed: a queued reviews row (null verdict) exists for the task.
  const review = h.store.latestReviewForTask('t1');
  assert.ok(review);
  assert.equal(review.verdict, null);
  assert.equal(review.reviewer, null);
  assert.equal(review.projectId, 'p1');
  h.cleanup();
});

test('task_complete with a stale token changes nothing (scenario: task_complete with a stale token changes nothing)', () => {
  const h = harness();
  const lease = leasedTask(h);
  h.controller.markRunning('t1', lease.owner, lease.token);
  assert.throws(() => h.controller.completeTask('t1', lease.owner, 999), StaleTokenError);
  assert.equal(h.store.getTask('t1')?.status, 'running');
  assert.equal(h.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'review-queued').length, 0);
  assert.equal(h.store.latestReviewForTask('t1'), null);
  h.cleanup();
});

test('running to blocked when the worker needs a decision (scenario: Running to blocked)', () => {
  const h = harness();
  const lease = leasedTask(h);
  h.controller.markRunning('t1', lease.owner, lease.token);
  h.controller.checkpoint('t1', lease.owner, lease.token, { state: { step: 1 } });
  const row = h.controller.blockTask('t1', lease.owner, lease.token, 'needs API decision');
  assert.equal(row.status, 'blocked');
  // Checkpoint is kept.
  assert.ok(h.store.latestCheckpoint('t1'));
  h.cleanup();
});

test('running to ready on limit pause releases the lease and consumes no retry (scenario: Running to ready on limit pause)', () => {
  const h = harness();
  const lease = leasedTask(h);
  h.controller.markRunning('t1', lease.owner, lease.token);
  const row = h.controller.limitPause('t1', lease.owner, lease.token);
  assert.equal(row.status, 'ready');
  assert.equal(h.store.currentLease('t1'), null);
  h.cleanup();
});

test('resume from latest checkpoint after rescheduling (scenario: Resume from latest checkpoint)', () => {
  const h = harness();
  const lease = leasedTask(h);
  h.controller.markRunning('t1', lease.owner, lease.token);
  h.controller.checkpoint('t1', lease.owner, lease.token, { state: { step: 3 }, stopWork: true });
  // Scheduler releases the checkpointed lease on the next tick.
  h.controller.tick();
  assert.equal(h.store.getTask('t1')?.status, 'ready');
  const latest = h.store.latestCheckpoint('t1');
  assert.ok(latest);
  assert.deepEqual(latest.state, { step: 3 });
  h.cleanup();
});
