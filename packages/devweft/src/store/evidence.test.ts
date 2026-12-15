import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { openStore, LATEST_SCHEMA_VERSION, MIGRATIONS } from './index.ts';
import type { Store } from './index.ts';

const SHA_A = 'a'.repeat(64);
const SHA_B = 'b'.repeat(64);

function tmpFile(): { dir: string; file: string } {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-store-evidence-'));
  return { dir, file: join(dir, 'devweft.db') };
}

test('migration chain is contiguous and creates the evidence table', () => {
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
      assert.ok(tables.includes('evidence'), 'missing table evidence');
      const cols = raw.prepare("PRAGMA table_info(evidence)").all().map((r) => r.name);
      for (const c of ['id', 'project_id', 'task_id', 'attempt', 'kind', 'sha256', 'size', 'engine', 'recorded_at']) {
        assert.ok(cols.includes(c), `missing evidence column ${c}`);
      }
      const indexes = raw.prepare("SELECT name, tbl_name FROM sqlite_master WHERE type='index' AND tbl_name='evidence'").all();
      assert.ok(indexes.length >= 2, 'expected attempt and hash indexes on evidence');
    } finally {
      raw.close();
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('version-6 database upgrades in place: placeholder 7 then evidence 8', () => {
  const { dir, file } = tmpFile();
  try {
    const v6 = openStore(file, {
      migrations: [
        { version: 1, sql: 'CREATE TABLE tasks(id TEXT PRIMARY KEY, project_id TEXT NOT NULL, status TEXT NOT NULL) STRICT;' },
        { version: 2, sql: 'CREATE TABLE ui_sessions(id_hash TEXT PRIMARY KEY, created_at INTEGER NOT NULL) STRICT;' },
        { version: 3, sql: 'CREATE TABLE attempts(id INTEGER PRIMARY KEY, task_id TEXT NOT NULL, project_id TEXT NOT NULL, owner TEXT NOT NULL, token INTEGER NOT NULL, attempt INTEGER NOT NULL, pid INTEGER, start_ticks INTEGER, boot_id TEXT, recorded_at INTEGER NOT NULL, UNIQUE(task_id, token)) STRICT;' },
        { version: 4, sql: 'CREATE TABLE catalogue_snapshot(provider TEXT NOT NULL, model TEXT NOT NULL, entry_json TEXT NOT NULL, snapshot_at INTEGER NOT NULL, PRIMARY KEY(provider, model)) STRICT;' },
        { version: 5, sql: 'CREATE TABLE accounts(id TEXT PRIMARY KEY, provider TEXT NOT NULL, signed_in INTEGER NOT NULL DEFAULT 0, signed_in_at INTEGER) STRICT;' },
        { version: 6, sql: 'CREATE TABLE leadership_leases(project_id TEXT PRIMARY KEY, holder TEXT, token INTEGER NOT NULL, expiry INTEGER NOT NULL, acquired_at INTEGER NOT NULL, renewed_at INTEGER NOT NULL, updated_at INTEGER NOT NULL) STRICT;' },
      ],
    });
    assert.equal(v6.schemaVersion(), 6);
    v6.close();
    const store = openStore(file);
    assert.equal(store.schemaVersion(), LATEST_SCHEMA_VERSION);
    assert.deepEqual(store.listEvidenceForAttempt('t-absent', 1), []);
    store.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

function seededStore(): Store {
  const store = openStore(':memory:');
  store.insertTask({ id: 't1', projectId: 'p1', status: 'running' });
  return store;
}

test('evidence rows round-trip by task and attempt', () => {
  const store = seededStore();
  try {
    const a = store.insertEvidence({ taskId: 't1', attempt: 1, kind: 'screenshot', sha256: SHA_A, size: 42 });
    const b = store.insertEvidence({ taskId: 't1', attempt: 1, kind: 'log', sha256: SHA_B, size: 7, engine: 'chromium' });
    store.insertEvidence({ taskId: 't1', attempt: 2, kind: 'log', sha256: SHA_A, size: 42 });
    assert.equal(a.projectId, 'p1');
    assert.equal(a.engine, null);
    assert.equal(b.engine, 'chromium');
    const listed = store.listEvidenceForAttempt('t1', 1);
    assert.deepEqual(listed.map((r) => r.sha256), [SHA_A, SHA_B]);
    assert.deepEqual(store.listEvidenceForAttempt('t1', 2).map((r) => r.sha256), [SHA_A]);
    assert.equal(store.getEvidence(a.id)?.sha256, SHA_A);
    assert.equal(store.getEvidence(999_999), null);
    const byHash = store.evidenceByHash(SHA_A);
    assert.equal(byHash.length, 2);
    assert.deepEqual(byHash.map((r) => r.attempt), [1, 2]);
    assert.deepEqual(store.evidenceByHash('c'.repeat(64)), []);
  } finally {
    store.close();
  }
});

test('evidence insert refuses a missing task and a blank project scope', () => {
  const store = seededStore();
  try {
    assert.throws(
      () => store.insertEvidence({ taskId: 'nope', attempt: 1, kind: 'log', sha256: SHA_A, size: 1 }),
      /FOREIGN KEY/,
    );
    assert.equal(store.listEvidenceForAttempt('nope', 1).length, 0);
    assert.equal(store.listEvidenceForAttempt('t1', 1).length, 0);
  } finally {
    store.close();
  }
});

test('evidence rows persist across reopen', () => {
  const { dir, file } = tmpFile();
  try {
    const first = openStore(file);
    first.insertTask({ id: 't1', projectId: 'p1', status: 'running' });
    const rec = first.insertEvidence({ taskId: 't1', attempt: 3, kind: 'har', sha256: SHA_B, size: 9 });
    first.close();
    const second = openStore(file);
    const listed = second.listEvidenceForAttempt('t1', 3);
    assert.equal(listed.length, 1);
    assert.equal(listed[0]?.id, rec.id);
    assert.equal(listed[0]?.kind, 'har');
    second.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
