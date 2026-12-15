// GET /v1/history (R-H11): stored task transitions per project, read scope.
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

interface Resp {
  status: number;
  json: Record<string, unknown>;
}

function request(port: number, method: string, path: string, token?: string): Promise<Resp> {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        host: '127.0.0.1',
        port,
        method,
        path,
        headers: {
          host: `127.0.0.1:${port}`,
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
      },
      (res) => {
        let data = '';
        res.on('data', (c: Buffer) => { data += c.toString('utf8'); });
        res.on('end', () => {
          let json: Record<string, unknown> = {};
          try { json = JSON.parse(data) as Record<string, unknown>; } catch { /* keep {} */ }
          resolve({ status: res.statusCode ?? 0, json });
        });
      },
    );
    req.on('error', reject);
    req.end();
  });
}

interface Fixture {
  dir: string;
  store: Store;
  server: ApiServer;
  port: number;
  token: string;
  cleanup(): void;
}


async function setup(): Promise<Fixture> {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-history-api-'));
  const store = openStore(join(dir, 'devweft.db'));
  const tokenFile = join(dir, 'api-token');
  const token = requireBearerToken(tokenFile);
  const server = createApiServer({ store, tokenFile });
  const { port } = await server.listen();
  return { dir, store, server, port, token, cleanup() { store.close(); rmSync(dir, { recursive: true, force: true }); } };
}

const NOW = Date.now();
function seed(store: Store, projectId: string, taskId: string, from: string, to: string, at: number, extra: Record<string, unknown> = {}): void {
  store.appendEvent({ projectId, taskId, kind: 'transition', actor: 'controller', payload: { from, to, ...extra } } as never);
}

test('GET /v1/history lists transitions oldest first, project-scoped', async () => {
  const f = await setup();
  try {
    seed(f.store, 'p1', 't1', 'ready', 'running', NOW - 3000, { attempt: 1 });
    seed(f.store, 'p1', 't1', 'running', 'failed', NOW - 1000, { reason: 'boom' });
    seed(f.store, 'p2', 't9', 'ready', 'running', NOW - 2000);
    f.store.appendEvent({ projectId: 'p1', taskId: 't1', kind: 'other', actor: 'x', payload: {} } as never);
    const res = await request(f.port, 'GET', '/v1/history?project=p1', f.token);
    assert.equal(res.status, 200);
    assert.equal(typeof res.json.generatedAt, 'number');
    const tr = res.json.rows as Array<Record<string, unknown>>;
    assert.equal(tr.length, 2);
    assert.deepEqual(tr.map((t) => [t.taskId, t.from, t.to, t.attempt, t.reason]), [['t1', 'ready', 'running', 1, null], ['t1', 'running', 'failed', null, 'boom']]);
    assert.equal(typeof tr[0]?.at, 'number');
    assert.equal(typeof tr[0]?.id, 'number');
  } finally { await f.server.close(); f.cleanup(); }
});

test('GET /v1/history honours since and limit; requires project and a token', async () => {
  const f = await setup();
  try {
    seed(f.store, 'p1', 't1', 'ready', 'running', NOW - 5000);
    seed(f.store, 'p1', 't1', 'running', 'awaiting-review', NOW - 1000);
    const all = await request(f.port, 'GET', `/v1/history?project=p1&since=${NOW - 60000}`, f.token);
    assert.equal((all.json.rows as unknown[]).length, 2);
    const since = await request(f.port, 'GET', `/v1/history?project=p1&since=${Date.now() + 60000}`, f.token);
    assert.equal((since.json.rows as unknown[]).length, 0);
    const lim = await request(f.port, 'GET', '/v1/history?project=p1&limit=1', f.token);
    assert.equal((lim.json.rows as unknown[]).length, 1);
    // A cut keeps the newest transitions, so a busy project still shows its current state.
    assert.equal((lim.json.rows as Array<{ to: string }>)[0]?.to, 'awaiting-review');
    // web-ui-consistency 3.15: an explicit offset=0 is a page request:
    // oldest-first first page, with the true total.
    const page0 = await request(f.port, 'GET', '/v1/history?project=p1&limit=1&offset=0', f.token);
    assert.equal(page0.status, 200);
    assert.equal((page0.json.rows as unknown[]).length, 1);
    assert.equal((page0.json.rows as Array<{ to: string }>)[0]?.to, 'running');
    assert.equal(page0.json.total, 2);
    const none = await request(f.port, 'GET', '/v1/history', f.token);
    assert.equal(none.status, 400);
    const unauth = await request(f.port, 'GET', '/v1/history?project=p1');
    assert.equal(unauth.status, 401);
  } finally { await f.server.close(); f.cleanup(); }
});
