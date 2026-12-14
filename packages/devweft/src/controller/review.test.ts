import { test } from 'node:test';
import assert from 'node:assert/strict';
import { completeTaskInput, harness } from './harness.ts';
import { IllegalTransitionError } from './index.ts';

function awaitingReview(h: ReturnType<typeof harness>, id = 't1') {
  h.controller.createTask(completeTaskInput(id));
  h.controller.tick();
  const lease = h.store.currentLease(id);
  assert.ok(lease);
  h.controller.markRunning(id, lease.owner, lease.token);
  h.controller.completeTask(id, lease.owner, lease.token);
  assert.equal(h.store.getTask(id)?.status, 'awaiting-review');
  return lease;
}

test('review pass sets reviewed (scenario: Review pass integrates to ai/integration)', () => {
  const h = harness();
  awaitingReview(h);
  const row = h.controller.recordReview('t1', 'pass', 'architect-1', 'looks good');
  assert.equal(row.status, 'reviewed');
  const events = h.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'review-recorded');
  assert.equal(events.length, 1);
  const payload = events[0]?.payload as { verdict?: string; reviewer?: string };
  assert.equal(payload.verdict, 'pass');
  assert.equal(payload.reviewer, 'architect-1');
  // The queued reviews row carries the verdict.
  const review = h.store.latestReviewForTask('t1');
  assert.ok(review);
  assert.equal(review.verdict, 'pass');
  assert.equal(review.reviewer, 'architect-1');
  assert.equal(review.notes, 'looks good');
  h.cleanup();
});

test('review fail sets rejected and stays readable (scenario: Review fail sets rejected)', () => {
  const h = harness();
  awaitingReview(h);
  const row = h.controller.recordReview('t1', 'fail', 'architect-1');
  assert.equal(row.status, 'rejected');
  assert.ok(h.store.getTask('t1'));
  assert.ok(h.store.listEvents({ projectId: 'p1' }).length > 0);
  h.cleanup();
});

test('review outcomes keep rejected work traceable (scenario: Review outcomes keep rejected work traceable)', () => {
  const h = harness();
  awaitingReview(h);
  h.controller.recordReview('t1', 'fail', 'architect-1', 'missing tests');
  const row = h.store.getTask('t1');
  assert.equal(row?.status, 'rejected');
  const kinds = h.store.listEvents({ projectId: 'p1' }).map((e) => e.kind);
  assert.ok(kinds.includes('review-queued'));
  assert.ok(kinds.includes('review-recorded'));
  assert.ok(kinds.includes('transition'));
  // The reviews row records the fail verdict.
  const review = h.store.latestReviewForTask('t1');
  assert.equal(review?.verdict, 'fail');
  assert.equal(review?.reviewer, 'architect-1');
  assert.equal(review?.notes, 'missing tests');
  h.cleanup();
});

test('integrated to approved-merge on human approval (scenario: Integrated to approved-merge on human approval)', () => {
  const h = harness();
  awaitingReview(h);
  h.controller.recordReview('t1', 'pass', 'architect-1');
  const { task: integrated } = h.controller.integrate('t1', 'architect-1');
  assert.equal(integrated.status, 'integrated');
  const approved = h.controller.approveMerge('t1', 'human-owner', true);
  assert.equal(approved.status, 'approved-merge');
  h.cleanup();
});

test('agent or architect cannot approve-merge (scenario: Agent or architect cannot approve-merge)', () => {
  const h = harness();
  awaitingReview(h);
  h.controller.recordReview('t1', 'pass', 'architect-1');
  h.controller.integrate('t1', 'architect-1');
  assert.throws(() => h.controller.approveMerge('t1', 'architect-1', false), IllegalTransitionError);
  assert.throws(() => h.controller.approveMerge('t1', 'worker-1', false), IllegalTransitionError);
  assert.equal(h.store.getTask('t1')?.status, 'integrated');
  h.cleanup();
});

test('protected-branch merge needs human approval — no edge skips review (scenario: Protected-branch merge needs human approval)', () => {
  const h = harness();
  h.controller.createTask(completeTaskInput('t1'));
  h.controller.tick();
  const lease = h.store.currentLease('t1');
  assert.ok(lease);
  h.controller.markRunning('t1', lease.owner, lease.token);
  // running cannot jump straight to integrated/approved-merge.
  assert.throws(() => h.controller.transition('t1', 'integrated'), IllegalTransitionError);
  assert.throws(() => h.controller.transition('t1', 'approved-merge'), IllegalTransitionError);
  assert.equal(h.store.getTask('t1')?.status, 'running');
  h.cleanup();
});

test('recordReview on a non-awaiting-review task is refused', () => {
  const h = harness();
  h.controller.createTask(completeTaskInput('t1'));
  assert.throws(() => h.controller.recordReview('t1', 'pass', 'architect-1'), IllegalTransitionError);
  assert.equal(h.store.getTask('t1')?.status, 'draft');
  h.cleanup();
});

test('integrate before review is refused', () => {
  const h = harness();
  awaitingReview(h);
  assert.throws(() => h.controller.integrate('t1', 'architect-1'), IllegalTransitionError);
  assert.equal(h.store.getTask('t1')?.status, 'awaiting-review');
  h.cleanup();
});
