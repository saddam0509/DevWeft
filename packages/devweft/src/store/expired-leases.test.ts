import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from './index.ts';

function setup(nowStart = 1000) {
  let now = nowStart;
  const store = openStore(':memory:', { now: () => now });
  store.insertTask({ id: 't1', projectId: 'p1', status: 'leased' });
  store.insertTask({ id: 't2', projectId: 'p2', status: 'leased' });
  return {
    store,
    setNow: (v: number) => {
      now = v;
    },
  };
}

test('expired leases are returned after reopen; live leases are not (scenario: Expired leases are returned after reopen)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-store-expired-'));
  try {
    const file = join(dir, 'devweft.db');
    let now = 1000;
    const first = openStore(file, { now: () => now });
    first.insertTask({ id: 't1', projectId: 'p1', status: 'leased' });
    first.insertTask({ id: 't2', projectId: 'p1', status: 'leased' });
    const short = first.acquireLease({ taskId: 't1', owner: 'workerA', ttlMs: 1000 }); // expiry 2000
    const long = first.acquireLease({ taskId: 't2', owner: 'workerB', ttlMs: 60000 }); // expiry 61000
    assert.ok(short && long);
    first.close();

    now = 5000; // t1 expired, t2 still live
    const second = openStore(file, { now: () => now });
    const expired = second.listExpiredLeases();
    assert.deepEqual(expired.map((l) => l.taskId), ['t1']);
    assert.equal(expired[0]?.token, short.token);
    assert.equal(expired[0]?.owner, 'workerA');
    assert.equal(second.currentLease('t1'), null);
    assert.ok(second.currentLease('t2'));
    second.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('expired-lease list filters by project (scenario: Expired-lease list filters by project)', () => {
  const { store, setNow } = setup();
  const a = store.acquireLease({ taskId: 't1', owner: 'workerA', ttlMs: 1000 });
  const b = store.acquireLease({ taskId: 't2', owner: 'workerB', ttlMs: 1000 });
  assert.ok(a && b);
  setNow(5000);
  assert.deepEqual(store.listExpiredLeases({ projectId: 'p1' }).map((l) => l.taskId), ['t1']);
  assert.deepEqual(store.listExpiredLeases({ projectId: 'p2' }).map((l) => l.taskId), ['t2']);
  assert.equal(store.listExpiredLeases().length, 2);
  store.close();
});

test('explicit now overrides the store clock for the expired read', () => {
  const { store } = setup();
  const a = store.acquireLease({ taskId: 't1', owner: 'workerA', ttlMs: 1000 }); // expiry 2000
  assert.ok(a);
  assert.equal(store.listExpiredLeases({ now: 1500 }).length, 0);
  assert.deepEqual(store.listExpiredLeases({ now: 2000 }).map((l) => l.token), [a.token]);
  store.close();
});

test('released leases are expired rows (expiry set to now on release)', () => {
  const { store } = setup();
  const a = store.acquireLease({ taskId: 't1', owner: 'workerA', ttlMs: 60000 });
  assert.ok(a);
  assert.equal(store.listExpiredLeases().length, 0);
  assert.equal(store.releaseLease('t1', 'workerA', a.token), true);
  // Release sets expiry = now; the row is at the expiry boundary and reads as expired.
  assert.deepEqual(store.listExpiredLeases().map((l) => l.token), [a.token]);
  store.close();
});

test('a superseded expired token never counts while a newer lease is live', () => {
  let now = 1000;
  const store = openStore(':memory:', { now: () => now });
  store.insertTask({ id: 't1', projectId: 'p1', status: 'leased' });
  const first = store.acquireLease({ taskId: 't1', owner: 'workerA', ttlMs: 1000 }); // expiry 2000
  assert.ok(first);
  now = 3000; // first token expired
  const second = store.acquireLease({ taskId: 't1', owner: 'workerB', ttlMs: 60000 }); // token 2, live
  assert.ok(second && second.token > first.token);
  // The expired token-1 row is history; the task is not expired.
  assert.deepEqual(store.listExpiredLeases(), []);
  now = 100000; // token 2 expires too
  assert.deepEqual(store.listExpiredLeases().map((l) => l.token), [second.token]);
  store.close();
});
