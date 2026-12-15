import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { openStore, LATEST_SCHEMA_VERSION, MIGRATIONS } from './index.ts';
import type { Store } from './index.ts';

const NOW0 = 1_700_000_000_000;

function setup(nowStart = NOW0) {
  let now = nowStart;
  const store = openStore(':memory:', { now: () => now });
  return {
    store,
    setNow: (v: number) => {
      now = v;
    },
  };
}

function tmpFile(): { dir: string; file: string } {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-leadership-'));
  return { dir, file: join(dir, 'devweft.db') };
}

test('migration 6 creates the leadership tables (scenario: Migration 6 creates the leadership tables)', () => {
  const { dir, file } = tmpFile();
  try {
    const store = openStore(file);
    assert.equal(store.schemaVersion(), LATEST_SCHEMA_VERSION);
    store.close();
    const raw = new DatabaseSync(file, { readOnly: true });
    try {
      const versions = raw.prepare('SELECT version FROM schema_version ORDER BY version').all().map((r) => r.version);
      assert.deepEqual(versions, MIGRATIONS.map((m) => m.version) /* R-U02b review: v17 gap until R-U03b lands */);
      assert.equal(raw.prepare('PRAGMA user_version').get()?.user_version, LATEST_SCHEMA_VERSION);
      const tables = raw.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((r) => r.name);
      assert.ok(tables.includes('leadership_leases'), 'missing table leadership_leases');
      assert.ok(tables.includes('leadership_configs'), 'missing table leadership_configs');
    } finally {
      raw.close();
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('leadership rows require project_id (scenario: Leadership rows require project_id)', () => {
  const { store } = setup();
  assert.throws(() => store.setLeadershipConfig({ projectId: '' }), /project_id is required/);
  assert.throws(() => store.acquireLeadershipLease({ projectId: '', holder: 'acme/a', ttlMs: 1000 }), /project_id is required/);
  store.close();
});

test('acquire is compare-and-set with one holder (scenario: Leadership acquire is compare-and-set)', () => {
  const { store } = setup();
  const a = store.acquireLeadershipLease({ projectId: 'p1', holder: 'acme/a', ttlMs: 5000 });
  assert.ok(a);
  assert.equal(a.token, 1);
  assert.equal(a.holder, 'acme/a');
  assert.equal(a.expiry, NOW0 + 5000);
  const blocked = store.acquireLeadershipLease({ projectId: 'p1', holder: 'acme/b', ttlMs: 5000 });
  assert.equal(blocked, null);
  assert.equal(store.currentLeadershipLease('p1')?.token, 1);
  assert.equal(store.currentLeadershipLease('p1')?.holder, 'acme/a');
  store.close();
});

test('tokens strictly increase across acquire, transfer, vacate and re-acquire (scenario: Leadership tokens strictly increase)', () => {
  const { store } = setup();
  const a = store.acquireLeadershipLease({ projectId: 'p1', holder: 'acme/a', ttlMs: 5000 });
  assert.equal(a?.token, 1);
  const b = store.transferLeadershipLease({
    projectId: 'p1', fromHolder: 'acme/a', fromToken: 1, toHolder: 'acme/b', ttlMs: 5000,
  });
  assert.equal(b?.token, 2);
  assert.equal(b?.holder, 'acme/b');
  assert.equal(store.vacateLeadershipLease('p1', 'acme/b', 2), true);
  assert.equal(store.currentLeadershipLease('p1')?.holder, null);
  assert.equal(store.currentLeadershipLease('p1')?.token, 2);
  const c = store.acquireLeadershipLease({ projectId: 'p1', holder: 'acme/c', ttlMs: 5000 });
  assert.equal(c?.token, 3);
  store.close();
});

test('transfer with a stale from-token is refused without change', () => {
  const { store } = setup();
  store.acquireLeadershipLease({ projectId: 'p1', holder: 'acme/a', ttlMs: 5000 });
  const refused = store.transferLeadershipLease({
    projectId: 'p1', fromHolder: 'acme/a', fromToken: 99, toHolder: 'acme/b', ttlMs: 5000,
  });
  assert.equal(refused, null);
  const wrongHolder = store.transferLeadershipLease({
    projectId: 'p1', fromHolder: 'acme/b', fromToken: 1, toHolder: 'acme/b', ttlMs: 5000,
  });
  assert.equal(wrongHolder, null);
  assert.equal(store.currentLeadershipLease('p1')?.holder, 'acme/a');
  assert.equal(store.currentLeadershipLease('p1')?.token, 1);
  store.close();
});

test('renewal extends expiry and keeps the token (scenario: Leadership renewal keeps the token)', () => {
  const { store, setNow } = setup();
  const a = store.acquireLeadershipLease({ projectId: 'p1', holder: 'acme/a', ttlMs: 1000 });
  assert.ok(a);
  setNow(NOW0 + 400);
  const renewed = store.renewLeadershipLease('p1', 'acme/a', a.token, 2000);
  assert.equal(renewed?.token, a.token);
  assert.equal(renewed?.expiry, NOW0 + 2400);
  assert.equal(store.renewLeadershipLease('p1', 'acme/a', 99, 2000), null);
  assert.equal(store.renewLeadershipLease('p1', 'acme/b', a.token, 2000), null);
  store.close();
});

test('expired lease cannot renew and a new acquisition fences the old token', () => {
  const { store, setNow } = setup();
  const a = store.acquireLeadershipLease({ projectId: 'p1', holder: 'acme/a', ttlMs: 1000 });
  assert.ok(a);
  setNow(NOW0 + 5000);
  assert.equal(store.renewLeadershipLease('p1', 'acme/a', a.token, 1000), null);
  const b = store.acquireLeadershipLease({ projectId: 'p1', holder: 'acme/b', ttlMs: 1000 });
  assert.equal(b?.token, 2);
  assert.throws(() => store.assertLeadershipFenced('p1', 'acme/a', 1), /stale fencing token/);
  store.close();
});

test('stale leadership token write is refused and recorded (scenario: Stale leadership token write is refused)', () => {
  const { store } = setup();
  store.acquireLeadershipLease({ projectId: 'p1', holder: 'acme/a', ttlMs: 5000 });
  store.transferLeadershipLease({
    projectId: 'p1', fromHolder: 'acme/a', fromToken: 1, toHolder: 'acme/b', ttlMs: 5000,
  });
  const before = store.refusedWriteCount();
  assert.throws(() => store.assertLeadershipFenced('p1', 'acme/a', 1), /stale fencing token/);
  assert.equal(store.refusedWriteCount(), before + 1);
  const events = store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'stale-writer');
  assert.equal(events.length, 1);
  const payload = events[0]?.payload as { attemptedToken?: number; currentToken?: number; scope?: string };
  assert.equal(payload.attemptedToken, 1);
  assert.equal(payload.currentToken, 2);
  assert.equal(payload.scope, 'leadership');
  assert.equal(store.currentLeadershipLease('p1')?.holder, 'acme/b');
  // The current token passes and counts nothing.
  store.assertLeadershipFenced('p1', 'acme/b', 2);
  assert.equal(store.refusedWriteCount(), before + 1);
  store.close();
});

test('release clears the holder and fences the old token', () => {
  const { store } = setup();
  store.acquireLeadershipLease({ projectId: 'p1', holder: 'acme/a', ttlMs: 5000 });
  assert.equal(store.releaseLeadershipLease('p1', 'acme/b', 1), false);
  assert.equal(store.releaseLeadershipLease('p1', 'acme/a', 1), true);
  assert.equal(store.currentLeadershipLease('p1')?.holder, null);
  const b = store.acquireLeadershipLease({ projectId: 'p1', holder: 'acme/b', ttlMs: 5000 });
  assert.equal(b?.token, 2);
  assert.throws(() => store.assertLeadershipFenced('p1', 'acme/a', 1), /stale fencing token/);
  store.close();
});

test('config upsert validates input and keeps the previous config on refusal', () => {
  const { store } = setup();
  const set = store.setLeadershipConfig({
    projectId: 'p1', candidateIds: ['acme/a', 'acme/b'], minHoldMs: 1000, leaseTtlMs: 2000,
  });
  assert.deepEqual(set.candidateIds, ['acme/a', 'acme/b']);
  assert.equal(set.minHoldMs, 1000);
  assert.throws(
    () => store.setLeadershipConfig({ projectId: 'p1', candidateIds: ['acme/a', 'acme/a'] }),
    /duplicate/,
  );
  assert.throws(() => store.setLeadershipConfig({ projectId: 'p1', minHoldMs: 0 }), /minHoldMs/);
  assert.throws(() => store.setLeadershipConfig({ projectId: 'p1', leaseTtlMs: -1 }), /leaseTtlMs/);
  assert.throws(() => store.setLeadershipConfig({ projectId: 'p1', candidateIds: [] }), /candidateIds/);
  const kept = store.getLeadershipConfig('p1');
  assert.deepEqual(kept?.candidateIds, ['acme/a', 'acme/b']);
  assert.equal(kept?.minHoldMs, 1000);
  // Partial upsert keeps unspecified fields.
  const updated = store.setLeadershipConfig({ projectId: 'p1', minHoldMs: 500 });
  assert.deepEqual(updated.candidateIds, ['acme/a', 'acme/b']);
  assert.equal(updated.minHoldMs, 500);
  assert.equal(updated.leaseTtlMs, 2000);
  store.close();
});

test('configuration survives reopen (scenario: Configuration survives reopen)', () => {
  const { dir, file } = tmpFile();
  try {
    const store = openStore(file);
    store.setLeadershipConfig({
      projectId: 'p1', candidateIds: ['acme/a', 'acme/b'], minHoldMs: 1234, leaseTtlMs: 5678,
    });
    store.acquireLeadershipLease({ projectId: 'p1', holder: 'acme/a', ttlMs: 5000 });
    store.close();
    const reopened: Store = openStore(file);
    const cfg = reopened.getLeadershipConfig('p1');
    assert.deepEqual(cfg?.candidateIds, ['acme/a', 'acme/b']);
    assert.equal(cfg?.minHoldMs, 1234);
    assert.equal(reopened.currentLeadershipLease('p1')?.holder, 'acme/a');
    assert.equal(reopened.currentLeadershipLease('p1')?.token, 1);
    reopened.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a version-3 database upgrades in place to 6 with leadership tables', () => {
  const { dir, file } = tmpFile();
  try {
    const v3 = openStore(file, {
      migrations: [
        { version: 1, sql: 'CREATE TABLE tasks(id TEXT PRIMARY KEY, project_id TEXT NOT NULL, status TEXT NOT NULL) STRICT;' },
        { version: 2, sql: 'CREATE TABLE ui_sessions(id_hash TEXT PRIMARY KEY, created_at INTEGER NOT NULL) STRICT;' },
        { version: 3, sql: 'CREATE TABLE attempts(id INTEGER PRIMARY KEY, task_id TEXT NOT NULL, project_id TEXT NOT NULL, owner TEXT NOT NULL, token INTEGER NOT NULL, attempt INTEGER NOT NULL, pid INTEGER, start_ticks INTEGER, boot_id TEXT, recorded_at INTEGER NOT NULL, UNIQUE(task_id, token)) STRICT;' },
      ],
    });
    assert.equal(v3.schemaVersion(), 3);
    v3.close();
    const store = openStore(file);
    assert.equal(store.schemaVersion(), LATEST_SCHEMA_VERSION);
    assert.equal(store.currentLeadershipLease('p-absent'), null);
    assert.equal(store.getLeadershipConfig('p-absent'), null);
    store.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('renew refuses a non-positive ttl and leaves the lease unchanged', () => {
  const { store } = setup();
  const a = store.acquireLeadershipLease({ projectId: 'p1', holder: 'acme/a', ttlMs: 5000 });
  assert.ok(a);
  for (const ttl of [0, -1, Number.NaN]) {
    assert.throws(() => store.renewLeadershipLease('p1', 'acme/a', a.token, ttl), /ttlMs must be a positive duration/);
  }
  assert.equal(store.currentLeadershipLease('p1')?.expiry, NOW0 + 5000);
  store.close();
});
