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
import type { LearningSeam } from './api.ts';

// M6-04 (DW-021; ADR-017/018/025): the learning aids read route and the
// stored-explanations read route. Read scope, injected seam; unwired seam
// -> 501, failing seam -> 503. Reads never change task state, never call a
// model, and explanations carry the `generated` label.

interface Resp {
  status: number;
  json: Record<string, unknown>;
}

function request(port: number, method: string, path: string, token?: string, body?: unknown): Promise<Resp> {
  return new Promise((resolve, reject) => {
    const payload = body === undefined ? '' : JSON.stringify(body);
    const req = http.request(
      {
        host: '127.0.0.1',
        port,
        method,
        path,
        headers: {
          host: `127.0.0.1:${port}`,
          ...(token ? { authorization: `Bearer ${token}` } : {}),
          ...(body === undefined ? {} : { 'content-type': 'application/json', 'content-length': String(Buffer.byteLength(payload)) }),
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
    if (payload) req.write(payload);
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

const seam: LearningSeam = {
  aids(projectId: string) {
    return {
      projectId,
      learningOn: true,
      state: 'indexed' as const,
      entries: [{ path: 'src/helper.ts', kind: 'code' }],
      git: [{ action: 'push', command: 'git push', effect: 'Uploads local commits to the remote branch.' }],
      checklistEntryPoint: { id: 'debug-checklist', label: 'Guided debugging checklist' },
    };
  },
};

const failingSeam: LearningSeam = {
  aids() {
    throw new Error('index unavailable');
  },
};

async function setup(opts: { seam?: LearningSeam } = {}): Promise<Fixture> {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-learning-api-'));
  const store = openStore(join(dir, 'devweft.db'));
  const tokenFile = join(dir, 'api-token');
  const token = requireBearerToken(tokenFile);
  const server = createApiServer({
    store,
    tokenFile,
    ...(opts.seam ? { learning: opts.seam } : {}),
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

test('GET /v1/learning/project/:projectId/aids returns structure, git aids and checklist entry point', async () => {
  const f = await setup({ seam });
  try {
    const res = await request(f.port, 'GET', '/v1/learning/project/p1/aids', f.token);
    assert.equal(res.status, 200);
    assert.equal(res.json.projectId, 'p1');
    assert.equal(res.json.learningOn, true);
    assert.equal(res.json.state, 'indexed');
    const entries = res.json.entries as Array<Record<string, unknown>>;
    assert.equal(entries[0]?.path, 'src/helper.ts');
    const git = res.json.git as Array<Record<string, unknown>>;
    assert.equal(git[0]?.command, 'git push');
    const cp = res.json.checklistEntryPoint as Record<string, unknown>;
    assert.equal(cp.id, 'debug-checklist');
  } finally {
    await f.server.close();
    f.cleanup();
  }
});

test('GET aids without a bearer token is refused', async () => {
  const f = await setup({ seam });
  try {
    const res = await request(f.port, 'GET', '/v1/learning/project/p1/aids');
    assert.equal(res.status, 401);
  } finally {
    await f.server.close();
    f.cleanup();
  }
});

test('GET aids with no learning seam wired answers 501', async () => {
  const f = await setup();
  try {
    const res = await request(f.port, 'GET', '/v1/learning/project/p1/aids', f.token);
    assert.equal(res.status, 501);
  } finally {
    await f.server.close();
    f.cleanup();
  }
});

test('GET aids with a failing seam answers 503', async () => {
  const f = await setup({ seam: failingSeam });
  try {
    const res = await request(f.port, 'GET', '/v1/learning/project/p1/aids', f.token);
    assert.equal(res.status, 503);
  } finally {
    await f.server.close();
    f.cleanup();
  }
});

test('GET /v1/learning/explanations returns labelled stored records for the task only', async () => {
  const f = await setup({ seam });
  try {
    f.store.appendEvent({
      projectId: 'p1',
      taskId: 't1',
      kind: 'learning.explanation',
      actor: 'cli',
      payload: { taskId: 't1', diffRef: 'checkpoint:1', model: 'acme/free-1', generatedAt: 1, text: 'Adds helper.', label: 'generated' },
    });
    f.store.appendEvent({
      projectId: 'p1',
      taskId: 't2',
      kind: 'learning.explanation',
      actor: 'cli',
      payload: { taskId: 't2', diffRef: 'checkpoint:2', model: 'acme/free-1', generatedAt: 2, text: 'Other.', label: 'generated' },
    });
    const before = f.store.listEvents({ limit: 100 }).length;
    const res = await request(f.port, 'GET', '/v1/learning/explanations?taskId=t1', f.token);
    assert.equal(res.status, 200);
    assert.equal(res.json.label, 'generated');
    const rows = res.json.explanations as Array<Record<string, unknown>>;
    assert.equal(rows.length, 1);
    assert.equal(rows[0]?.taskId, 't1');
    assert.equal(rows[0]?.label, 'generated');
    // Reads change nothing.
    assert.equal(f.store.listEvents({ limit: 100 }).length, before);
  } finally {
    await f.server.close();
    f.cleanup();
  }
});

test('GET explanations without taskId is a bad request', async () => {
  const f = await setup({ seam });
  try {
    const res = await request(f.port, 'GET', '/v1/learning/explanations', f.token);
    assert.equal(res.status, 400);
  } finally {
    await f.server.close();
    f.cleanup();
  }
});
