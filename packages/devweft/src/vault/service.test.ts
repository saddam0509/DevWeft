// Vault service (M9-02, ADR-041 decision 2; DW-006): metadata in the
// store, secrets only in the backend; verify through the injected
// connection-test seam (stub = unknown until M9-03); encrypted
// export/import. Fake keys only; no network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { createVaultService, fingerprintOf } from './index.ts';
import type { SecretStore } from './index.ts';
import { VaultError } from './index.ts';

const SECRET = 'sk-fakeServiceSecret...a9F2';
const SECRET2 = 'sk-fakeRotatedSecret...7Zq1';

function memoryBacking(): SecretStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    kind: 'secret-service',
    detail: () => 'fake in-memory backend (tests)',
    locked: () => false,
    put(id, secret) { data.set(id, secret); },
    get(id) { return data.get(id) ?? null; },
    remove(id) { data.delete(id); },
  };
}

function setup(options: { testConnection?: Parameters<typeof createVaultService>[0]['testConnection'] } = {}): {
  store: Store;
  dir: string;
  backing: SecretStore & { data: Map<string, string> };
  svc: ReturnType<typeof createVaultService>;
  cleanup(): void;
} {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-vault-svc-'));
  const store = openStore(join(dir, 'store.db'));
  const backing = memoryBacking();
  const svc = createVaultService({ store, secrets: backing, ...(options.testConnection ? { testConnection: options.testConnection } : {}) });
  return {
    store,
    dir,
    backing,
    svc,
    cleanup() {
      store.close();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

test('addKey stores metadata with fingerprint = last 4 only; secret never in store', () => {
  const { store, svc, cleanup } = setup();
  try {
    const key = svc.addKey({ provider: 'openai', label: 'main key', secret: SECRET });
    assert.equal(key.provider, 'openai');
    assert.equal(key.label, 'main key');
    assert.equal(key.fingerprint, '…a9F2');
    assert.equal(key.fingerprint, fingerprintOf(SECRET));
    assert.equal(key.lastVerifiedOk, null);

    const row = store.getVaultKey(key.id);
    assert.ok(row !== null);
    assert.ok(!JSON.stringify(row).includes(SECRET));
    assert.ok(!JSON.stringify(svc.listKeys()).includes(SECRET));
  } finally {
    cleanup();
  }
});

test('addKey refuses blank provider/label/secret and writes nothing', () => {
  const { svc, backing, cleanup } = setup();
  try {
    assert.throws(() => svc.addKey({ provider: '', label: 'l', secret: SECRET }), VaultError);
    assert.throws(() => svc.addKey({ provider: 'p', label: ' ', secret: SECRET }), VaultError);
    assert.throws(() => svc.addKey({ provider: 'p', label: 'l', secret: '' }), VaultError);
    assert.equal(backing.data.size, 0);
    assert.equal(svc.listKeys().length, 0);
  } finally {
    cleanup();
  }
});

test('status reports the backend kind/detail/locked from the SecretStore', () => {
  const { svc, cleanup } = setup();
  try {
    const status = svc.status();
    assert.equal(status.backend, 'secret-service');
    assert.ok(status.detail.length > 0);
    assert.equal(status.locked, false);
  } finally {
    cleanup();
  }
});

test('verify with the stub seam records unknown, never failure (M9-03 seam)', async () => {
  const { store, svc, cleanup } = setup();
  try {
    const key = svc.addKey({ provider: 'openai', label: 'main', secret: SECRET });
    const outcome = await svc.applyCommand(key.id, { command: 'verify' });
    assert.equal(outcome.result?.ok, null);
    assert.equal(outcome.result?.detail, 'connection test not available yet');
    const row = store.getVaultKey(key.id);
    assert.equal(row?.lastVerifiedOk, null);
    assert.ok(row?.lastVerifiedAt !== null && row?.lastVerifiedAt !== undefined);
  } finally {
    cleanup();
  }
});

test('verify with an injected test records ok and stamps times', async () => {
  const seen: Array<{ provider: string; secret: string }> = [];
  const { store, svc, cleanup } = setup({
    testConnection: (provider, secret) => {
      seen.push({ provider, secret });
      return { ok: true, latencyMs: 42, detail: 'reachable', checkedAt: new Date().toISOString() };
    },
  });
  try {
    const key = svc.addKey({ provider: 'anthropic', label: 'work', secret: SECRET });
    const outcome = await svc.applyCommand(key.id, { command: 'verify' });
    assert.equal(outcome.result?.ok, true);
    assert.deepEqual(seen, [{ provider: 'anthropic', secret: SECRET }]);
    const row = store.getVaultKey(key.id);
    assert.equal(row?.lastVerifiedOk, true);
    assert.ok(row !== null && row.lastVerifiedAt !== null);
    assert.ok(!JSON.stringify(outcome).includes(SECRET));
  } finally {
    cleanup();
  }
});

test('rotate replaces the secret and the fingerprint; old secret gone', async () => {
  const { svc, backing, cleanup } = setup();
  try {
    const key = svc.addKey({ provider: 'openai', label: 'main', secret: SECRET });
    const outcome = await svc.applyCommand(key.id, { command: 'rotate', secret: SECRET2 });
    assert.equal(outcome.key.fingerprint, '…7Zq1');
    assert.equal(backing.get(key.id), SECRET2);
    assert.ok(![...backing.data.values()].includes(SECRET));
  } finally {
    cleanup();
  }
});

test('set-reminder stamps remindAt; missing remindAt is refused', async () => {
  const { store, svc, cleanup } = setup();
  try {
    const key = svc.addKey({ provider: 'openai', label: 'main', secret: SECRET });
    await assert.rejects(() => svc.applyCommand(key.id, { command: 'set-reminder' }), /remindAt/);
    const outcome = await svc.applyCommand(key.id, { command: 'set-reminder', remindAt: 1_900_000_000_000 });
    assert.equal(outcome.key.remindAt, new Date(1_900_000_000_000).toISOString());
    assert.equal(store.getVaultKey(key.id)?.remindAt, 1_900_000_000_000);
  } finally {
    cleanup();
  }
});

test('unknown key id is not-found for commands and false for remove', async () => {
  const { svc, cleanup } = setup();
  try {
    await assert.rejects(
      () => svc.applyCommand('key-absent', { command: 'verify' }),
      (err: unknown) => err instanceof VaultError && err.code === 'not-found',
    );
    assert.equal(svc.removeKey('key-absent'), false);
  } finally {
    cleanup();
  }
});

test('removeKey deletes metadata and the backend secret', () => {
  const { store, svc, backing, cleanup } = setup();
  try {
    const key = svc.addKey({ provider: 'openai', label: 'main', secret: SECRET });
    assert.equal(svc.removeKey(key.id), true);
    assert.equal(store.getVaultKey(key.id), null);
    assert.equal(backing.get(key.id), null);
  } finally {
    cleanup();
  }
});

test('vaultSecrets exposes exact stored secrets for the leak guard only', () => {
  const { svc, cleanup } = setup();
  try {
    svc.addKey({ provider: 'openai', label: 'main', secret: SECRET });
    svc.addKey({ provider: 'github', label: 'ci', secret: SECRET2 });
    const secrets = svc.vaultSecrets();
    assert.equal(secrets.length, 2);
    assert.ok(secrets.includes(SECRET));
    assert.ok(secrets.includes(SECRET2));
  } finally {
    cleanup();
  }
});

test('export/import round-trips a key into a second vault', () => {
  const a = setup();
  const b = setup();
  try {
    const key = a.svc.addKey({ provider: 'openai', label: 'main', account: 'team@example.com', secret: SECRET });
    const bundle = a.svc.exportBundle('export-passphrase');
    assert.ok(!bundle.includes(SECRET), 'exported bundle is ciphertext, never plaintext');

    const result = b.svc.importBundle(bundle, 'export-passphrase');
    assert.deepEqual(result, { imported: 1, skipped: 0 });
    const imported = b.svc.listKeys();
    assert.equal(imported.length, 1);
    assert.equal(imported[0]?.id, key.id);
    assert.equal(imported[0]?.provider, 'openai');
    assert.equal(imported[0]?.account, 'team@example.com');
    assert.ok(b.svc.vaultSecrets().includes(SECRET));
  } finally {
    a.cleanup();
    b.cleanup();
  }
});

test('import with the wrong passphrase is refused and changes nothing', () => {
  const a = setup();
  const b = setup();
  try {
    a.svc.addKey({ provider: 'openai', label: 'main', secret: SECRET });
    const bundle = a.svc.exportBundle('right-passphrase');
    assert.throws(() => b.svc.importBundle(bundle, 'wrong-passphrase'), /wrong passphrase/);
    assert.equal(b.svc.listKeys().length, 0);
  } finally {
    a.cleanup();
    b.cleanup();
  }
});

test('import skips ids that already exist (vault copy unchanged)', () => {
  const a = setup();
  const b = setup();
  try {
    a.svc.addKey({ provider: 'openai', label: 'main', secret: SECRET });
    const bundle = a.svc.exportBundle('passphrase-x');
    assert.deepEqual(b.svc.importBundle(bundle, 'passphrase-x'), { imported: 1, skipped: 0 });
    assert.deepEqual(b.svc.importBundle(bundle, 'passphrase-x'), { imported: 0, skipped: 1 });
    assert.ok(b.svc.vaultSecrets().includes(SECRET));
  } finally {
    a.cleanup();
    b.cleanup();
  }
});

test('export/import require a passphrase; malformed bundle refused', () => {
  const { svc, cleanup } = setup();
  try {
    assert.throws(() => svc.exportBundle(''), /passphrase/);
    assert.throws(() => svc.exportBundle('   '), /passphrase/);
    assert.throws(() => svc.importBundle('not-a-bundle', 'some-pass'), /wrong passphrase|malformed/);
  } finally {
    cleanup();
  }
});
