import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openStore } from './index.ts';

function setup(nowStart = 1000) {
  let now = nowStart;
  const store = openStore(':memory:', { now: () => now });
  store.insertTask({ id: 't1', projectId: 'p1', status: 'ready' });
  return {
    store,
    setNow: (v: number) => {
      now = v;
    },
  };
}

test('acquire grants a lease with token 1 (scenario: Tokens increase across a task leases)', () => {
  const { store } = setup();
  const lease = store.acquireLease({ taskId: 't1', owner: 'workerA', ttlMs: 5000 });
  assert.ok(lease);
  assert.equal(lease.token, 1);
  assert.equal(lease.owner, 'workerA');
  assert.equal(lease.projectId, 'p1');
  assert.equal(lease.expiry, 6000);
  store.close();
});

test('acquire is compare-and-set while a live lease exists (scenario: Acquire is compare-and-set)', () => {
  const { store } = setup();
  const a = store.acquireLease({ taskId: 't1', owner: 'workerA', ttlMs: 5000 });
  const blocked = store.acquireLease({ taskId: 't1', owner: 'workerB', ttlMs: 5000 });
  assert.ok(a);
  assert.equal(blocked, null);
  assert.equal(store.currentLease('t1')?.token, a.token);
  store.close();
});

test('tokens strictly increase across leases (scenario: Tokens increase across a task leases)', () => {
  const { store, setNow } = setup();
  const a = store.acquireLease({ taskId: 't1', owner: 'workerA', ttlMs: 1000 });
  assert.equal(a?.token, 1);
  assert.equal(store.releaseLease('t1', 'workerA', 1), true);
  const b = store.acquireLease({ taskId: 't1', owner: 'workerB', ttlMs: 1000 });
  assert.equal(b?.token, 2);
  setNow(5000); // b expired at 2000
  const c = store.acquireLease({ taskId: 't1', owner: 'workerB', ttlMs: 1000 });
  assert.equal(c?.token, 3);
  store.close();
});

test('same owner re-leasing after expiry fences the old attempt by token (ported from sqlite_gate.mjs)', () => {
  const { store, setNow } = setup();
  const a = store.acquireLease({ taskId: 't1', owner: 'workerA', ttlMs: 1000 });
  assert.equal(a?.token, 1);
  setNow(2500);
  const a2 = store.acquireLease({ taskId: 't1', owner: 'workerA', ttlMs: 1000 });
  assert.equal(a2?.token, 2);
  // Old attempt (token 1) is fenced even though the owner id matches.
  assert.throws(() => store.assertFenced('t1', 'workerA', 1), /stale fencing token/);
  store.assertFenced('t1', 'workerA', 2);
  store.close();
});

test('renewal extends expiry and keeps the token (scenario: Lease renewal extends expiry)', () => {
  const { store, setNow } = setup();
  const a = store.acquireLease({ taskId: 't1', owner: 'workerA', ttlMs: 1000 });
  assert.ok(a);
  setNow(1500);
  const renewed = store.renewLease('t1', 'workerA', a.token, 1000);
  assert.equal(renewed?.token, a.token);
  assert.equal(renewed?.expiry, 2500);
  assert.equal(renewed?.renewedAt, 1500);
  store.close();
});

test('renew with a stale token is refused (scenario: Renew with a stale token is refused)', () => {
  const { store } = setup();
  store.acquireLease({ taskId: 't1', owner: 'workerA', ttlMs: 5000 });
  assert.equal(store.renewLease('t1', 'workerA', 99, 5000), null);
  assert.equal(store.currentLease('t1')?.expiry, 6000);
  store.close();
});

test('renew by a different owner is refused', () => {
  const { store } = setup();
  store.acquireLease({ taskId: 't1', owner: 'workerA', ttlMs: 5000 });
  assert.equal(store.renewLease('t1', 'workerB', 1, 5000), null);
  store.close();
});

test('release requires the current token and owner', () => {
  const { store } = setup();
  store.acquireLease({ taskId: 't1', owner: 'workerA', ttlMs: 5000 });
  assert.equal(store.releaseLease('t1', 'workerB', 1), false);
  assert.equal(store.releaseLease('t1', 'workerA', 99), false);
  assert.equal(store.releaseLease('t1', 'workerA', 1), true);
  assert.equal(store.currentLease('t1'), null);
  store.close();
});

test('acquire on a missing task throws (foreign key)', () => {
  const { store } = setup();
  assert.throws(() => store.acquireLease({ taskId: 'nope', owner: 'workerA', ttlMs: 5000 }), /FOREIGN KEY/);
  store.close();
});
