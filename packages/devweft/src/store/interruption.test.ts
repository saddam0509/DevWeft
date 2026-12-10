import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore, LATEST_SCHEMA_VERSION } from './index.ts';

// M1-12: fenced mutations check the lease inside the write transaction
// (BEGIN IMMEDIATE; check; write), attempts carry durable process identity,
// and interruption+release is one atomic, idempotent transaction.

function memoryStore() {
  const store = openStore(':memory:', { now: () => 1000 });
  store.insertTask({ id: 't1', projectId: 'p1', status: 'running' });
  return store;
}

test('stale saveCheckpoint is refused inside its transaction and leaves no checkpoint', () => {
  const store = memoryStore();
  const lease = store.acquireLease({ taskId: 't1', owner: 'workerA', ttlMs: 60000 });
  assert.ok(lease);
  assert.throws(
    () => store.saveCheckpoint({ taskId: 't1', owner: 'workerA', token: lease.token + 5, attempt: 1, state: {} }),
    /stale fencing token/,
  );
  assert.equal(store.latestCheckpoint('t1'), null);
  // The refusal is counted; with the fence inside the transaction the refused
  // write rolls back, but the stale-writer event is re-appended after rollback
  // so the durable audit trail survives (living spec: refusal recorded).
  assert.equal(store.refusedWriteCount(), 1);
  assert.equal(store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'stale-writer').length, 1);
  // A standalone guard refusal persists durably too, counted once each.
  assert.throws(() => store.assertFenced('t1', 'workerA', 99), /stale fencing token/);
  assert.equal(store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'stale-writer').length, 2);
  assert.equal(store.refusedWriteCount(), 2);
  store.close();
});

test('a writer that loses the lease mid-transaction cannot commit its fenced write', () => {
  // Two connections to one file: writer A opens a transaction and checks the
  // lease, writer B (via a second store) must not be able to interleave a
  // re-lease, and A's stale write is refused even though the check travelled
  // with the write. The fence is evaluated under BEGIN IMMEDIATE, so B's
  // acquire blocks until A commits/rolls back instead of racing the check.
  const dir = mkdtempSync(join(tmpdir(), 'dw-fence-tx-'));
  try {
    const file = join(dir, 'devweft.db');
    const a = openStore(file, { now: () => 1000 });
    a.insertTask({ id: 't1', projectId: 'p1', status: 'running' });
    const leaseA = a.acquireLease({ taskId: 't1', owner: 'workerA', ttlMs: 60000 });
    assert.ok(leaseA);
    // B takes over by releasing-as-scheduler style takeover: expire A's lease
    // through the clock is not shared, so use the raw connection to confirm
    // A's fenced write after B's re-lease is refused atomically.
    const b = openStore(file, { now: () => 1000 });
    assert.equal(b.releaseLease('t1', 'workerA', leaseA.token), true);
    const leaseB = b.acquireLease({ taskId: 't1', owner: 'workerB', ttlMs: 60000 });
    assert.ok(leaseB);
    // A's late fenced write (old token) must be refused inside the transaction.
    assert.throws(
      () => a.saveCheckpoint({ taskId: 't1', owner: 'workerA', token: leaseA.token, attempt: 1, state: { late: true } }),
      /stale fencing token/,
    );
    assert.equal(a.latestCheckpoint('t1'), null);
    assert.equal(b.currentLease('t1')?.token, leaseB.token);
    a.close();
    b.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('recordAttempt stores pid/start/boot identity and openAttempt reads it back', () => {
  const store = memoryStore();
  const lease = store.acquireLease({ taskId: 't1', owner: 'workerA', ttlMs: 60000 });
  assert.ok(lease);
  store.insertTask({ id: 't2', projectId: 'p1', status: 'leased' });
  const lease2 = store.acquireLease({ taskId: 't2', owner: 'workerA', ttlMs: 60000 });
  assert.ok(lease2);
  const id = store.recordAttempt({
    taskId: 't1', owner: 'workerA', token: lease.token, attempt: 1,
    pid: 4242, startTicks: 123456n, bootId: 'boot-xyz',
  });
  assert.ok(Number.isInteger(id) && id > 0);
  const open = store.openAttempt('t1');
  assert.ok(open);
  assert.equal(open.pid, 4242);
  assert.equal(open.startTicks, 123456n);
  assert.equal(open.bootId, 'boot-xyz');
  assert.equal(open.token, lease.token);
  // Attempts are per-lease: t2's live lease has no attempt row yet, so it
  // surfaces with null identity (the legacy/ambiguous shape), never null.
  const t2Att = store.openAttempt('t2');
  assert.ok(t2Att);
  assert.equal(t2Att.taskId, 't2');
  assert.equal(t2Att.pid, null);
  store.close();
});

test('interruption+release is atomic: task ready, lease gone, one event, checkpoint kept', () => {
  const store = memoryStore();
  const lease = store.acquireLease({ taskId: 't1', owner: 'workerA', ttlMs: 60000 });
  assert.ok(lease);
  store.recordAttempt({ taskId: 't1', owner: 'workerA', token: lease.token, attempt: 1, pid: 4242, startTicks: 1n, bootId: 'b1' });
  store.saveCheckpoint({ taskId: 't1', owner: 'workerA', token: lease.token, attempt: 1, state: { n: 1 } });
  store.updateTaskStatus('t1', 'running');

  const first = store.interruptAttempt({
    taskId: 't1', owner: 'workerA', token: lease.token, reason: 'worker-gone',
  });
  assert.equal(first, true);
  assert.equal(store.getTask('t1')?.status, 'ready');
  assert.equal(store.currentLease('t1'), null);
  assert.equal(store.openAttempt('t1'), null);
  assert.deepEqual(store.latestCheckpoint('t1')?.state, { n: 1 });
  const events = store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'attempt-interrupted');
  assert.equal(events.length, 1);
  assert.equal((events[0]?.payload as { token?: number } | undefined)?.token, lease.token);
  store.close();
});

test('interruption is idempotent: a second call records nothing and changes nothing', () => {
  const store = memoryStore();
  const lease = store.acquireLease({ taskId: 't1', owner: 'workerA', ttlMs: 60000 });
  assert.ok(lease);
  store.recordAttempt({ taskId: 't1', owner: 'workerA', token: lease.token, attempt: 1, pid: 4242, startTicks: 1n, bootId: 'b1' });
  store.updateTaskStatus('t1', 'running');
  assert.equal(store.interruptAttempt({ taskId: 't1', owner: 'workerA', token: lease.token, reason: 'worker-gone' }), true);
  // Second restart against the same reconciled attempt: no second event, no
  // second lease disturbance.
  assert.equal(store.interruptAttempt({ taskId: 't1', owner: 'workerA', token: lease.token, reason: 'worker-gone' }), false);
  assert.equal(store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'attempt-interrupted').length, 1);
  // A later acquisition is the only thing that produces a new lease.
  const next = store.acquireLease({ taskId: 't1', owner: 'workerB', ttlMs: 60000 });
  assert.ok(next);
  assert.equal(next.token, lease.token + 1);
  assert.equal(store.currentLease('t1')?.token, next.token);
  store.close();
});

test('migration 3 upgrades a v2-shaped database and backfills attempt identity columns', () => {
  const dir = mkdtempSync(join(tmpdir(), 'dw-mig3-'));
  try {
    const file = join(dir, 'devweft.db');
    const raw = new DatabaseSync(file);
    raw.exec(`
      CREATE TABLE schema_version(version INTEGER PRIMARY KEY, applied_at INTEGER NOT NULL) STRICT;
      INSERT INTO schema_version VALUES (1, 0), (2, 0);
      CREATE TABLE tasks(id TEXT PRIMARY KEY, project_id TEXT NOT NULL, status TEXT NOT NULL, attempt INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL DEFAULT 0) STRICT;
      CREATE TABLE leases(id INTEGER PRIMARY KEY, task_id TEXT NOT NULL, project_id TEXT NOT NULL, owner TEXT NOT NULL, token INTEGER NOT NULL, expiry INTEGER NOT NULL, acquired_at INTEGER NOT NULL, renewed_at INTEGER NOT NULL, UNIQUE(task_id, token)) STRICT;
      CREATE TABLE events(id INTEGER PRIMARY KEY AUTOINCREMENT, project_id TEXT, task_id TEXT, kind TEXT NOT NULL, actor TEXT NOT NULL, payload_json TEXT, created_at INTEGER NOT NULL) STRICT;
      INSERT INTO tasks VALUES ('t1','p1','running',1,0,0);
      INSERT INTO leases(task_id, project_id, owner, token, expiry, acquired_at, renewed_at) VALUES ('t1','p1','workerA',1,9999999999999,0,0);
    `);
    raw.close();
    const store = openStore(file);
    assert.equal(store.schemaVersion(), LATEST_SCHEMA_VERSION);
    // Legacy lease row has NULL identity: openAttempt reports it unreadably.
    const att = store.openAttempt('t1');
    assert.ok(att, 'legacy lease without attempt row still surfaces for reconciliation');
    assert.equal(att.pid, null);
    assert.equal(att.startTicks, null);
    assert.equal(att.bootId, null);
    store.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
