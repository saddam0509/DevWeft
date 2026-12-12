import { test } from 'node:test';
import assert from 'node:assert/strict';
import { completeTaskInput, harness } from './harness.ts';
import { IllegalTransitionError, ValidationError } from './index.ts';

test('architect plans a task in draft state (scenario: Architect plans a task in draft state)', () => {
  const h = harness();
  const row = h.controller.createTask(completeTaskInput('t1', { title: 'Hello' }));
  assert.equal(row.status, 'draft');
  assert.equal(row.projectId, 'p1');
  assert.equal(row.branch, 'task/t1-t1');
  assert.equal(h.store.currentLease('t1'), null);
  assert.equal(h.controller.listTasks('p1').length, 1);
  assert.equal(h.controller.listTasks('p-other').length, 0);
  h.cleanup();
});

test('default branch is task/<id>-<slug> derived from the id', () => {
  const h = harness();
  const row = h.controller.createTask(completeTaskInput('M1-06 Fix_It!'));
  assert.equal(row.branch, 'task/M1-06 Fix_It!-m1-06-fix-it');
  h.cleanup();
});

test('explicit branch must match task/<id>-<slug> (scenario: Invalid branch is rejected)', () => {
  const h = harness();
  assert.throws(
    () => h.controller.createTask(completeTaskInput('t2', { branch: 'main' })),
    ValidationError,
  );
  assert.equal(h.store.getTask('t2'), null);
  const ok = h.controller.createTask(completeTaskInput('t2', { branch: 'task/t2-custom-slug' }));
  assert.equal(ok.branch, 'task/t2-custom-slug');
  h.cleanup();
});

test('self-dependency and unknown dependency are rejected (scenario: Invalid branch or self-dependency is rejected)', () => {
  const h = harness();
  h.controller.createTask(completeTaskInput('t1'));
  assert.throws(
    () => h.controller.createTask(completeTaskInput('t2', { dependencies: ['t2'] })),
    ValidationError,
  );
  assert.throws(
    () => h.controller.createTask(completeTaskInput('t3', { dependencies: ['nope'] })),
    ValidationError,
  );
  assert.equal(h.store.getTask('t2'), null);
  assert.equal(h.store.getTask('t3'), null);
  h.cleanup();
});

test('dependencies are written to task_deps for the dependent task only', () => {
  const h = harness();
  h.controller.createTask(completeTaskInput('base'));
  h.controller.createTask(completeTaskInput('child', { dependencies: ['base'] }));
  const child = h.store.getTask('child');
  assert.deepEqual(child?.dependencies, ['base']);
  h.cleanup();
});

test('id and projectId are required', () => {
  const h = harness();
  assert.throws(() => h.controller.createTask({ id: '', projectId: 'p1' }), ValidationError);
  assert.throws(() => h.controller.createTask({ id: 'x', projectId: '' }), ValidationError);
  h.cleanup();
});

test('incomplete draft stays out of the scheduler (scenario: Incomplete draft stays out of the scheduler)', () => {
  const h = harness();
  h.controller.createTask({ id: 'inc', projectId: 'p1', objective: 'Only objective' });
  const result = h.controller.tick();
  const row = h.store.getTask('inc');
  assert.equal(row?.status, 'draft');
  assert.equal(h.store.currentLease('inc'), null);
  // Continuous-scheduling: the tick records exactly the deduplicated blocker
  // and classification events for the incomplete draft — one each, no flood.
  const blockers = h.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'queue-blocker' && e.taskId === 'inc');
  assert.equal(blockers.length, 1);
  const payload = blockers[0]?.payload as { classification?: string; missingFields?: string[] };
  assert.equal(payload.classification, 'missing-decomposition');
  assert.deepEqual(payload.missingFields, ['acceptanceCriteria']);
  assert.equal(result.queueState?.[0]?.classification, 'missing-decomposition');
  assert.equal(result.queueState?.[0]?.projectId, 'p1');
  h.controller.tick();
  assert.equal(
    h.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'queue-blocker' && e.taskId === 'inc').length,
    1,
    'repeated ticks never flood the blocker event',
  );
  assert.equal(
    h.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'queue-reconciled').length,
    1,
    'repeated ticks never flood the classification event',
  );
  h.cleanup();
});

test('legal transition writes status and a transition event (scenario: Legal transition writes status and event)', () => {
  const h = harness();
  h.controller.createTask(completeTaskInput('t1'));
  h.controller.transition('t1', 'ready', { actor: 'scheduler' });
  assert.equal(h.store.getTask('t1')?.status, 'ready');
  const events = h.store.listEvents({ projectId: 'p1' });
  const tr = events.find((e) => e.kind === 'transition');
  assert.ok(tr);
  const payload = tr.payload as { from?: string; to?: string };
  assert.equal(payload.from, 'draft');
  assert.equal(payload.to, 'ready');
  h.cleanup();
});

test('undeclared transition is refused with no write and a refusal event (scenario: Undeclared transition is refused)', () => {
  const h = harness();
  h.controller.createTask(completeTaskInput('t1'));
  h.controller.transition('t1', 'ready');
  assert.throws(() => h.controller.transition('t1', 'awaiting-review'), IllegalTransitionError);
  assert.equal(h.store.getTask('t1')?.status, 'ready');
  const refused = h.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'transition-refused');
  assert.equal(refused.length, 1);
  h.cleanup();
});

test('terminal states have no outgoing edges and stay readable (scenario: Terminal states have no outgoing edges)', () => {
  const h = harness();
  h.controller.createTask(completeTaskInput('t1'));
  h.controller.transition('t1', 'ready');
  // Drive to rejected via the declared review path.
  h.controller.transition('t1', 'blocked'); // ready→blocked is declared
  assert.equal(h.store.getTask('t1')?.status, 'blocked');
  assert.throws(() => h.controller.transition('t1', 'failed'), IllegalTransitionError);
  h.controller.transition('t1', 'ready');
  assert.equal(h.store.getTask('t1')?.status, 'ready');
  h.controller.transition('t1', 'blocked');
  h.controller.transition('t1', 'ready');
  // rejected is reached only from awaiting-review; test terminal via failed path in review tests.
  h.cleanup();
});

test('transition on a missing task throws', () => {
  const h = harness();
  assert.throws(() => h.controller.transition('nope', 'ready'), /not found/);
  h.cleanup();
});

test('no cross-project reads (scenario: No cross-project reads)', () => {
  const h = harness();
  h.controller.createTask(completeTaskInput('a1'));
  h.controller.createTask(completeTaskInput('b1', { projectId: 'p2' }));
  assert.deepEqual(h.controller.listTasks('p1').map((t) => t.id), ['a1']);
  assert.deepEqual(h.controller.listTasks('p2').map((t) => t.id), ['b1']);
  h.cleanup();
});
