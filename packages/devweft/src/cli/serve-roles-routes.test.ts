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
import { ServeHandler } from './serve.ts';
import { defaultRolesConfig } from '../roles/index.ts';
import type { RolesConfig } from '../roles/index.ts';

// M9-04 (ADR-041 decision 6; ADR-017/018, DW-003): GET/PUT /v1/roles and
// GET /v1/roles/preview. Reads are read-scope and served from the injected
// roles seam; PUT is local-scope, human-gated server-side, validated,
// and written through the config write path. An unwired seam answers 501.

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

async function setup(opts: { wireRoles?: boolean } = {}): Promise<Fixture> {
  const home = mkdtempSync(join(tmpdir(), 'devweft-api-roles-'));
  const roots = Platform.paths({ home, env: {}, cwd: home });
  Platform.ensureRoots(roots);
  writeFileSync(join(roots.config, 'config.json'), '{"$schema":"urn:devweft:schema:config:v1"}\n', 'utf8');
  const store = openStore(join(roots.data, 'devweft.db'));
  const config = loadConfig({ userFile: join(roots.config, 'config.json') });
  const handler = new ServeHandler(store, config, 'cli', roots.data, roots.config);
  const tokenFile = join(roots.config, 'api-token');
  const server = createApiServer({
    store,
    tokenFile,
    handlers: handler,
    ...(opts.wireRoles === false ? {} : { roles: handler.rolesSeam() }),
  });
  const { port } = await server.listen();
  const token = requireBearerToken(tokenFile);
  return { home, roots, store, handler, server, port, token };
}

async function teardown(f: Fixture): Promise<void> {
  await f.server.close();
  f.store.close();
  rmSync(f.home, { recursive: true, force: true });
}

function withCoder(chain: string[]): RolesConfig {
  const base = defaultRolesConfig();
  return {
    version: 1,
    assignments: base.assignments.map((a) => (a.role === 'coder' ? { ...a, chain } : a)),
  };
}

test('GET /v1/roles returns the effective configuration and preview names who would run', async () => {
  const f = await setup();
  try {
    const read = await request(f.port, 'GET', '/v1/roles', { token: f.token });
    assert.equal(read.status, 200, read.body);
    const roles = read.json.roles as RolesConfig;
    assert.equal(roles.version, 1);
    assert.equal(roles.assignments.length, 6);
    assert.deepEqual(roles, defaultRolesConfig());

    const preview = await request(f.port, 'GET', '/v1/roles/preview', { token: f.token });
    assert.equal(preview.status, 200, preview.body);
    const view = preview.json.preview as { computedAt: string; roles: Array<{ role: string; active: string | null }> };
    assert.equal(typeof view.computedAt, 'string');
    assert.deepEqual(view.roles.map((r) => r.role), ['architect', 'planner', 'coder', 'reviewer', 'tester', 'docs']);

    // Admission: no token ⇒ 401 on both reads.
    assert.equal((await request(f.port, 'GET', '/v1/roles')).status, 401);
    assert.equal((await request(f.port, 'GET', '/v1/roles/preview')).status, 401);
  } finally {
    await teardown(f);
  }
});

test('PUT /v1/roles is validated, human-gated, and persisted through the config write path', async () => {
  const f = await setup();
  try {
    const roles = withCoder(['acme/free-a', 'acme/paid-b']);
    const put = await request(f.port, 'PUT', '/v1/roles', { token: f.token, body: { roles } });
    assert.equal(put.status, 200, put.body);
    assert.deepEqual(put.json.roles, roles);

    // Persisted: a fresh load of the user file sees it.
    const reloaded = loadConfig({ userFile: join(f.roots.config, 'config.json') });
    assert.deepEqual(reloaded.get('roles'), roles);

    // And GET now returns it.
    const read = await request(f.port, 'GET', '/v1/roles', { token: f.token });
    assert.deepEqual(read.json.roles, roles);

    // Malformed body ⇒ 400 envelope, stored value unchanged.
    const bad = await request(f.port, 'PUT', '/v1/roles', {
      token: f.token,
      body: { roles: { version: 1, assignments: [{ role: 'chief', enabled: true, chain: [], rules: { freeOnly: false, budgetCeiling: null, requireToolCalls: false } }] } },
    });
    assert.equal(bad.status, 400, bad.body);
    assert.equal(((bad.json.error ?? {}) as { code?: string }).code, 'bad-request');
    const after = await request(f.port, 'GET', '/v1/roles', { token: f.token });
    assert.deepEqual(after.json.roles, roles);
  } finally {
    await teardown(f);
  }
});

test('non-human principals cannot PUT /v1/roles and nothing changes', async () => {
  const f = await setup();
  try {
    const seed = withCoder(['acme/free-a']);
    const seeded = await request(f.port, 'PUT', '/v1/roles', { token: f.token, body: { roles: seed } });
    assert.equal(seeded.status, 200, seeded.body);

    const refusedPrincipals: Principal[] = [
      { kind: 'remote', id: 'phone', scopes: ['read', 'local'] },
      { kind: 'cli', id: 'agent-1', scopes: ['read'] },
      { kind: 'ui', id: 'ui-1', scopes: ['read'] },
    ];
    for (const principal of refusedPrincipals) {
      const req: TaskCommandRequest = {
        method: 'PUT',
        path: '/v1/roles',
        principal,
        scopes: principal.scopes,
        body: { roles: withCoder(['evil/x']) },
      };
      const result = await f.handler.handleCommand(req);
      assert.equal(result.status, 403, `${principal.kind}/${principal.id}`);
      assert.equal(((result.body as { error?: { code?: string } }).error)?.code, 'insufficient-scope');
    }
    assert.deepEqual(f.handler.currentRoles(), seed);
  } finally {
    await teardown(f);
  }
});

test('unwired roles seam answers 501, never a fabricated configuration', async () => {
  const f = await setup({ wireRoles: false });
  try {
    const read = await request(f.port, 'GET', '/v1/roles', { token: f.token });
    assert.equal(read.status, 501, read.body);
    assert.equal(((read.json.error ?? {}) as { code?: string }).code, 'not-implemented');

    const preview = await request(f.port, 'GET', '/v1/roles/preview', { token: f.token });
    assert.equal(preview.status, 501, preview.body);
  } finally {
    await teardown(f);
  }
});
