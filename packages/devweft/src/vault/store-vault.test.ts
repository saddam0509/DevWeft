// M9-02 store migration 14 (ADR-041 decision 2): `vault_keys` metadata
// rows only — the secret value never enters the database. Schema version
// is asserted via `LATEST_SCHEMA_VERSION`, never a pinned literal.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { LATEST_SCHEMA_VERSION, openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';

function withStore(fn: (store: Store) => void): void {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-vault-store-'));
  const store = openStore(join(dir, 'store.db'));
  try {
    fn(store);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
}

test('fresh store is at LATEST_SCHEMA_VERSION and starts with no vault keys', () => {
  withStore((store) => {
    assert.equal(store.schemaVersion(), LATEST_SCHEMA_VERSION);
    assert.deepEqual(store.listVaultKeys(), []);
  });
});

test('insert/get/list round-trips a metadata row (fingerprint only)', () => {
  withStore((store) => {
    const row = store.insertVaultKey({
      id: 'key-1',
      provider: 'openai',
      label: 'main key',
      account: 'team@example.com',
      fingerprint: '…a9F2',
      expiresAt: 2_000_000_000_000,
    });
    assert.equal(row.id, 'key-1');
    assert.equal(row.provider, 'openai');
    assert.equal(row.account, 'team@example.com');
    assert.equal(row.fingerprint, '…a9F2');
    assert.equal(row.lastUsedAt, null);
    assert.equal(row.lastVerifiedAt, null);
    assert.equal(row.lastVerifiedOk, null);
    assert.deepEqual(row.usedBy, []);
    assert.deepEqual(store.getVaultKey('key-1'), row);
    assert.equal(store.getVaultKey('key-absent'), null);
    assert.equal(store.listVaultKeys().length, 1);
  });
});

test('insertVaultKey refuses blank fields and duplicate ids', () => {
  withStore((store) => {
    assert.throws(
      () => store.insertVaultKey({ id: '', provider: 'p', label: 'l', fingerprint: '…1234' }),
      /id is required/,
    );
    assert.throws(
      () => store.insertVaultKey({ id: 'k', provider: ' ', label: 'l', fingerprint: '…1234' }),
      /provider is required/,
    );
    store.insertVaultKey({ id: 'key-1', provider: 'p', label: 'l', fingerprint: '…1234' });
    assert.throws(
      () => store.insertVaultKey({ id: 'key-1', provider: 'p', label: 'l', fingerprint: '…1234' }),
      /duplicate vault key/,
    );
    assert.equal(store.listVaultKeys().length, 1);
  });
});

test('updateVaultKey patches fingerprint/times/usedBy and refuses unknown ids', () => {
  withStore((store) => {
    store.insertVaultKey({ id: 'key-1', provider: 'p', label: 'l', fingerprint: '…1234' });
    const updated = store.updateVaultKey('key-1', {
      fingerprint: '…9Zz8',
      lastVerifiedAt: 123_456,
      lastVerifiedOk: true,
      remindAt: 654_321,
      usedBy: ['role:worker'],
    });
    assert.equal(updated.fingerprint, '…9Zz8');
    assert.equal(updated.lastVerifiedAt, 123_456);
    assert.equal(updated.lastVerifiedOk, true);
    assert.equal(updated.remindAt, 654_321);
    assert.deepEqual(updated.usedBy, ['role:worker']);
    // Omitted fields keep their values.
    const again = store.updateVaultKey('key-1', { lastVerifiedOk: null });
    assert.equal(again.lastVerifiedOk, null);
    assert.equal(again.fingerprint, '…9Zz8');
    assert.throws(() => store.updateVaultKey('key-absent', { fingerprint: '…0000' }), /unknown vault key/);
  });
});

test('deleteVaultKey removes the row exactly once', () => {
  withStore((store) => {
    store.insertVaultKey({ id: 'key-1', provider: 'p', label: 'l', fingerprint: '…1234' });
    assert.equal(store.deleteVaultKey('key-1'), true);
    assert.equal(store.getVaultKey('key-1'), null);
    assert.equal(store.deleteVaultKey('key-1'), false);
  });
});
