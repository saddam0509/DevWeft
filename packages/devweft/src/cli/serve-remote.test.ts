import { test } from 'node:test';
import { execFileSync } from 'node:child_process';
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

// M4-01 (ADR-017 single writer, ADR-028): remote routes live on the running
// controller's loopback API. GETs are read-scope and served from the store;
// writes are local-scope (admission `local`, ADR-018) and delegate to
// ServeHandler, which re-checks the admitted Principal before any write.
// Connecting and changing scopes need the `local` scope.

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
  bare: string;
  roots: DataRoots;
  store: Store;
  handler: ServeHandler;
  server: ApiServer;
  port: number;
  token: string;
}

async function setup(): Promise<Fixture> {
  const home = mkdtempSync(join(tmpdir(), 'devweft-serve-remote-'));
  const roots = Platform.paths({ home, env: {}, cwd: home });
  Platform.ensureRoots(roots);
  writeFileSync(join(roots.config, 'config.json'), '{"$schema":"urn:devweft:schema:config:v1"}\n', 'utf8');
  const store = openStore(join(roots.data, 'devweft.db'));
  const bare = join(home, 'remote.git');
  execFileSync('git', ['init', '-q', '--bare', bare]);
  store.addProject({ id: 'proj-a', repositoryPath: home, targetBranch: 'main' });
  const config = loadConfig({ userFile: join(roots.config, 'config.json') });
  const handler = new ServeHandler(store, config, 'cli', roots.data);
  const tokenFile = join(roots.config, 'api-token');
  const server = createApiServer({ store, tokenFile, handlers: handler });
  const { port } = await server.listen();
  const token = requireBearerToken(tokenFile);
  return { home, bare, roots, store, handler, server, port, token };
}

async function teardown(f: Fixture): Promise<void> {
  await f.server.close();
  f.store.close();
  rmSync(f.home, { recursive: true, force: true });
}

function remoteOf(resp: Resp): Record<string, unknown> {
  return (resp.json.remote ?? {}) as Record<string, unknown>;
}

test('human connects with approved scopes over HTTP; reads serve the stored record (scenario: Human connects with approved scopes)', async () => {
  const f = await setup();
  try {
    const connected = await request(f.port, 'POST', '/v1/remotes', {
      token: f.token,
      body: { projectId: 'proj-a', url: f.bare, scopes: ['push-task'], authMethod: 'gh' },
    });
    assert.equal(connected.status, 201, connected.body);
    assert.equal(remoteOf(connected).projectId, 'proj-a');
    assert.equal(remoteOf(connected).url, f.bare);
    assert.deepEqual(remoteOf(connected).scopes, ['push-task']);
    assert.equal(remoteOf(connected).auth, 'gh');
    assert.equal(remoteOf(connected).keychainRef, null);

    const stored = f.store.getRemote('proj-a');
    assert.ok(stored);
    assert.deepEqual([...stored.scopes], ['push-task']);

    const listed = await request(f.port, 'GET', '/v1/remotes', { token: f.token });
    assert.equal(listed.status, 200, listed.body);
    const remotes = listed.json.rows as Array<Record<string, unknown>>;
    assert.equal(listed.json.total, 1);
    assert.equal(remotes.length, 1);
    assert.equal(remotes[0]?.projectId, 'proj-a');

    const got = await request(f.port, 'GET', '/v1/remotes/proj-a', { token: f.token });
    assert.equal(got.status, 200, got.body);
    assert.deepEqual(remoteOf(got).scopes, ['push-task']);

    const missing = await request(f.port, 'GET', '/v1/remotes/ghost', { token: f.token });
    assert.equal(missing.status, 404, missing.body);

    const widened = await request(f.port, 'POST', '/v1/remotes/proj-a/commands', {
      token: f.token,
      body: { command: 'scopes', scopes: ['push-task', 'push-ai'] },
    });
    assert.equal(widened.status, 200, widened.body);
    assert.deepEqual(remoteOf(widened).scopes, ['push-task', 'push-ai']);
    assert.deepEqual([...(f.store.getRemote('proj-a')?.scopes ?? [])], ['push-task', 'push-ai']);
  } finally {
    await teardown(f);
  }
});

test('remote routes require admission: 401 without a bearer token, and no row is written', async () => {
  const f = await setup();
  try {
    const write = await request(f.port, 'POST', '/v1/remotes', {
      body: { projectId: 'proj-a', url: '/tmp/x.git', scopes: [], authMethod: 'gh' },
    });
    assert.equal(write.status, 401, write.body);
    const read = await request(f.port, 'GET', '/v1/remotes');
    assert.equal(read.status, 401, read.body);
    assert.equal(f.store.getRemote('proj-a'), null);
  } finally {
    await teardown(f);
  }
});

test('agent without local scope cannot connect or widen scopes: handler refuses before any write (scenario: Agent without local scope cannot connect or widen scopes)', async () => {
  const f = await setup();
  try {
    f.store.upsertRemote({ projectId: 'proj-a', url: f.bare, scopes: ['push-task'], auth: 'gh' });
    const refusedPrincipals: Principal[] = [
      { kind: 'remote', id: 'phone', scopes: ['read', 'approve'] },
      { kind: 'remote', id: 'phone', scopes: ['read', 'local'] },
      { kind: 'cli', id: 'agent-1', scopes: ['read'] },
      { kind: 'ui', id: 'ui-1', scopes: ['approve'] },
    ];
    const mutations: Array<{ path: string; body: Record<string, unknown> }> = [
      { path: '/v1/remotes', body: { projectId: 'proj-b', url: '/tmp/proj-b.git', scopes: ['push-task'], authMethod: 'gh' } },
      { path: '/v1/remotes/proj-a/commands', body: { command: 'connect', url: '/tmp/other.git', scopes: ['push-task', 'push-ai'], authMethod: 'gh' } },
      { path: '/v1/remotes/proj-a/commands', body: { command: 'scopes', scopes: ['push-task', 'push-ai'] } },
      { path: '/v1/remotes/proj-a/commands', body: { command: 'disconnect' } },
      { path: '/v1/projects/proj-a/push', body: { ref: 'task/t1-work', repositoryPath: '/tmp/repo' } },
      { path: '/v1/projects/proj-a/github', body: { op: 'read-issues' } },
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
        assert.equal(result.status, 400, `${principal.kind}/${principal.id} ${mutation.path} ${JSON.stringify(mutation.body)}`);
        const err = (result.body as { error?: { code?: string } }).error;
        assert.equal(err?.code, 'insufficient-scope', `${principal.kind}/${principal.id} ${mutation.path}`);
      }
    }

    // No refused mutation changed any stored state.
    assert.equal(f.store.getRemote('proj-b'), null);
    const row = f.store.getRemote('proj-a');
    assert.equal(row?.url, f.bare);
    assert.deepEqual([...(row?.scopes ?? [])], ['push-task']);

    // The local human principal still succeeds through the same handler.
    const ok = await f.handler.handleCommand({
      method: 'POST',
      path: '/v1/remotes/proj-a/commands',
      principal: { kind: 'cli', id: 'cli', scopes: ['local'] },
      scopes: ['local'],
      body: { command: 'scopes', scopes: ['push-task', 'push-ai'] },
    });
    assert.equal(ok.status, 200, JSON.stringify(ok.body));
    assert.deepEqual([...(f.store.getRemote('proj-a')?.scopes ?? [])], ['push-task', 'push-ai']);
  } finally {
    await teardown(f);
  }
});

test('credential-shaped body fields are never stored or returned on connect (scenario: Credential absent from store and config)', async () => {
  const f = await setup();
  try {
    const TOKEN = 'ghp_secret_token_value_1234567890';
    const connected = await request(f.port, 'POST', '/v1/remotes', {
      token: f.token,
      body: {
        projectId: 'proj-a', url: f.bare, scopes: ['push-task'], authMethod: 'credential-helper', token: TOKEN, password: TOKEN, apiKey: TOKEN, secret: TOKEN,
      },
    });
    assert.equal(connected.status, 201, connected.body);
    assert.ok(!connected.body.includes(TOKEN), connected.body);
    const row = f.store.getRemote('proj-a');
    assert.equal(row?.auth, 'credential-helper');
    assert.equal(row?.keychainRef, null);
    const keychain = await request(f.port, 'POST', '/v1/remotes', {
      token: f.token,
      body: { projectId: 'proj-a', url: f.bare, scopes: [], authMethod: 'keychain-token', keychainRef: 'k' },
    });
    assert.equal(keychain.status, 400, keychain.body);
    assert.ok(!JSON.stringify([row]).includes(TOKEN));
    assert.deepEqual(Object.keys(row ?? {}).sort(), ['auth', 'createdAt', 'keychainRef', 'projectId', 'scopes', 'updatedAt', 'url']);
  } finally {
    await teardown(f);
  }
});

test('settings command is refused with 403 before any remote call (scenario: Settings change refused before any remote call)', async () => {
  const f = await setup();
  try {
    f.store.upsertRemote({ projectId: 'proj-a', url: f.bare, scopes: ['push-task'], auth: 'gh' });
    const refused = await request(f.port, 'POST', '/v1/remotes/proj-a/commands', {
      token: f.token,
      body: { command: 'settings', setting: 'branch-protection' },
    });
    assert.equal(refused.status, 403, refused.body);
    const err = (refused.json.error ?? {}) as Record<string, unknown>;
    assert.equal(err.code, 'settings-change-refused');
    const row = f.store.getRemote('proj-a');
    assert.equal(row?.url, f.bare);
    assert.deepEqual([...(row?.scopes ?? [])], ['push-task']);
  } finally {
    await teardown(f);
  }
});

test('push route refuses with no remote and records the refusal (scenario: Push refused with no remote)', async () => {
  const f = await setup();
  try {
    const res = await request(f.port, 'POST', '/v1/projects/proj-a/push', {
      token: f.token,
      body: { ref: 'task/t1-work', repositoryPath: '/tmp/anywhere' },
    });
    assert.equal(res.status, 200, res.body);
    assert.equal(res.json.ok, false);
    assert.equal(res.json.reason, 'no-remote');
    assert.equal(res.json.attempts, 0);
    const refused = f.store.listEvents({ limit: 100 }).filter((e) => e.kind === 'remote.push-refused');
    assert.equal(refused.length, 1);
  } finally {
    await teardown(f);
  }
});

test('remote routes validate the project, list every task branch and push only from the registered folder', async () => {
  const f = await setup();
  try {
    const ghost = await request(f.port, 'POST', '/v1/remotes', { token: f.token, body: { projectId: 'ghost', url: f.bare, scopes: [], authMethod: 'gh' } });
    assert.equal(ghost.status, 400, ghost.body);
    f.store.upsertRemote({ projectId: 'proj-a', url: f.bare, scopes: ['push-task'], auth: 'gh' });
    for (let i = 0; i < 25; i += 1) f.store.insertTask({ id: `t${i}`, projectId: 'proj-a', status: 'awaiting-review', branch: `task/t${i}-x` });
    for (const status of ['draft', 'ready', 'cancelled']) f.store.insertTask({ id: `u-${status}`, projectId: 'proj-a', status, branch: `task/u-${status}` });
    const got = await request(f.port, 'GET', '/v1/remotes/proj-a', { token: f.token });
    assert.equal((got.json.branches as string[]).length, 25);
    f.store.upsertRemote({ projectId: 'proj-a', url: 'https://me:hunter2@example.invalid/o/r.git?token=abc', scopes: ['push-task'], auth: 'gh' });
    for (const path of ['/v1/remotes/proj-a', '/v1/remotes']) {
      const legacy = await request(f.port, 'GET', path, { token: f.token });
      assert.match(legacy.body, /https:\/\/example\.invalid\/o\/r\.git"/);
      assert.doesNotMatch(legacy.body, /hunter2/);
    }
    f.store.upsertRemote({ projectId: 'proj-a', url: f.bare, scopes: ['push-task'], auth: 'gh' });
    const other = await request(f.port, 'POST', '/v1/projects/proj-a/push', { token: f.token, body: { ref: 'task/t1-x', repositoryPath: f.bare } });
    assert.equal(other.status, 400, other.body);
    const own = await request(f.port, 'POST', '/v1/projects/proj-a/push', { token: f.token, body: { ref: 'task/t1-x' } });
    assert.equal(own.json.kind, 'local', own.body);
    assert.match(String(own.json.detail), /checkout/);
  } finally {
    await teardown(f);
  }
});
