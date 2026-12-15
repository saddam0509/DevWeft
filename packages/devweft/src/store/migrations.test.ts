import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { openStore, LATEST_SCHEMA_VERSION, MIGRATIONS } from './index.ts';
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
      // Fresh files apply the full shipped chain [1..20]: v17 (R-U03b
      // task-openspec-sync) + v18/v19 (R-U02b provider-and-agent-management)
      // + v20 (R-P04b free-resource-catalogue).
      assert.deepEqual(
        versions.map((r) => r.version),
        MIGRATIONS.map((m) => m.version),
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
      assert.equal(n, MIGRATIONS.length);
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

test('migration 15 persists task eligibility context columns (scenario: Durable scheduler context)', () => {
  const dir = tmpDir();
  try {
    const file = join(dir, 'devweft.db');
    const store: Store = openStore(file);
    assert.equal(store.schemaVersion(), 22);
    assert.equal(LATEST_SCHEMA_VERSION, 22);
    store.insertTask({
      id: 'ctx1',
      projectId: 'p1',
      title: null,
      objective: 'o',
      sourceRequirement: null,
      scopeIn: null,
      scopeOut: null,
      acceptanceCriteria: 'a',
      expectedTests: null,
      dependencies: null,
      selectedSkills: null,
      status: 'draft',
      branch: null,
      baseRef: null,
      costCeiling: null,
      attempt: 0,
      role: 'reviewer',
      minContext: 64000,
      requireReasoning: true,
    });
    const row = store.getTask('ctx1');
    assert.equal(row?.role, 'reviewer');
    assert.equal(row?.minContext, 64000);
    assert.equal(row?.requireReasoning, true);
    // Migration 17 (R-U03b): pre-link rows read back standalone.
    assert.equal(row?.changeName, null);
    assert.equal(row?.specItemId, null);
    // Defaults for rows written without context: the v15 defaults backfill.
    store.insertTask({
      id: 'ctx2',
      projectId: 'p1',
      title: null,
      objective: 'o',
      sourceRequirement: null,
      scopeIn: null,
      scopeOut: null,
      acceptanceCriteria: 'a',
      expectedTests: null,
      dependencies: null,
      selectedSkills: null,
      status: 'draft',
      branch: null,
      baseRef: null,
      costCeiling: null,
      attempt: 0,
    });
    const plain = store.getTask('ctx2');
    assert.equal(plain?.changeName, null, 'rows written without a link stay standalone');
    assert.equal(plain?.role, 'worker');
    assert.equal(plain?.minContext, null);
    assert.equal(plain?.requireReasoning, null);
    store.close();

    // Forward-only (ADR-017): a v14 file opens, migrates to 15, and rows
    // written before the migration read back with today's defaults.
    const oldFile = join(dir, 'old.db');
    const raw = new DatabaseSync(oldFile);
    raw.exec(`CREATE TABLE schema_version(version INTEGER PRIMARY KEY, applied_at INTEGER NOT NULL) STRICT; INSERT INTO schema_version VALUES (1, 0); PRAGMA user_version = 1;`);
    raw.exec('CREATE TABLE tasks (id TEXT PRIMARY KEY, project_id TEXT NOT NULL, title TEXT, objective TEXT, source_requirement TEXT, scope_in TEXT, scope_out TEXT, acceptance_criteria TEXT, expected_tests TEXT, dependencies_json TEXT, selected_skills_json TEXT, status TEXT NOT NULL, branch TEXT, base_ref TEXT, cost_ceiling_json TEXT, attempt INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL) STRICT;');
    raw.prepare('INSERT INTO tasks(id, project_id, objective, acceptance_criteria, status, attempt, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run('old1', 'p1', 'o', 'a', 'draft', 0, 1, 1);
    raw.close();
    const upgraded = openStore(oldFile);
    assert.equal(upgraded.schemaVersion(), 22);
    assert.equal(upgraded.getTask('old1')?.role, 'worker', 'pre-migration rows backfill the worker default');
    assert.equal(upgraded.getTask('old1')?.minContext, null);
    // Migration 17: pre-link rows read back as standalone (null link).
    assert.equal(upgraded.getTask('old1')?.changeName, null);
    assert.equal(upgraded.getTask('old1')?.specItemId, null);
    upgraded.close();

    // A newer-than-known database is still refused after v15.
    const newerFile = join(dir, 'newer.db');
    const newer = new DatabaseSync(newerFile);
    newer.exec('CREATE TABLE schema_version(version INTEGER PRIMARY KEY, applied_at INTEGER NOT NULL) STRICT; INSERT INTO schema_version VALUES (99, 0);');
    newer.close();
    assert.throws(() => openStore(newerFile), /newer/);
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
