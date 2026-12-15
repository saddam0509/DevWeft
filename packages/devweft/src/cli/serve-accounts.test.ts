import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import http from 'node:http';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { createApiServer, requireBearerToken } from '../api/index.ts';
import type { ApiServer, Principal, TaskCommandRequest } from '../api/index.ts';
import { loadConfig } from '../config/index.ts';
import { Platform } from '../platform/index.ts';
import type { DataRoots } from '../platform/index.ts';
import { accountStatus } from '../accounts/index.ts';
import { ServeHandler } from './serve.ts';

// M2-03 correction (ADR-017 single writer): account routes live on the
// running controller's loopback API. GETs are read-scope and served from
// the store; POSTs are local-scope and delegate to ServeHandler, which
// passes every mutation through requireHumanPrincipal with the admitted
// Principal before any write.

interface Resp {
  status: number;
  body: string;
  json: Record<string, unknown>;
}

function request(
  port: number,
  method: string,
  path: string,
  options: { token?: string; body?: unknown } = {},
): Promise<Resp> {
  return new Promise((resolve, reject) => {
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const req = http.request(
      {
        host: '127.0.0.1',
        port,
        method,
        path,
        headers: {
          host: `127.0.0.1:${port}`,
          ...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
          ...(payload !== undefined ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(payload) } : {}),
        },
      },
      (res) => {
        let data = '';
        res.on('data', (c: Buffer) => { data += c.toString('utf8'); });
        res.on('end', () => {
          let json: Record<string, unknown> = {};
          try { json = JSON.parse(data) as Record<string, unknown>; } catch { /* keep {} */ }
          resolve({ status: res.statusCode ?? 0, body: data, json });
        });
      },
    );
    req.on('error', reject);
    if (payload !== undefined) req.write(payload);
    req.end();
  });
}

interface Fixture {
  home: string;
  roots: DataRoots;
  store: Store;
  handler: ServeHandler;
  server: ApiServer;
  port: number;
  token: string;
}

async function setup(): Promise<Fixture> {
  const home = mkdtempSync(join(tmpdir(), 'devweft-serve-accounts-'));
  const roots = Platform.paths({ home, env: {}, cwd: home });
  Platform.ensureRoots(roots);
  writeFileSync(join(roots.config, 'config.json'), '{"$schema":"urn:devweft:schema:config:v1"}\n', 'utf8');
  const store = openStore(join(roots.data, 'devweft.db'));
  const config = loadConfig({ userFile: join(roots.config, 'config.json') });
  const handler = new ServeHandler(store, config, 'cli', roots.data);
  const tokenFile = join(roots.config, 'api-token');
  const server = createApiServer({ store, tokenFile, handlers: handler });
  const { port } = await server.listen();
  const token = requireBearerToken(tokenFile);
  return { home, roots, store, handler, server, port, token };
}

async function teardown(f: Fixture): Promise<void> {
  await f.server.close();
  f.store.close();
  rmSync(f.home, { recursive: true, force: true });
}

function accountOf(resp: Resp): Record<string, unknown> {
  return (resp.json.account ?? {}) as Record<string, unknown>;
}

test('account routes round-trip through the running server (scenario: Account CLI reports sign-in state only)', async () => {
  const f = await setup();
  try {
    const added = await request(f.port, 'POST', '/v1/accounts', { token: f.token, body: { id: 'acct-1', provider: 'acme' } });
    assert.equal(added.status, 201, added.body);
    assert.equal(accountOf(added).provider, 'acme');
    assert.equal(accountOf(added).signedIn, false);
    assert.equal(accountOf(added).pausedUntil, null);
    assert.deepEqual(f.store.getAccount('acct-1'), { id: 'acct-1', provider: 'acme', signedIn: false, signedInAt: null });

    const listed = await request(f.port, 'GET', '/v1/accounts', { token: f.token });
    assert.equal(listed.status, 200, listed.body);
    const accounts = listed.json.rows as Array<Record<string, unknown>>;
    assert.equal(listed.json.total, 1);
    assert.equal(accounts.length, 1);
    assert.equal(accounts[0]?.id, 'acct-1');

    const filtered = await request(f.port, 'GET', '/v1/accounts?provider=beta', { token: f.token });
    assert.deepEqual(filtered.json.rows, []);
    assert.equal(filtered.json.total, 0);

    const got = await request(f.port, 'GET', '/v1/accounts/acct-1', { token: f.token });
    assert.equal(got.status, 200, got.body);
    assert.equal(accountOf(got).id, 'acct-1');

    const signedIn = await request(f.port, 'POST', '/v1/accounts/acct-1/commands', { token: f.token, body: { command: 'sign-in' } });
    assert.equal(signedIn.status, 200, signedIn.body);
    assert.equal(accountOf(signedIn).signedIn, true);
    assert.equal(typeof accountOf(signedIn).signedInAt, 'number');

    const paused = await request(f.port, 'POST', '/v1/accounts/acct-1/commands', {
      token: f.token,
      body: { command: 'pause', pausedUntil: 1_893_456_000_000, resetSource: 'official-store' },
    });
    assert.equal(paused.status, 200, paused.body);
    assert.equal(accountOf(paused).pausedUntil, 1_893_456_000_000);
    assert.equal(accountOf(paused).resetSource, 'official-store');

    const cleared = await request(f.port, 'POST', '/v1/accounts/acct-1/commands', { token: f.token, body: { command: 'clear-pause' } });
    assert.equal(cleared.status, 200, cleared.body);
    assert.equal(accountOf(cleared).pausedUntil, null);

    const signedOut = await request(f.port, 'POST', '/v1/accounts/acct-1/commands', { token: f.token, body: { command: 'sign-out' } });
    assert.equal(accountOf(signedOut).signedIn, false);
    assert.equal(accountOf(signedOut).signedInAt, null);
  } finally {
    await teardown(f);
  }
});

test('account routes require admission (401 without a bearer token)', async () => {
  const f = await setup();
  try {
    const read = await request(f.port, 'GET', '/v1/accounts');
    assert.equal(read.status, 401, read.body);
    const write = await request(f.port, 'POST', '/v1/accounts', { body: { id: 'a', provider: 'acme' } });
    assert.equal(write.status, 401, write.body);
    assert.equal(f.store.getAccount('a'), null);
  } finally {
    await teardown(f);
  }
});

test('unknown account: GET is 404, mutation is 400; duplicate add and blank fields are 400', async () => {
  const f = await setup();
  try {
    const missing = await request(f.port, 'GET', '/v1/accounts/ghost', { token: f.token });
    assert.equal(missing.status, 404, missing.body);
    assert.match(missing.body, /unknown account/);

    const signInGhost = await request(f.port, 'POST', '/v1/accounts/ghost/commands', { token: f.token, body: { command: 'sign-in' } });
    assert.equal(signInGhost.status, 400, signInGhost.body);
    assert.match(signInGhost.body, /unknown account/);

    await request(f.port, 'POST', '/v1/accounts', { token: f.token, body: { id: 'a1', provider: 'acme' } });
    const dup = await request(f.port, 'POST', '/v1/accounts', { token: f.token, body: { id: 'a1', provider: 'acme' } });
    assert.equal(dup.status, 400, dup.body);
    assert.match(dup.body, /already exists/);

    const blank = await request(f.port, 'POST', '/v1/accounts', { token: f.token, body: { id: 'a2', provider: '  ' } });
    assert.equal(blank.status, 400, blank.body);
  } finally {
    await teardown(f);
  }
});

test('pause validation: reset source and numeric pausedUntil are required', async () => {
  const f = await setup();
  try {
    await request(f.port, 'POST', '/v1/accounts', { token: f.token, body: { id: 'a1', provider: 'acme' } });

    const noSource = await request(f.port, 'POST', '/v1/accounts/a1/commands', {
      token: f.token,
      body: { command: 'pause', pausedUntil: 1_893_456_000_000 },
    });
    assert.equal(noSource.status, 400, noSource.body);

    const stringUntil = await request(f.port, 'POST', '/v1/accounts/a1/commands', {
      token: f.token,
      body: { command: 'pause', pausedUntil: '1893456000000', resetSource: 'official-store' },
    });
    assert.equal(stringUntil.status, 400, stringUntil.body);

    assert.equal(f.store.getLimitPause('a1'), null);
  } finally {
    await teardown(f);
  }
});

test('credential-shaped body fields are never stored or returned (scenario: Credentials never written to the store)', async () => {
  const f = await setup();
  try {
    const added = await request(f.port, 'POST', '/v1/accounts', {
      token: f.token,
      body: { id: 'a1', provider: 'acme', token: 'hunter2', password: 'hunter2', apiKey: 'sk-hunter2' },
    });
    assert.equal(added.status, 201, added.body);
    assert.ok(!added.body.includes('hunter2'), added.body);
    const row = f.store.getAccount('a1');
    assert.deepEqual(Object.keys(row ?? {}).sort(), ['id', 'provider', 'signedIn', 'signedInAt']);
  } finally {
    await teardown(f);
  }
});

test('remote and non-local principals are refused on every mutation before any write (scenario: Non-human principal cannot mutate accounts)', async () => {
  const f = await setup();
  try {
    // Seed a signed-in, paused account through the local (human) path.
    f.store.upsertAccount({ id: 'acct-1', provider: 'acme' });
    f.store.setSignedIn('acct-1', true, 1_700_000_000_000);
    f.store.setLimitPause({ accountId: 'acct-1', pausedUntil: 1_800_000_000_000, resetSource: 'official-store' });
    const before = accountStatus(f.store, 'acct-1');

    const refusedPrincipals: Principal[] = [
      { kind: 'remote', id: 'phone', scopes: ['read', 'approve'] },
      { kind: 'remote', id: 'phone', scopes: ['read', 'local'] },
      { kind: 'cli', id: 'agent-1', scopes: ['read'] },
      { kind: 'ui', id: 'ui-1', scopes: ['read'] },
    ];
    const mutations: Array<{ path: string; body: Record<string, unknown> }> = [
      { path: '/v1/accounts', body: { id: 'acct-2', provider: 'beta' } },
      { path: '/v1/accounts/acct-1/commands', body: { command: 'sign-in' } },
      { path: '/v1/accounts/acct-1/commands', body: { command: 'sign-out' } },
      { path: '/v1/accounts/acct-1/commands', body: { command: 'pause', pausedUntil: 1_900_000_000_000, resetSource: 'official-store' } },
      { path: '/v1/accounts/acct-1/commands', body: { command: 'clear-pause' } },
    ];

    for (const principal of refusedPrincipals) {
      for (const mutation of mutations) {
        const req: TaskCommandRequest = {
          method: 'POST',
          path: mutation.path,
          principal,
          scopes: principal.scopes,
          body: mutation.body,
        };
        const result = await f.handler.handleCommand(req);
        assert.equal(result.status, 403, `${principal.kind}/${principal.id} ${mutation.path} ${JSON.stringify(mutation.body)}`);
        const err = (result.body as { error?: { code?: string } }).error;
        assert.equal(err?.code, 'insufficient-scope');
      }
    }

    // No refused mutation changed any stored state.
    assert.deepEqual(accountStatus(f.store, 'acct-1'), before);
    assert.equal(f.store.getAccount('acct-2'), null);

    // The human local principal still succeeds through the same handler.
    const ok = await f.handler.handleCommand({
      method: 'POST',
      path: '/v1/accounts/acct-1/commands',
      principal: { kind: 'cli', id: 'cli', scopes: ['local'] },
      scopes: ['local'],
      body: { command: 'sign-out' },
    });
    assert.equal(ok.status, 200);
    assert.equal(f.store.getAccount('acct-1')?.signedIn, false);
  } finally {
    await teardown(f);
  }
});
