// M9-02 vault routes (ADR-041 decision 2; ADR-017/018/033; DW-006/DW-023):
// status + list are read-scope store-backed; add/commands/remove/export/
// import are local-scope and delegate to the injected vault seam. No
// response, error or event may ever echo a vault secret; accepted secrets
// are registered with the shared redactor. Fake secrets only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import http from 'node:http';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { createApiServer, requireBearerToken } from './index.ts';
import type { ApiServer } from './index.ts';
import { createRedactor } from '../log/index.ts';
import { createEncryptedFileStore, createVaultService } from '../vault/index.ts';
import type { SecretStore } from '../vault/index.ts';
import { admit } from './admit.ts';

const SECRET = 'sk-fakeRouteSecret...a9F2';
const ROTATED = 'sk-fakeRotatedRoute...7Zq1';

function memoryBacking(): SecretStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    kind: 'secret-service',
    detail: () => 'fake backend (tests)',
    locked: () => false,
    put(id, secret) { data.set(id, secret); },
    get(id) { return data.get(id) ?? null; },
    remove(id) { data.delete(id); },
  };
}

interface Resp {
  status: number;
  body: string;
  json: Record<string, unknown>;
}

function request(
  port: number,
  method: string,
  path: string,
  options: { token?: string; body?: unknown; rawBody?: string } = {},
): Promise<Resp> {
  return new Promise((resolve, reject) => {
    const bodyText = options.rawBody ?? (options.body !== undefined ? JSON.stringify(options.body) : undefined);
    const headers: Record<string, string> = { host: `127.0.0.1:${port}` };
    if (options.token) headers.authorization = `Bearer ${options.token}`;
    if (bodyText !== undefined) headers['content-type'] = 'application/json';
    const req = http.request({ host: '127.0.0.1', port, method, path, headers }, (res) => {
      let data = '';
      res.on('data', (c: Buffer) => { data += c.toString('utf8'); });
      res.on('end', () => {
        let json: Record<string, unknown> = {};
        try { json = JSON.parse(data) as Record<string, unknown>; } catch { /* keep raw */ }
        resolve({ status: res.statusCode ?? 0, body: data, json });
      });
    });
    req.on('error', reject);
    if (bodyText !== undefined) req.end(bodyText);
    else req.end();
  });
}

async function withVaultServer(
  fn: (ctx: { port: number; token: string; store: Store; backing: SecretStore & { data: Map<string, string> } }) => Promise<void>,
  options: { withVault?: boolean } = {},
): Promise<void> {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-vault-api-'));
  const dbFile = join(dir, 'devweft.db');
  const tokenFile = join(dir, 'config', 'api-token');
  const token = requireBearerToken(tokenFile);
  const redactor = createRedactor();
  const store = openStore(dbFile);
  const backing = memoryBacking();
  const vault = createVaultService({ store, secrets: backing });
  const server: ApiServer = createApiServer({
    store,
    tokenFile,
    redactor,
    devweftVersion: '0.1.0-test',
    ...(options.withVault === false ? {} : { vault }),
  });
  const { port } = await server.listen();
  try {
    await fn({ port, token, store, backing });
  } finally {
    await server.close();
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
}

function assertNoSecret(text: string, secret: string, where: string): void {
  assert.ok(!text.includes(secret), `${where} must never contain the secret`);
}

test('GET /v1/vault/status reports the detected backend (read scope)', async () => {
  await withVaultServer(async ({ port, token }) => {
    const res = await request(port, 'GET', '/v1/vault/status', { token });
    assert.equal(res.status, 200);
    assert.equal(res.json.backend, 'secret-service');
    assert.equal(res.json.locked, false);
    assert.ok(typeof res.json.detail === 'string' && (res.json.detail as string).length > 0);
  });
});

test('POST /v1/vault/keys adds a key; list returns metadata only, never the secret', async () => {
  await withVaultServer(async ({ port, token, backing }) => {
    const added = await request(port, 'POST', '/v1/vault/keys', {
      token,
      body: { provider: 'openai', label: 'main key', account: 'team@example.com', secret: SECRET },
    });
    assert.equal(added.status, 201);
    assertNoSecret(added.body, SECRET, 'add response');
    const key = added.json.key as Record<string, unknown>;
    assert.equal(key.provider, 'openai');
    assert.equal(key.fingerprint, '…a9F2');
    assert.equal(key.account, 'team@example.com');
    // The backend holds the secret; the store holds only the fingerprint.
    assert.equal(backing.get(key.id as string), SECRET);

    const list = await request(port, 'GET', '/v1/vault/keys', { token });
    assert.equal(list.status, 200);
    assertNoSecret(list.body, SECRET, 'list response');
    const keys = list.json.rows as Array<Record<string, unknown>>;
    assert.equal(keys.length, 1);
    assert.equal(keys[0]?.fingerprint, '…a9F2');
  });
});

test('verify command returns the stub result and never the secret', async () => {
  await withVaultServer(async ({ port, token }) => {
    const added = await request(port, 'POST', '/v1/vault/keys', {
      token,
      body: { provider: 'openai', label: 'main', secret: SECRET },
    });
    const id = (added.json.key as Record<string, unknown>).id as string;
    const res = await request(port, 'POST', `/v1/vault/keys/${id}/commands`, {
      token,
      body: { command: 'verify' },
    });
    assert.equal(res.status, 200);
    assertNoSecret(res.body, SECRET, 'verify response');
    const result = res.json.result as Record<string, unknown>;
    assert.equal(result.ok, null);
    assert.equal(result.detail, 'connection test not available yet');
    const key = res.json.key as Record<string, unknown>;
    assert.equal(key.lastVerifiedOk, null);
  });
});

test('rotate command replaces the secret; old secret never echoed', async () => {
  await withVaultServer(async ({ port, token, backing }) => {
    const added = await request(port, 'POST', '/v1/vault/keys', {
      token,
      body: { provider: 'openai', label: 'main', secret: SECRET },
    });
    const id = (added.json.key as Record<string, unknown>).id as string;
    const res = await request(port, 'POST', `/v1/vault/keys/${id}/commands`, {
      token,
      body: { command: 'rotate', secret: ROTATED },
    });
    assert.equal(res.status, 200);
    assertNoSecret(res.body, SECRET, 'rotate response');
    assertNoSecret(res.body, ROTATED, 'rotate response');
    assert.equal((res.json.key as Record<string, unknown>).fingerprint, '…7Zq1');
    assert.equal(backing.get(id), ROTATED);
  });
});

test('unknown command and unknown key are refused without echoing secrets', async () => {
  await withVaultServer(async ({ port, token }) => {
    const added = await request(port, 'POST', '/v1/vault/keys', {
      token,
      body: { provider: 'openai', label: 'main', secret: SECRET },
    });
    const id = (added.json.key as Record<string, unknown>).id as string;

    const badCommand = await request(port, 'POST', `/v1/vault/keys/${id}/commands`, {
      token,
      body: { command: 'launch', secret: SECRET },
    });
    assert.equal(badCommand.status, 400);
    assertNoSecret(badCommand.body, SECRET, 'unknown-command error');

    const unknownKey = await request(port, 'POST', '/v1/vault/keys/key-absent/commands', {
      token,
      body: { command: 'verify', secret: SECRET },
    });
    assert.equal(unknownKey.status, 404);
    assertNoSecret(unknownKey.body, SECRET, 'unknown-key error');
  });
});

test('DELETE /v1/vault/keys/:id removes metadata and backend secret', async () => {
  await withVaultServer(async ({ port, token, backing, store }) => {
    const added = await request(port, 'POST', '/v1/vault/keys', {
      token,
      body: { provider: 'openai', label: 'main', secret: SECRET },
    });
    const id = (added.json.key as Record<string, unknown>).id as string;
    const removed = await request(port, 'DELETE', `/v1/vault/keys/${id}`, { token });
    assert.equal(removed.status, 200);
    assert.deepEqual(removed.json, { removed: true });
    assertNoSecret(removed.body, SECRET, 'delete response');
    assert.equal(backing.get(id), null);
    assert.equal(store.getVaultKey(id), null);

    const again = await request(port, 'DELETE', `/v1/vault/keys/${id}`, { token });
    assert.equal(again.status, 404);
  });
});

test('export returns an encrypted bundle; import round-trips; wrong passphrase refused', async () => {
  await withVaultServer(async ({ port, token }) => {
    await request(port, 'POST', '/v1/vault/keys', {
      token,
      body: { provider: 'openai', label: 'main', secret: SECRET },
    });
    const exported = await request(port, 'POST', '/v1/vault/export', {
      token,
      body: { passphrase: 'bundle-passphrase' },
    });
    assert.equal(exported.status, 200);
    assertNoSecret(exported.body, SECRET, 'export response');
    const file = exported.json.file as string;
    assert.ok(typeof file === 'string' && file.length > 0);

    const wrong = await request(port, 'POST', '/v1/vault/import', {
      token,
      body: { file, passphrase: 'not-the-passphrase' },
    });
    assert.equal(wrong.status, 400);
    assertNoSecret(wrong.body, SECRET, 'wrong-passphrase error');

    // Import into the same vault: the id already exists ⇒ skipped.
    const dup = await request(port, 'POST', '/v1/vault/import', {
      token,
      body: { file, passphrase: 'bundle-passphrase' },
    });
    assert.equal(dup.status, 200);
    assert.deepEqual(dup.json, { imported: 0, skipped: 1 });
  });
});

test('unauthenticated vault mutations are refused (401) and change nothing', async () => {
  await withVaultServer(async ({ port, backing, store }) => {
    const res = await request(port, 'POST', '/v1/vault/keys', {
      body: { provider: 'openai', label: 'main', secret: SECRET },
    });
    assert.equal(res.status, 401);
    assertNoSecret(res.body, SECRET, 'unauthenticated error');
    assert.equal(backing.data.size, 0);
    assert.equal(store.listVaultKeys().length, 0);
  });
});

test('vault routes without an injected seam answer 501 not-implemented', async () => {
  await withVaultServer(async ({ port, token }) => {
    const status = await request(port, 'GET', '/v1/vault/status', { token });
    assert.equal(status.status, 501);
    const keys = await request(port, 'GET', '/v1/vault/keys', { token });
    assert.equal(keys.status, 501);
    const add = await request(port, 'POST', '/v1/vault/keys', {
      token,
      body: { provider: 'openai', label: 'main', secret: SECRET },
    });
    assert.equal(add.status, 501);
    assertNoSecret(add.body, SECRET, '501 error');
  }, { withVault: false });
});

async function withLockedVaultServer(
  fn: (ctx: { port: number; token: string; store: Store }) => Promise<void>,
): Promise<void> {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-vault-api-locked-'));
  const tokenFile = join(dir, 'config', 'api-token');
  const token = requireBearerToken(tokenFile);
  const store = openStore(join(dir, 'devweft.db'));
  const vault = createVaultService({ store, secrets: createEncryptedFileStore(dir, undefined) });
  const server: ApiServer = createApiServer({
    store,
    tokenFile,
    redactor: createRedactor(),
    devweftVersion: '0.1.0-test',
    vault,
  });
  const { port } = await server.listen();
  try {
    await fn({ port, token, store });
  } finally {
    await server.close();
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
}

test('failure matrix: locked vault reports locked status and refuses mutations with 503 (IMPL-VAULT-FAIL)', async () => {
  await withLockedVaultServer(async ({ port, token, store }) => {
    const status = await request(port, 'GET', '/v1/vault/status', { token });
    assert.equal(status.status, 200);
    assert.equal(status.json.backend, 'encrypted-file');
    assert.equal(status.json.locked, true);
    assert.match(status.json.detail as string, /no vault passphrase is set/);

    const add = await request(port, 'POST', '/v1/vault/keys', {
      token,
      body: { provider: 'openai', label: 'main', secret: SECRET },
    });
    assert.equal(add.status, 503);
    assert.equal((add.json.error as { code?: unknown }).code, 'unavailable');
    assertNoSecret(add.body, SECRET, 'locked-vault add error');
    assert.equal(store.listVaultKeys().length, 0);

    // Exporting an empty locked vault reads no secret ⇒ 200 with an empty
    // bundle (the service contract; see service.test.ts failure matrix).
    const exported = await request(port, 'POST', '/v1/vault/export', {
      token,
      body: { passphrase: 'bundle-passphrase' },
    });
    assert.equal(exported.status, 200);
    assertNoSecret(exported.body, SECRET, 'locked-vault export');
  });
});

test('admission: a remote principal without local scope cannot mutate the vault', () => {
  // The pure admit() gate: remote override principal (read-only scopes)
  // against a local-scope route ⇒ 403 before any handler runs; the same
  // principal against a read route is admitted (metadata is readable).
  const base = {
    method: 'POST',
    headers: { host: '127.0.0.1:9999', authorization: 'Bearer anything' },
    authorities: new Set(['127.0.0.1:9999']),
    origins: new Set(['http://127.0.0.1:9999']),
    bearerToken: 'bearer-token-value',
    hasUiSession: () => false,
  };
  const remote = admit(
    { ...base, principalOverride: { kind: 'remote', id: 'phone', scopes: ['read'] } },
    { scope: 'local' },
  );
  assert.equal(remote.ok, false);
  if (!remote.ok) assert.equal(remote.status, 403);

  const remoteRead = admit(
    { ...base, principalOverride: { kind: 'remote', id: 'phone', scopes: ['read'] } },
    { scope: 'read' },
  );
  assert.equal(remoteRead.ok, true);
});
