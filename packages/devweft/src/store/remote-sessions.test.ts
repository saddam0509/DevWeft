import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { openStore, LATEST_SCHEMA_VERSION, MIGRATIONS } from './index.ts';

// M7-03 (ADR-027, DW-019): hashed, single-use pairing codes (5 min) and
// hashed remote sessions (12 h) in the durable store, mirroring the
// ui_sessions hash contract (64-char lowercase hex, ADR-018).

const hashOf = (value: string): string => createHash('sha256').update(value).digest('hex');

test('pairing code is stored hashed and found by its hash (scenario: Pairing codes are local, single-use, 5-minute)', () => {
  const store = openStore(':memory:', { now: () => 1000 });
  const codeHash = hashOf('pairing-code-1');
  store.addPairingCode(codeHash, 1000 + 5 * 60_000);
  const row = store.getPairingCode(codeHash);
  assert.ok(row);
  assert.equal(row.codeHash, codeHash);
  assert.equal(row.createdAt, 1000);
  assert.equal(row.expiresAt, 1000 + 5 * 60_000);
  assert.equal(store.getPairingCode(hashOf('other')), null);
  store.close();
});

test('consuming a pairing code is single-use (scenario: Pairing code is single-use)', () => {
  const store = openStore(':memory:', { now: () => 1000 });
  const codeHash = hashOf('pairing-code-once');
  store.addPairingCode(codeHash, 1000 + 5 * 60_000);
  const first = store.consumePairingCode(codeHash);
  assert.ok(first);
  assert.equal(first.codeHash, codeHash);
  // Second presentation finds nothing: the row was deleted by the consume.
  assert.equal(store.consumePairingCode(codeHash), null);
  assert.equal(store.getPairingCode(codeHash), null);
  store.close();
});

test('consuming an unknown pairing code hash returns null and stores nothing', () => {
  const store = openStore(':memory:');
  assert.equal(store.consumePairingCode(hashOf('never-issued')), null);
  store.close();
});

test('non-hash pairing code key is refused (scenario: codes and session tokens stored hashed)', () => {
  const store = openStore(':memory:');
  assert.throws(() => store.addPairingCode('raw-pairing-code-value', 123), /64-character/);
  assert.throws(() => store.addPairingCode(hashOf('x').toUpperCase(), 123), /64-character/);
  assert.throws(() => store.addPairingCode('', 123), /64-character/);
  assert.equal(store.getPairingCode('raw-pairing-code-value'), null);
  assert.equal(store.consumePairingCode('raw-pairing-code-value'), null);
  store.close();
});

test('remote session is stored hashed with scopes and found (scenario: Remote sessions expire after 12 h)', () => {
  const store = openStore(':memory:', { now: () => 2000 });
  const idHash = hashOf('remote-session-1');
  store.addRemoteSession(idHash, { expiresAt: 2000 + 12 * 3_600_000, scopes: ['read', 'approve'] });
  const row = store.getRemoteSession(idHash);
  assert.ok(row);
  assert.equal(row.idHash, idHash);
  assert.equal(row.createdAt, 2000);
  assert.equal(row.expiresAt, 2000 + 12 * 3_600_000);
  assert.deepEqual(row.scopes, ['read', 'approve']);
  assert.equal(store.getRemoteSession(hashOf('other')), null);
  // Listing returns hashed rows, never a plaintext id.
  const listed = store.listRemoteSessions();
  assert.equal(listed.length, 1);
  assert.equal(listed[0]?.idHash, idHash);
  store.close();
});

test('non-hash remote session key is refused on write and tolerated on read', () => {
  const store = openStore(':memory:');
  assert.throws(
    () => store.addRemoteSession('raw-session-id-value', { expiresAt: 1, scopes: ['read'] }),
    /64-character/,
  );
  assert.throws(
    () => store.addRemoteSession(hashOf('x').toUpperCase(), { expiresAt: 1, scopes: ['read'] }),
    /64-character/,
  );
  assert.equal(store.getRemoteSession('raw-session-id-value'), null);
  assert.equal(store.deleteRemoteSession('raw-session-id-value'), false);
  store.close();
});

test('deleting a remote session invalidates it; delete-all reports the count (scenario: Revocation closes live streams)', () => {
  const store = openStore(':memory:', { now: () => 3000 });
  const a = hashOf('remote-a');
  const b = hashOf('remote-b');
  const c = hashOf('remote-c');
  store.addRemoteSession(a, { expiresAt: 3000 + 1000, scopes: ['read', 'approve'] });
  store.addRemoteSession(b, { expiresAt: 3000 + 1000, scopes: ['read'] });
  store.addRemoteSession(c, { expiresAt: 3000 + 1000, scopes: ['read'] });

  assert.equal(store.deleteRemoteSession(a), true);
  assert.equal(store.getRemoteSession(a), null);
  assert.equal(store.deleteRemoteSession(a), false);

  assert.equal(store.deleteAllRemoteSessions(), 2);
  assert.equal(store.listRemoteSessions().length, 0);
  assert.equal(store.deleteAllRemoteSessions(), 0);
  store.close();
});

test('pairing codes and remote sessions survive reopen (scenario: Remote session survives restart until expiry)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-store-remote-'));
  try {
    const file = join(dir, 'devweft.db');
    const codeHash = hashOf('pairing-survive');
    const idHash = hashOf('session-survive');
    const first = openStore(file, { now: () => 4000 });
    first.addPairingCode(codeHash, 4000 + 5 * 60_000);
    first.addRemoteSession(idHash, { expiresAt: 4000 + 12 * 3_600_000, scopes: ['read', 'approve'] });
    first.close();

    const second = openStore(file);
    assert.equal(second.getPairingCode(codeHash)?.expiresAt, 4000 + 5 * 60_000);
    assert.equal(second.getRemoteSession(idHash)?.expiresAt, 4000 + 12 * 3_600_000);
    assert.deepEqual(second.getRemoteSession(idHash)?.scopes, ['read', 'approve']);
    second.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('migration creates pairing_codes and remote_sessions at the latest schema version', () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-store-remotemig-'));
  try {
    const file = join(dir, 'devweft.db');
    const store = openStore(file);
    assert.equal(store.schemaVersion(), LATEST_SCHEMA_VERSION);
    store.close();
    const raw = new DatabaseSync(file, { readOnly: true });
    try {
      const versions = raw.prepare('SELECT version FROM schema_version ORDER BY version').all().map((r) => r.version);
      assert.deepEqual(versions, MIGRATIONS.map((m) => m.version) /* R-U02b review: v17 gap until R-U03b lands */);
      const tables = raw.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all().map((r) => r.name);
      assert.ok(tables.includes('pairing_codes'), 'missing table pairing_codes');
      assert.ok(tables.includes('remote_sessions'), 'missing table remote_sessions');
    } finally {
      raw.close();
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
