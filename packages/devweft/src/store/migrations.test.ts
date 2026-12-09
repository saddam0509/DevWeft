import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { openStore, LATEST_SCHEMA_VERSION } from './index.ts';
import type { Store } from './index.ts';

function tmpDir(): string {
  return mkdtempSync(join(tmpdir(), 'devweft-store-mig-'));
}

function cleanup(dir: string): void {
  rmSync(dir, { recursive: true, force: true });
}

test('fresh database migrates to the latest version (scenario: Fresh database migrates to the latest version)', () => {
  const dir = tmpDir();
  try {
    const file = join(dir, 'devweft.db');
    const store: Store = openStore(file);
    assert.equal(store.schemaVersion(), LATEST_SCHEMA_VERSION);
    const raw = new DatabaseSync(file, { readOnly: true });
    try {
      const versions = raw.prepare('SELECT version FROM schema_version ORDER BY version').all();
      // Fresh files apply the full shipped chain [1, 2] (M1-04b added version 2).
      assert.deepEqual(
        versions.map((r) => r.version),
        Array.from({ length: LATEST_SCHEMA_VERSION }, (_, i) => i + 1),
      );
      assert.equal(raw.prepare('PRAGMA user_version').get()?.user_version, LATEST_SCHEMA_VERSION);
      const tables = raw
        .prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")
        .all()
        .map((r) => r.name);
      for (const t of ['tasks', 'task_deps', 'leases', 'checkpoints', 'reviews', 'integrations', 'events', 'schema_version', 'ui_sessions']) {
        assert.ok(tables.includes(t), `missing table ${t}`);
      }
    } finally {
      raw.close();
    }
    store.close();
  } finally {
    cleanup(dir);
  }
});

test('reopening an up-to-date database is a no-op (scenario: Reopening an up-to-date database is a no-op)', () => {
  const dir = tmpDir();
  try {
    const file = join(dir, 'devweft.db');
    openStore(file).close();
    const store = openStore(file);
    assert.equal(store.schemaVersion(), LATEST_SCHEMA_VERSION);
    const raw = new DatabaseSync(file, { readOnly: true });
    try {
      const n = raw.prepare('SELECT count(*) n FROM schema_version').get()?.n;
      assert.equal(n, LATEST_SCHEMA_VERSION);
    } finally {
      raw.close();
    }
    store.close();
  } finally {
    cleanup(dir);
  }
});

test('newer database is refused (scenario: Newer database is refused)', () => {
  const dir = tmpDir();
  try {
    const file = join(dir, 'devweft.db');
    const raw = new DatabaseSync(file);
    raw.exec('CREATE TABLE schema_version(version INTEGER PRIMARY KEY, applied_at INTEGER NOT NULL) STRICT; INSERT INTO schema_version VALUES (99, 0);');
    raw.close();
    assert.throws(() => openStore(file), /newer/);
  } finally {
    cleanup(dir);
  }
});

test('a failed migration leaves the previous version (scenario: A failed migration leaves the previous version)', () => {
  const dir = tmpDir();
  try {
    const file = join(dir, 'devweft.db');
    assert.throws(
      () =>
        openStore(file, {
          migrations: [
            { version: 1, sql: 'CREATE TABLE t1(id INTEGER PRIMARY KEY) STRICT;' },
            { version: 2, sql: 'CREATE TABLE t2(id INTEGER PRIMARY KEY) STRICT; INSERT INTO missing_table VALUES (1);' },
          ],
        }),
      /migration 2 failed/,
    );
    const raw = new DatabaseSync(file, { readOnly: true });
    try {
      const versions = raw.prepare('SELECT version FROM schema_version ORDER BY version').all().map((r) => r.version);
      assert.deepEqual(versions, [1]);
    } finally {
      raw.close();
    }
  } finally {
    cleanup(dir);
  }
});
