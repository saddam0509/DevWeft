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

function request(port: number, path: string, token?: string): Promise<Resp> {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        host: '127.0.0.1',
        port,
        method: 'GET',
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
