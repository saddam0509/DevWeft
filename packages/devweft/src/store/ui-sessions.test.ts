import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { openStore, LATEST_SCHEMA_VERSION } from './index.ts';

const hashOf = (value: string): string => createHash('sha256').update(value).digest('hex');

test('hashed session is stored and found; a different hash is not (scenario: Hashed session is stored and found)', () => {
  const store = openStore(':memory:', { now: () => 1234 });
  const h = hashOf('session-secret-1');
  assert.equal(h.length, 64);
  store.addUiSession(h);
  assert.equal(store.hasUiSession(h), true);
  assert.equal(store.hasUiSession(hashOf('other')), false);
  // Idempotent re-add (bootstrap races): INSERT OR IGNORE semantics.
  store.addUiSession(h);
  assert.equal(store.hasUiSession(h), true);
  store.close();
});

test('non-hash session key is refused (scenario: Non-hash session key is refused)', () => {
  const store = openStore(':memory:');
  // A raw session id is 43-char base64url; an uppercase hash is not the stored shape either.
  assert.throws(() => store.addUiSession('raw-session-id-value-abcdefghijklmnop'), /64-character/);
  assert.throws(() => store.addUiSession(hashOf('x').toUpperCase()), /64-character/);
  assert.throws(() => store.addUiSession(''), /64-character/);
  assert.equal(store.hasUiSession('raw-session-id-value-abcdefghijklmnop'), false);
  store.close();
});

test('UI session survives reopen (scenario: UI session survives reopen)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-store-uisess-'));
  try {
    const file = join(dir, 'devweft.db');
    const h = hashOf('session-secret-survive');
    const first = openStore(file);
    first.addUiSession(h);
    first.close();
    const second = openStore(file);
    assert.equal(second.hasUiSession(h), true);
    second.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('migration 2 creates ui_sessions (scenario: Fresh database migrates to the latest version)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-store-mig2-'));
  try {
    // M1-12 added migration 3 (attempt identity); M2-06 added migration 6
    // (leadership tables, applied after the reserved 4/5). v2 still creates ui_sessions.
    assert.equal(LATEST_SCHEMA_VERSION, 6);
    const file = join(dir, 'devweft.db');
    const store = openStore(file);
    assert.equal(store.schemaVersion(), 6);
    store.close();
    const raw = new DatabaseSync(file, { readOnly: true });
    try {
      const versions = raw.prepare('SELECT version FROM schema_version ORDER BY version').all().map((r) => r.version);
      assert.deepEqual(versions, [1, 2, 3, 4, 5, 6]);
      assert.equal(raw.prepare('PRAGMA user_version').get()?.user_version, 6);
      const tables = raw.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all().map((r) => r.name);
      assert.ok(tables.includes('ui_sessions'), 'missing table ui_sessions');
      assert.ok(tables.includes('attempts'), 'missing table attempts (migration 3)');
      assert.ok(tables.includes('leadership_leases'), 'missing table leadership_leases (migration 6)');
      assert.ok(tables.includes('leadership_configs'), 'missing table leadership_configs (migration 6)');
    } finally {
      raw.close();
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a version-1 database upgrades in place to 2 on open', () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-store-mig2up-'));
  try {
    const file = join(dir, 'devweft.db');
    const v1 = openStore(file, {
      migrations: [
        {
          version: 1,
          sql: 'CREATE TABLE tasks(id TEXT PRIMARY KEY, project_id TEXT NOT NULL, status TEXT NOT NULL) STRICT;',
        },
      ],
    });
    v1.close();
    const v2 = openStore(file); // shipped migrations: v1 skipped (recorded), v2+ applied
    assert.equal(v2.schemaVersion(), 6);
    v2.close();
    const raw = new DatabaseSync(file, { readOnly: true });
    try {
      const versions = raw.prepare('SELECT version FROM schema_version ORDER BY version').all().map((r) => r.version);
      assert.deepEqual(versions, [1, 2, 3, 4, 5, 6]);
    } finally {
      raw.close();
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
