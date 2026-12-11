// Vault model (M10-05, DW-006; ADR-041/018): pure body builders,
// response parsers and copy helpers for the vault page. No fetch, no
// secret ever retained by these helpers.
import { test } from 'node:test';
import assert from 'node:assert/strict';

test('addKeyBody carries provider/label/secret and omits blank account and expires', async () => {
  const mod = await import('../src/vault.ts');
  assert.deepEqual(
    mod.addKeyBody({ provider: 'openai', label: 'main', account: '', secret: 'sk-1', expiresAtIso: '' }),
    { provider: 'openai', label: 'main', secret: 'sk-1' },
  );
  assert.deepEqual(
    mod.addKeyBody({ provider: 'openai', label: 'main', account: 'a@b.c', secret: 'sk-1', expiresAtIso: '2027-01-01' }),
    { provider: 'openai', label: 'main', account: 'a@b.c', secret: 'sk-1', expiresAt: '2027-01-01' },
  );
});

test('verifyKeyBody is exactly the verify command (scenario: Verify sends the key command without a secret)', async () => {
  const mod = await import('../src/vault.ts');
  assert.deepEqual(mod.verifyKeyBody, { command: 'verify' });
});

test('exportBody and importBody carry passphrase (and file) only', async () => {
  const mod = await import('../src/vault.ts');
  assert.deepEqual(mod.exportBody('pw-1'), { passphrase: 'pw-1' });
  assert.deepEqual(mod.importBody('bundle-1', 'pw-1'), { file: 'bundle-1', passphrase: 'pw-1' });
});

test('parseVaultStatus tolerates the contract shape and defaults unknown backends plainly', async () => {
  const mod = await import('../src/vault.ts');
  assert.deepEqual(
    mod.parseVaultStatus({ backend: 'secret-service', detail: 'libsecret ok', locked: false }),
    { backend: 'secret-service', detail: 'libsecret ok', locked: false },
  );
  const fallback = mod.parseVaultStatus(null);
  assert.equal(fallback.backend, 'unavailable');
  assert.equal(fallback.locked, false);
});

test('parseVaultKeys returns metadata rows and drops malformed entries', async () => {
  const mod = await import('../src/vault.ts');
  const keys = mod.parseVaultKeys({
    keys: [
      { id: 'k1', provider: 'openai', label: 'main', account: null, fingerprint: '…a9F2', createdAt: '2026-12-01T00:00:00Z', lastUsedAt: null, lastVerifiedAt: null, lastVerifiedOk: null, expiresAt: null, remindAt: null, usedBy: [] },
      { nope: true },
      null,
    ],
  });
  assert.equal(keys.length, 1);
  assert.equal(keys[0]?.fingerprint, '…a9F2');
  assert.equal(keys[0]?.provider, 'openai');
});

test('backendLabel names every contract backend in plain words', async () => {
  const mod = await import('../src/vault.ts');
  assert.match(mod.backendLabel('secret-service'), /Secret Service/);
  assert.match(mod.backendLabel('keychain'), /Keychain/);
  assert.match(mod.backendLabel('dpapi'), /DPAPI/);
  assert.match(mod.backendLabel('encrypted-file'), /Encrypted file/);
  assert.match(mod.backendLabel('unavailable'), /Unavailable/);
});

test('lockedCopy explains the encrypted-file lock with the env var name', async () => {
  const mod = await import('../src/vault.ts');
  assert.match(mod.lockedCopy(), /DEVWEFT_VAULT_PASSPHRASE/);
});

test('vault section is live and has no fixture (scenario: Vault page replaces the placeholder)', async () => {
  const sections = await import('../src/sections.ts');
  const fixtures = await import('../src/fixtures.ts');
  assert.equal(sections.isLiveSection('vault'), true);
  assert.equal(fixtures.sectionFixture('vault'), undefined);
});
