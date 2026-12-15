import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { openStore, LATEST_SCHEMA_VERSION, MIGRATIONS } from './index.ts';
import type { Store } from './index.ts';

function tmpDir(): string {
  return mkdtempSync(join(tmpdir(), 'devweft-store-accounts-'));
}

function cleanup(dir: string): void {
  rmSync(dir, { recursive: true, force: true });
}

test('fresh database migrates to version 5 with accounts and limit_pauses (scenario: Fresh database migrates to the latest version)', () => {
  const dir = tmpDir();
  try {
    const file = join(dir, 'devweft.db');
    const store: Store = openStore(file);
    assert.ok(LATEST_SCHEMA_VERSION >= 5);
    assert.equal(store.schemaVersion(), LATEST_SCHEMA_VERSION);
    store.close();
    const raw = new DatabaseSync(file, { readOnly: true });
    try {
      const versions = raw.prepare('SELECT version FROM schema_version ORDER BY version').all().map((r) => r.version);
      // v4 is M2-01's reserved slot (no-op placeholder in this worktree, design D6).
      assert.deepEqual(versions, MIGRATIONS.map((m) => m.version) /* R-U02b review: v17 gap until R-U03b lands */);
      assert.equal(raw.prepare('PRAGMA user_version').get()?.user_version, LATEST_SCHEMA_VERSION);
      const tables = raw.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((r) => r.name);
      assert.ok(tables.includes('accounts'), 'missing table accounts');
      assert.ok(tables.includes('limit_pauses'), 'missing table limit_pauses');
    } finally {
      raw.close();
    }
  } finally {
    cleanup(dir);
  }
});

test('accounts table holds identity reference and sign-in state only — no credential columns (scenario: Credentials never written to the store)', () => {
  const dir = tmpDir();
  try {
    const file = join(dir, 'devweft.db');
    openStore(file).close();
    const raw = new DatabaseSync(file, { readOnly: true });
    try {
      const accountCols = raw.prepare('PRAGMA table_info(accounts)').all().map((r) => r.name);
      assert.deepEqual([...accountCols].sort(), ['id', 'provider', 'signed_in', 'signed_in_at']);
      const pauseCols = raw.prepare('PRAGMA table_info(limit_pauses)').all().map((r) => r.name);
      assert.deepEqual([...pauseCols].sort(), ['account_id', 'paused_until', 'reset_source']);
      // pausedUntil lives only in limit_pauses, never duplicated in accounts.
      assert.ok(!accountCols.includes('paused_until'), 'accounts must not duplicate paused_until');
    } finally {
      raw.close();
    }
  } finally {
    cleanup(dir);
  }
});

test('account accessors round-trip identity and sign-in state', () => {
  const dir = tmpDir();
  try {
    const store = openStore(join(dir, 'devweft.db'));
    store.upsertAccount({ id: 'acct-1', provider: 'acme' });
    assert.deepEqual(store.getAccount('acct-1'), { id: 'acct-1', provider: 'acme', signedIn: false, signedInAt: null });
    store.setSignedIn('acct-1', true, 1_700_000_000_000);
    assert.deepEqual(store.getAccount('acct-1'), { id: 'acct-1', provider: 'acme', signedIn: true, signedInAt: 1_700_000_000_000 });
    store.setSignedIn('acct-1', false);
    assert.deepEqual(store.getAccount('acct-1'), { id: 'acct-1', provider: 'acme', signedIn: false, signedInAt: null });
    assert.equal(store.getAccount('missing'), null);
    store.close();
  } finally {
    cleanup(dir);
  }
});

test('upsertAccount updates the provider without touching sign-in state; listAccounts filters by provider', () => {
  const dir = tmpDir();
  try {
    const store = openStore(join(dir, 'devweft.db'), { now: () => 42 });
    store.upsertAccount({ id: 'a1', provider: 'acme' });
    store.upsertAccount({ id: 'a2', provider: 'beta' });
    store.setSignedIn('a1', true, 100);
    store.upsertAccount({ id: 'a1', provider: 'acme-renamed' });
    assert.deepEqual(store.getAccount('a1'), { id: 'a1', provider: 'acme-renamed', signedIn: true, signedInAt: 100 });
    assert.deepEqual(store.listAccounts().map((a) => a.id), ['a1', 'a2']);
    assert.deepEqual(store.listAccounts('beta').map((a) => a.id), ['a2']);
    assert.deepEqual(store.listAccounts('nope'), []);
    store.close();
  } finally {
    cleanup(dir);
  }
});

test('limit pause accessors store pause once and clear it', () => {
  const dir = tmpDir();
  try {
    const store = openStore(join(dir, 'devweft.db'));
    store.upsertAccount({ id: 'acct-1', provider: 'acme' });
    assert.equal(store.getLimitPause('acct-1'), null);
    store.setLimitPause({ accountId: 'acct-1', pausedUntil: 1_800_000_000_000, resetSource: 'official-store' });
    assert.deepEqual(store.getLimitPause('acct-1'), { accountId: 'acct-1', pausedUntil: 1_800_000_000_000, resetSource: 'official-store' });
    // A second pause replaces the single stored row (no duplication).
    store.setLimitPause({ accountId: 'acct-1', pausedUntil: 1_900_000_000_000, resetSource: 'documented-endpoint' });
    assert.deepEqual(store.getLimitPause('acct-1'), { accountId: 'acct-1', pausedUntil: 1_900_000_000_000, resetSource: 'documented-endpoint' });
    assert.equal(store.clearLimitPause('acct-1'), true);
    assert.equal(store.getLimitPause('acct-1'), null);
    assert.equal(store.clearLimitPause('acct-1'), false);
    store.close();
  } finally {
    cleanup(dir);
  }
});

test('pause for an unknown account is refused by the foreign key (scenario: Paused account waits for reset)', () => {
  const dir = tmpDir();
  try {
    const store = openStore(join(dir, 'devweft.db'));
    assert.throws(
      () => store.setLimitPause({ accountId: 'ghost', pausedUntil: 1, resetSource: 'official-store' }),
      /FOREIGN KEY/,
    );
    store.close();
  } finally {
    cleanup(dir);
  }
});

test('setSignedIn on an unknown account throws instead of silently creating one', () => {
  const dir = tmpDir();
  try {
    const store = openStore(join(dir, 'devweft.db'));
    assert.throws(() => store.setSignedIn('ghost', true, 1), /not found/);
    assert.equal(store.getAccount('ghost'), null);
    store.close();
  } finally {
    cleanup(dir);
  }
});

test('a version-3 database upgrades in place to 5 on open (placeholder v4 applied)', () => {
  const dir = tmpDir();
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
    const store = openStore(file);
    assert.equal(store.schemaVersion(), LATEST_SCHEMA_VERSION);
    store.upsertAccount({ id: 'acct-1', provider: 'acme' });
    assert.ok(store.getAccount('acct-1'));
    store.close();
  } finally {
    cleanup(dir);
  }
});
