// GET /v1/learning/paths (learning-path-catalogue task 1.2): read-scope
// admitted call returns the catalogue seam payload; unadmitted refused;
// unwired seam → 501; a throwing seam → 503; nothing mutates or downloads.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import http from 'node:http';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { buildLearningPathCatalogue } from '../learning/index.ts';
import { createApiServer, requireBearerToken } from './index.ts';
import type { ApiServer, LearningPathsSeam } from './index.ts';

interface Resp {
  status: number;
  json: Record<string, unknown>;
}

function requestJson(port: number, method: string, path: string, token?: string, body?: unknown): Promise<Resp> {
  return new Promise((resolve, reject) => {
    const payload = body === undefined ? null : JSON.stringify(body);
    const req = http.request(
      {
        host: '127.0.0.1',
        port,
        method,
        path,
        headers: {
          host: `127.0.0.1:${port}`,
          ...(token ? { authorization: `Bearer ${token}` } : {}),
          ...(payload !== null ? { 'content-type': 'application/json', 'content-length': String(Buffer.byteLength(payload)) } : {}),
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
    if (payload !== null) req.write(payload);
    req.end();
  });
}

function request(port: number, path: string, token?: string): Promise<Resp> {
  return requestJson(port, 'GET', path, token);
}

interface Fixture {
  dir: string;
  store: Store;
  server: ApiServer;
  port: number;
  token: string;
  cleanup(): void;
}

async function setup(seam?: LearningPathsSeam): Promise<Fixture> {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-learning-paths-api-'));
  const store = openStore(join(dir, 'devweft.db'));
  const tokenFile = join(dir, 'api-token');
  const token = requireBearerToken(tokenFile);
  const server = createApiServer({
    store,
    tokenFile,
    ...(seam ? { learningPaths: seam } : {}),
  });
  const { port } = await server.listen();
  return {
    dir,
    store,
    server,
    port,
    token,
    cleanup() {
      store.close();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

test('GET /v1/learning/paths returns the read-only catalogue with honest availability', async () => {
  const f = await setup({ list: () => buildLearningPathCatalogue() });
  try {
    const eventCountBefore = f.store.listEvents({ limit: 100 }).length;
    const res = await request(f.port, '/v1/learning/paths', f.token);
    assert.equal(res.status, 200);
    const paths = res.json.paths as Array<Record<string, unknown>>;
    assert.equal(paths.length, 5);
    assert.equal(res.json.networkDownloads, 0);
    assert.deepEqual(
      paths.map((p) => p.pathId),
      ['web-foundations', 'data-and-sql', 'testing-and-release', 'security-foundations', 'ai-engineering'],
    );
    for (const path of paths) {
      assert.equal(path.availability, 'missing-local');
      assert.equal(path.networkDownloads, 0);
      const packs = path.packs as Array<Record<string, unknown>>;
      assert.ok(packs.some((p) => p.availability === 'missing-local'));
      assert.ok(packs.some((p) => p.availability === 'planned'));
    }
    assert.equal((res.json.sharedPacks as unknown[]).length, 1);
    assert.equal(f.store.listEvents({ limit: 100 }).length, eventCountBefore);
    assert.equal(f.store.listPackInstallations().length, 0);
  } finally {
    await f.server.close();
    f.cleanup();
  }
});

test('GET/POST /v1/learning/goal reads and writes only the goal record', async () => {
  let goal: { pathId: string } | null = null;
  const allowed = ['web-foundations', 'data-and-sql'];
  const f = await setup({
    list: () => buildLearningPathCatalogue(),
    goal: () => goal,
    setGoal: (input) => {
      if (!allowed.includes(input.pathId)) {
        return { ok: false, reason: 'no-path', detail: `no learning path "${input.pathId}" is in the catalogue; the goal was not changed` };
      }
      goal = { pathId: input.pathId };
      return { ok: true, goal };
    },
  });
  try {
    const unauth = await requestJson(f.port, 'GET', '/v1/learning/goal');
    assert.equal(unauth.status, 401);
    const unauthWrite = await requestJson(f.port, 'POST', '/v1/learning/goal', undefined, { pathId: 'web-foundations' });
    assert.equal(unauthWrite.status, 401);
    const empty = await requestJson(f.port, 'GET', '/v1/learning/goal', f.token);
    assert.equal(empty.status, 200);
    assert.deepEqual(empty.json, { goal: null });
    const eventCountBefore = f.store.listEvents({ limit: 100 }).length;
    const set = await requestJson(f.port, 'POST', '/v1/learning/goal', f.token, { pathId: 'web-foundations' });
    assert.equal(set.status, 200);
    assert.deepEqual(set.json, { goal: { pathId: 'web-foundations' } });
    const switched = await requestJson(f.port, 'POST', '/v1/learning/goal', f.token, { pathId: 'data-and-sql' });
    assert.deepEqual(switched.json, { goal: { pathId: 'data-and-sql' } });
    const read = await requestJson(f.port, 'GET', '/v1/learning/goal', f.token);
    assert.deepEqual(read.json, { goal: { pathId: 'data-and-sql' } });
    const unknown = await requestJson(f.port, 'POST', '/v1/learning/goal', f.token, { pathId: 'nope' });
    assert.equal(unknown.status, 404);
    assert.equal((unknown.json.error as Record<string, unknown>).code, 'no-path');
    const bad = await requestJson(f.port, 'POST', '/v1/learning/goal', f.token, {});
    assert.equal(bad.status, 400);
    assert.deepEqual(goal, { pathId: 'data-and-sql' });
    assert.equal(f.store.listEvents({ limit: 100 }).length, eventCountBefore);
    assert.equal(f.store.listPackInstallations().length, 0);
  } finally {
    await f.server.close();
    f.cleanup();
  }
  const unwired = await setup({ list: () => buildLearningPathCatalogue() });
  try {
    const get = await requestJson(unwired.port, 'GET', '/v1/learning/goal', unwired.token);
    assert.equal(get.status, 501);
    const post = await requestJson(unwired.port, 'POST', '/v1/learning/goal', unwired.token, { pathId: 'web-foundations' });
    assert.equal(post.status, 501);
  } finally {
    await unwired.server.close();
    unwired.cleanup();
  }
});

test('GET /v1/learning/paths needs admission, answers 501 unwired and 503 on a failing seam', async () => {
  const unwired = await setup();
  try {
    const unauth = await request(unwired.port, '/v1/learning/paths');
    assert.equal(unauth.status, 401);
    const res = await request(unwired.port, '/v1/learning/paths', unwired.token);
    assert.equal(res.status, 501);
  } finally {
    await unwired.server.close();
    unwired.cleanup();
  }
  const failing = await setup({ list: () => { throw new Error('catalogue unavailable'); } });
  try {
    const res = await request(failing.port, '/v1/learning/paths', failing.token);
    assert.equal(res.status, 503);
    assert.equal((res.json.error as Record<string, unknown>).code, 'learning-paths-unavailable');
  } finally {
    await failing.server.close();
    failing.cleanup();
  }
});
