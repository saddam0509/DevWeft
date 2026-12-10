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

// M2-08b (task 2.2, ADR-017/018, DW-007): per-project leadership is read
// through GET /v1/projects/:id/leadership (read scope, store-backed) and
// changed only through POST (local scope, then the human-principal gate in
// the serve handler). A refusal stores nothing and records no event.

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
  const home = mkdtempSync(join(tmpdir(), 'devweft-api-leadership-'));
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

test('human sets named candidates and reads them back (scenario: Human sets named candidates)', async () => {
  const f = await setup();
  try {
    const before = await request(f.port, 'GET', '/v1/projects/p1/leadership', { token: f.token });
    assert.equal(before.status, 200, before.body);
    assert.equal(before.json.projectId, 'p1');
    assert.equal(before.json.candidateIds, null);
    assert.equal(before.json.holder, null);

    const set = await request(f.port, 'POST', '/v1/projects/p1/leadership', {
      token: f.token,
      body: { candidateIds: ['acme/arch-a/acct-1', 'acme/arch-b/acct-1'] },
    });
    assert.equal(set.status, 200, set.body);
    // The POST response wraps the view like account/task writes do; GET
    // returns it flat. Both are asserted here so the shapes stay pinned.
    const setView = (set.json.leadership ?? {}) as Record<string, unknown>;
    assert.deepEqual(setView.candidateIds, ['acme/arch-a/acct-1', 'acme/arch-b/acct-1']);

    const stored = f.store.getLeadershipConfig('p1');
    assert.deepEqual(stored?.candidateIds, ['acme/arch-a/acct-1', 'acme/arch-b/acct-1']);

    // A leadership event records the change.
    const events = f.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind.startsWith('leadership.'));
    assert.ok(events.length >= 1, JSON.stringify(f.store.listEvents({ projectId: 'p1' })));
    const configured = events.filter((e) => e.kind === 'leadership.configured');
    assert.equal(configured.length, 1);
    const payload = configured[0]?.payload as { candidateIds?: string[]; actor?: string };
    assert.deepEqual(payload.candidateIds, ['acme/arch-a/acct-1', 'acme/arch-b/acct-1']);

    const after = await request(f.port, 'GET', '/v1/projects/p1/leadership', { token: f.token });
    assert.equal(after.status, 200, after.body);
    assert.deepEqual(after.json.candidateIds, ['acme/arch-a/acct-1', 'acme/arch-b/acct-1']);
    assert.equal(typeof after.json.minHoldMs, 'number');
    assert.equal(typeof after.json.leaseTtlMs, 'number');

    // Automatic mode: candidateIds null switches back.
    const auto = await request(f.port, 'POST', '/v1/projects/p1/leadership', {
      token: f.token,
      body: { candidateIds: null },
    });
    assert.equal(auto.status, 200, auto.body);
    assert.equal(((auto.json.leadership ?? {}) as Record<string, unknown>).candidateIds, null);
    assert.equal(f.store.getLeadershipConfig('p1')?.candidateIds, null);

    // minHoldMs / leaseTtlMs ride along, positive finite only.
    const tuned = await request(f.port, 'POST', '/v1/projects/p1/leadership', {
      token: f.token,
      body: { minHoldMs: 60_000, leaseTtlMs: 120_000 },
    });
    assert.equal(tuned.status, 200, tuned.body);
    assert.equal(f.store.getLeadershipConfig('p1')?.minHoldMs, 60_000);
    assert.equal(f.store.getLeadershipConfig('p1')?.leaseTtlMs, 120_000);

    const badHold = await request(f.port, 'POST', '/v1/projects/p1/leadership', {
      token: f.token,
      body: { minHoldMs: 0 },
    });
    assert.equal(badHold.status, 400, badHold.body);
    assert.equal(f.store.getLeadershipConfig('p1')?.minHoldMs, 60_000);

    const empty = await request(f.port, 'POST', '/v1/projects/p1/leadership', {
      token: f.token,
      body: { candidateIds: [] },
    });
    assert.equal(empty.status, 400, empty.body);
    assert.equal(f.store.getLeadershipConfig('p1')?.candidateIds, null);
  } finally {
    await teardown(f);
  }
});

test('leadership routes require admission (scenario: Leadership routes are admitted)', async () => {
  const f = await setup();
  try {
    const read = await request(f.port, 'GET', '/v1/projects/p1/leadership');
    assert.equal(read.status, 401, read.body);
    const write = await request(f.port, 'POST', '/v1/projects/p1/leadership', {
      body: { candidateIds: ['acme/arch-a/acct-1'] },
    });
    assert.equal(write.status, 401, write.body);
    assert.equal(f.store.getLeadershipConfig('p1'), null);

    const wrongMethod = await request(f.port, 'DELETE', '/v1/projects/p1/leadership', { token: f.token });
    assert.equal(wrongMethod.status, 405, wrongMethod.body);

    const wrongToken = await request(f.port, 'GET', '/v1/projects/p1/leadership', { token: 'not-the-token' });
    assert.equal(wrongToken.status, 401, wrongToken.body);
  } finally {
    await teardown(f);
  }
});

test('non-human principals are refused and nothing is stored (scenario: Non-human principal cannot change leadership)', async () => {
  const f = await setup();
  try {
    // Seed a stored config through the local (human) path.
    f.store.setLeadershipConfig({ projectId: 'p1', candidateIds: ['acme/arch-a/acct-1'] });
    const eventsBefore = f.store.listEvents({ projectId: 'p1' }).length;

    const refusedPrincipals: Principal[] = [
      { kind: 'remote', id: 'phone', scopes: ['read', 'approve'] },
      { kind: 'remote', id: 'phone', scopes: ['read', 'local'] },
      { kind: 'cli', id: 'agent-1', scopes: ['read'] },
      { kind: 'ui', id: 'ui-1', scopes: ['read'] },
    ];
    for (const principal of refusedPrincipals) {
      const req: TaskCommandRequest = {
        method: 'POST',
        path: '/v1/projects/p1/leadership',
        principal,
        scopes: principal.scopes,
        body: { candidateIds: ['evil/arch/acct-9'] },
      };
      const result = await f.handler.handleCommand(req);
      assert.equal(result.status, 403, `${principal.kind}/${principal.id}`);
      const err = (result.body as { error?: { code?: string } }).error;
      assert.equal(err?.code, 'insufficient-scope');
    }

    // Nothing stored, no event recorded by any refused write.
    assert.deepEqual(f.store.getLeadershipConfig('p1')?.candidateIds, ['acme/arch-a/acct-1']);
    assert.equal(f.store.listEvents({ projectId: 'p1' }).length, eventsBefore);

    // The human local principal still succeeds through the same handler,
    // and registers the project so later ticks reconcile it.
    const ok = await f.handler.handleCommand({
      method: 'POST',
      path: '/v1/projects/p1/leadership',
      principal: { kind: 'cli', id: 'cli', scopes: ['local'] },
      scopes: ['local'],
      body: { candidateIds: null },
    });
    assert.equal(ok.status, 200, JSON.stringify(ok));
    assert.equal(f.store.getLeadershipConfig('p1')?.candidateIds, null);
  } finally {
    await teardown(f);
  }
});
