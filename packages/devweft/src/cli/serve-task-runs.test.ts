// task-acceptance-gate 2.3: GET /v1/tasks/:id/runs through createApiServer.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import http from 'node:http';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { createApiServer, requireBearerToken } from '../api/index.ts';
import type { ApiServer } from '../api/index.ts';
import { loadConfig } from '../config/index.ts';
import { Platform } from '../platform/index.ts';
import type { DataRoots } from '../platform/index.ts';
import { ServeHandler } from './serve.ts';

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
  const home = mkdtempSync(join(tmpdir(), 'devweft-task-runs-'));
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

async function withStore(run: (f: Fixture) => Promise<void>): Promise<void> {
  const f = await setup();
  try {
    await run(f);
  } finally {
    await teardown(f);
  }
}

test('GET /v1/tasks/:id/runs: unknown task returns 404 not-found', async () => {
  await withStore(async (f) => {
    const res = await request(f.port, 'GET', '/v1/tasks/nope/runs', { token: f.token });
    assert.equal(res.status, 404);
    assert.equal((res.json as { error: { code: string } }).error.code, 'not-found');
  });
});

test('GET /v1/tasks/:id/runs: 200 two runs in insertion order (oldest first)', async () => {
  await withStore(async (f) => {
    f.store.addProject({ id: 'p', repositoryPath: join(f.home, 'repo'), targetBranch: 'main' });
    mkdirSync(join(f.home, 'repo'), { recursive: true });
    f.store.insertTask({ id: 't1', projectId: 'p', status: 'running' });
    f.store.insertTaskRun({ taskId: 't1', projectId: 'p', passed: false, level: 'L0', failures: 1, results: [{ name: 'a', outcome: 'failed', exitCode: 1, ms: 10, tail: 'first' }], now: 1_000_000, agent: 'opencode', model: 'free/m' });
    f.store.insertTaskRun({ taskId: 't1', projectId: 'p', passed: true, level: 'L0', failures: 0, results: [{ name: 'b', outcome: 'passed', exitCode: 0, ms: 20, tail: 'second' }], now: 1_000_001 });

    const res = await request(f.port, 'GET', '/v1/tasks/t1/runs', { token: f.token });
    assert.equal(res.status, 200);
    const body = res.json as { runs: Array<{ id: number; taskId: string; passed: boolean; level: string; failures: number; results: Array<{ name: string; outcome: string; exitCode: number; ms: number; tail: string }>; createdAt: number; agent: string | null; model: string | null }> };
    assert.equal(body.runs.length, 2);
    assert.equal(body.runs[0]!.taskId, 't1');
    assert.deepEqual(body.runs.map((r) => [r.agent, r.model]), [['opencode', 'free/m'], [null, null]]);
    assert.equal(body.runs[0]!.passed, false);
    assert.equal(body.runs[0]!.failures, 1);
    assert.equal(body.runs[0]!.results[0]!.tail, 'first');
    assert.equal(body.runs[1]!.passed, true);
    assert.equal(body.runs[1]!.failures, 0);
    assert.equal(body.runs[1]!.results[0]!.tail, 'second');
    assert.ok(body.runs[0]!.createdAt < body.runs[1]!.createdAt, 'oldest first');
    // cross-task isolation: unknown task on the same server
    const none = await request(f.port, 'GET', '/v1/tasks/ghost/runs', { token: f.token });
    assert.equal(none.status, 404);
  });
});

test('GET /v1/models/report: rows from task runs; empty when none ran', async () => {
  await withStore(async (f) => {
    const empty = await request(f.port, 'GET', '/v1/models/report', { token: f.token });
    assert.equal(empty.status, 200);
    assert.deepEqual(empty.json, { rows: [] });
    f.store.addProject({ id: 'p', repositoryPath: join(f.home, 'repo'), targetBranch: 'main' });
    mkdirSync(join(f.home, 'repo'), { recursive: true });
    f.store.insertTask({ id: 't1', projectId: 'p', status: 'running', model: 'free/m' });
    f.store.insertTaskRun({ taskId: 't1', projectId: 'p', passed: true, level: 'L0', failures: 0, results: [], now: 1 });
    const res = await request(f.port, 'GET', '/v1/models/report', { token: f.token });
    assert.deepEqual(res.json, { rows: [{ model: 'free/m', role: 'worker', tasks: 1, firstTryPassed: 1, avgRetries: 0 }] });
    // /v1/models itself still answers (the new route does not shadow it).
    assert.notEqual((await request(f.port, 'GET', '/v1/models', { token: f.token })).status, 404);
  });
});
