import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openStore } from './index.ts';

function setup() {
  const store = openStore(':memory:', { now: () => 1000 });
  store.insertTask({ id: 't1', projectId: 'p1', status: 'awaiting-review' });
  store.insertTask({ id: 't2', projectId: 'p2', status: 'awaiting-review' });
  return store;
}

test('queued review row is created with null verdict (scenario: Queued review row is created)', () => {
  const store = setup();
  const review = store.insertReview({ taskId: 't1', projectId: 'p1' });
  assert.ok(review.id > 0);
  assert.equal(review.taskId, 't1');
  assert.equal(review.projectId, 'p1');
  assert.equal(review.verdict, null);
  assert.equal(review.reviewer, null);
  assert.equal(review.notes, null);
  assert.equal(review.createdAt, 1000);
  const reread = store.getReview(review.id);
  assert.deepEqual(reread, review);
  store.close();
});

test('verdict is stamped on the queued row (scenario: Verdict is stamped on the queued row)', () => {
  const store = setup();
  const queued = store.insertReview({ taskId: 't1', projectId: 'p1' });
  const stamped = store.setReviewVerdict(queued.id, 'pass', 'architect-1', 'looks good');
  assert.ok(stamped);
  assert.equal(stamped.id, queued.id);
  assert.equal(stamped.verdict, 'pass');
  assert.equal(stamped.reviewer, 'architect-1');
  assert.equal(stamped.notes, 'looks good');
  assert.equal(stamped.createdAt, queued.createdAt);
  const latest = store.latestReviewForTask('t1');
  assert.equal(latest?.id, queued.id);
  assert.equal(latest?.verdict, 'pass');
  store.close();
});

test('latest review for a task is the newest row', () => {
  const store = setup();
  const first = store.insertReview({ taskId: 't1', projectId: 'p1' });
  const second = store.insertReview({ taskId: 't1', projectId: 'p1' });
  assert.ok(second.id > first.id);
  assert.equal(store.latestReviewForTask('t1')?.id, second.id);
  assert.equal(store.latestReviewForTask('nope'), null);
  store.close();
});

test('listReviews filters by project', () => {
  const store = setup();
  store.insertReview({ taskId: 't1', projectId: 'p1' });
  store.insertReview({ taskId: 't2', projectId: 'p2' });
  assert.deepEqual(store.listReviews('p1').map((r) => r.taskId), ['t1']);
  assert.deepEqual(store.listReviews().map((r) => r.taskId), ['t1', 't2']);
  assert.deepEqual(store.listReviews('p-absent'), []);
  store.close();
});

test('review without project_id is refused (scenario: Review without project_id is refused)', () => {
  const store = setup();
  assert.throws(() => store.insertReview({ taskId: 't1', projectId: '' }), /project_id/);
  store.close();
});

test('review for a missing task is refused by the foreign key (scenario: Review without project_id is refused)', () => {
  const store = setup();
  assert.throws(() => store.insertReview({ taskId: 'nope', projectId: 'p1' }), /FOREIGN KEY/);
  store.close();
});

test('setReviewVerdict on a missing id returns null', () => {
  const store = setup();
  assert.equal(store.setReviewVerdict(999, 'pass', 'architect-1'), null);
  assert.equal(store.getReview(999), null);
  store.close();
});
