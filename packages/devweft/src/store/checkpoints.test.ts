import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openStore } from './index.ts';

function setup(nowStart = 1000) {
  let now = nowStart;
  const store = openStore(':memory:', { now: () => now });
  store.insertTask({ id: 't1', projectId: 'p1', status: 'running' });
  return {
    store,
    setNow: (v: number) => {
      now = v;
    },
  };
}

test('checkpoint during work keeps the task status (scenario: Checkpoint during work keeps running)', () => {
  const { store } = setup();
  const lease = store.acquireLease({ taskId: 't1', owner: 'workerA', ttlMs: 60000 });
  assert.ok(lease);
  const cp = store.saveCheckpoint({
    taskId: 't1',
    owner: 'workerA',
    token: lease.token,
    attempt: 1,
    state: { step: 'half' },
    progress: '50%',
    evidenceRef: 'evidence/1',
  });
  assert.equal(cp.taskId, 't1');
  assert.equal(cp.projectId, 'p1');
  assert.deepEqual(cp.state, { step: 'half' });
  assert.equal(store.getTask('t1')?.status, 'running');
  store.close();
});

test('latest checkpoint is returned for resume (scenario: Resume from latest checkpoint)', () => {
  const { store, setNow } = setup();
  const a = store.acquireLease({ taskId: 't1', owner: 'workerA', ttlMs: 1000 });
  assert.ok(a);
  store.saveCheckpoint({ taskId: 't1', owner: 'workerA', token: a.token, attempt: 1, state: { n: 1 } });
  setNow(3000);
  const b = store.acquireLease({ taskId: 't1', owner: 'workerB', ttlMs: 60000 });
  assert.ok(b);
  store.saveCheckpoint({ taskId: 't1', owner: 'workerB', token: b.token, attempt: 2, state: { n: 2 } });
  const latest = store.latestCheckpoint('t1');
  assert.deepEqual(latest?.state, { n: 2 });
  assert.equal(latest?.attempt, 2);
  store.close();
});

test('stale token checkpoint is refused, counted and recorded (scenarios: Stale token write refusal, Refusal is counted)', () => {
  const { store } = setup();
  const a = store.acquireLease({ taskId: 't1', owner: 'workerA', ttlMs: 60000 });
  assert.ok(a);
  assert.equal(store.refusedWriteCount(), 0);
  assert.throws(
    () => store.saveCheckpoint({ taskId: 't1', owner: 'workerA', token: 99, attempt: 1, state: {} }),
    /stale fencing token/,
  );
  assert.equal(store.refusedWriteCount(), 1);
  assert.equal(store.latestCheckpoint('t1'), null);
  const events = store.listEvents({ projectId: 'p1' });
  assert.equal(events.length, 1);
  assert.equal(events[0]?.kind, 'stale-writer');
  assert.equal(events[0]?.taskId, 't1');
  const payload = events[0]?.payload as { attemptedToken?: number; currentToken?: number };
  assert.equal(payload.attemptedToken, 99);
  assert.equal(payload.currentToken, a.token);
  store.close();
});

test('released lease cannot checkpoint (scenario: Released or expired lease cannot write)', () => {
  const { store } = setup();
  const a = store.acquireLease({ taskId: 't1', owner: 'workerA', ttlMs: 60000 });
  assert.ok(a);
  store.releaseLease('t1', 'workerA', a.token);
  assert.throws(
    () => store.saveCheckpoint({ taskId: 't1', owner: 'workerA', token: a.token, attempt: 1, state: {} }),
    /stale fencing token/,
  );
  store.close();
});

test('expired lease cannot checkpoint (scenario: Released or expired lease cannot write)', () => {
  const { store, setNow } = setup();
  const a = store.acquireLease({ taskId: 't1', owner: 'workerA', ttlMs: 1000 });
  assert.ok(a);
  setNow(5000);
  assert.throws(
    () => store.saveCheckpoint({ taskId: 't1', owner: 'workerA', token: a.token, attempt: 1, state: {} }),
    /stale fencing token/,
  );
  store.close();
});

test('current token passes the guard (scenario: Current token passes the guard)', () => {
  const { store } = setup();
  const a = store.acquireLease({ taskId: 't1', owner: 'workerA', ttlMs: 60000 });
  assert.ok(a);
  assert.equal(store.refusedWriteCount(), 0);
  store.assertFenced('t1', 'workerA', a.token);
  assert.equal(store.refusedWriteCount(), 0);
  assert.equal(store.listEvents({ projectId: 'p1' }).length, 0);
  store.close();
});
