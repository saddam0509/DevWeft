import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { openStore, LATEST_SCHEMA_VERSION, MIGRATIONS } from './index.ts';

test('migration 4 creates catalogue tables on a fresh database (scenario: Snapshot loaded from the owner-supplied file)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-store-cat-'));
  try {
    const file = join(dir, 'devweft.db');
    assert.ok(LATEST_SCHEMA_VERSION >= 4);
    const store = openStore(file);
    assert.equal(store.schemaVersion(), LATEST_SCHEMA_VERSION);
    store.close();
    const raw = new DatabaseSync(file, { readOnly: true });
    try {
      const versions = raw.prepare('SELECT version FROM schema_version ORDER BY version').all().map((r) => r.version);
      assert.deepEqual(versions, MIGRATIONS.map((m) => m.version) /* R-U02b review: v17 gap until R-U03b lands */);
      const tables = raw.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all().map((r) => r.name);
      for (const t of ['catalogue_snapshot', 'overlay', 'catalogue_meta']) {
        assert.ok(tables.includes(t), `missing table ${t}`);
      }
    } finally {
      raw.close();
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('snapshot rows round-trip and replace atomically (scenario: Snapshot loaded from the owner-supplied file)', () => {
  const store = openStore(':memory:', { now: () => 1000 });
  assert.deepEqual(store.listCatalogueSnapshot(), []);
  assert.equal(store.catalogueSnapshotAt(), null);
  store.replaceCatalogueSnapshot([
    { provider: 'acme', model: 'm1', entry: { cost: { input: 0, output: 0 }, tool_call: true } },
    { provider: 'acme', model: 'm2', entry: { tool_call: false } },
  ], 1000);
  const rows = store.listCatalogueSnapshot();
  assert.equal(rows.length, 2);
  assert.equal(rows[0]?.provider, 'acme');
  assert.deepEqual(rows[0]?.entry, { cost: { input: 0, output: 0 }, tool_call: true });
  assert.equal(store.catalogueSnapshotAt(), 1000);
  // Replace swaps the whole set; stale providers disappear.
  store.replaceCatalogueSnapshot([{ provider: 'globex', model: 'g1', entry: {} }], 2000);
  assert.deepEqual(store.listCatalogueSnapshot().map((r) => `${r.provider}/${r.model}`), ['globex/g1']);
  assert.equal(store.catalogueSnapshotAt(), 2000);
  store.close();
});

test('overlay rows round-trip with provider-wide row (scenario: Free tier with no training statement)', () => {
  const store = openStore(':memory:', { now: () => 1000 });
  store.replaceOverlayRows([
    { provider: 'globex', model: null, access: 'free-tier', source: 'local', verifiedBy: 'owner' },
    { provider: 'globex', model: 'g1', access: 'api-key', trainsOnPrompts: true, tosSummary: 'summary', tosSource: 'https://example.test/tos', lastVerified: '2026-01-01', source: 'local', verifiedBy: 'owner' },
  ]);
  const rows = store.listOverlayRows();
  assert.equal(rows.length, 2);
  const wide = rows.find((r) => r.model === null);
  assert.equal(wide?.access, 'free-tier');
  assert.equal(wide?.trainsOnPrompts, undefined);
  const specific = rows.find((r) => r.model === 'g1');
  assert.equal(specific?.trainsOnPrompts, true);
  assert.equal(specific?.tosSource, 'https://example.test/tos');
  store.close();
});

test('refresh outcome meta round-trips (scenario: Refresh failure preserves the previous snapshot)', () => {
  const store = openStore(':memory:', { now: () => 1000 });
  assert.equal(store.catalogueMeta('last_refresh'), null);
  store.setCatalogueMeta('last_refresh', 'refresh_failure');
  assert.equal(store.catalogueMeta('last_refresh'), 'refresh_failure');
  store.setCatalogueMeta('last_refresh', 'ok');
  assert.equal(store.catalogueMeta('last_refresh'), 'ok');
  store.close();
});

test('a version-3 database upgrades in place to 4 on open', () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-store-catup-'));
  try {
    const file = join(dir, 'devweft.db');
    const v3 = openStore(file, {
      migrations: [
        // ops-continuous-scheduler migration 15 ALTERs `tasks`, so the
        // fixture must carry the real v1 table (as evidence/leadership do).
        { version: 1, sql: 'CREATE TABLE tasks(id TEXT PRIMARY KEY, project_id TEXT NOT NULL, status TEXT NOT NULL) STRICT;' },
        { version: 2, sql: 'CREATE TABLE t2(id INTEGER PRIMARY KEY) STRICT;' },
        // Real v3 shape: migration 19 ALTERs `attempts` (R-U02b), so the
        // fixture table must exist under its real name (as evidence/leadership do).
        { version: 3, sql: 'CREATE TABLE attempts(id INTEGER PRIMARY KEY, task_id TEXT NOT NULL, project_id TEXT NOT NULL, owner TEXT NOT NULL, token INTEGER NOT NULL, attempt INTEGER NOT NULL, pid INTEGER, start_ticks INTEGER, boot_id TEXT, recorded_at INTEGER NOT NULL, UNIQUE(task_id, token)) STRICT;' },
      ],
    });
    v3.close();
    const v4 = openStore(file);
    assert.equal(v4.schemaVersion(), LATEST_SCHEMA_VERSION);
    v4.close();
    const raw = new DatabaseSync(file, { readOnly: true });
    try {
      const versions = raw.prepare('SELECT version FROM schema_version ORDER BY version').all().map((r) => r.version);
      assert.deepEqual(versions, MIGRATIONS.map((m) => m.version) /* R-U02b review: v17 gap until R-U03b lands */);
    } finally {
      raw.close();
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
