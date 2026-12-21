// GET /v1/recovery (store recovery follow-ups; ADR-017/018): read-scope,
// read-only report of store health and the pre-migration snapshots. Unwired
// seam → 501; a throwing seam → 503; no token → 401.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import http from 'node:http';
import { openStore } from '../store/index.ts';
import { createApiServer, requireBearerToken } from './index.ts';
import type { ApiServer, RecoverySeam } from './index.ts';

function request(port: number, method: string, path: string, token?: string): Promise<{ status: number; json: Record<string, unknown> }> {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        host: '127.0.0.1',
        port,
        method,
        path,
        headers: { host: `127.0.0.1:${port}`, ...(token ? { authorization: `Bearer ${token}` } : {}) },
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

const REPORT = {
  ok: true,
  storeFile: '/home/tester/.local/share/devweft/devweft.db',
  schemaVersion: 29,
  latestSchemaVersion: 30,
  counts: { tasks: 2, events: 5, evidence: 1, projects: 1, schemaVersion: 29 },
  integrity: [],
  foreignKeyViolations: 0,
  sizes: { bytes: 4096, walBytes: 0, shmBytes: 0 },
  evidence: { rows: 1, files: 1, missingFiles: [], missingTotal: 0, untrackedFiles: [], untrackedTotal: 0, checkedDir: '/home/tester/.local/share/devweft/evidence' },
  snapshots: [{ file: '/home/tester/.local/share/devweft/devweft.db.pre-migration-v28.db', version: 28, bytes: 2048, createdAt: 1, verified: true, problems: [] }],
  problems: [],
};

async function setup(seam?: RecoverySeam): Promise<{ port: number; token: string; server: ApiServer; cleanup(): Promise<void> }> {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-recovery-api-'));
  const store = openStore(join(dir, 'devweft.db'));
  const tokenFile = join(dir, 'api-token');
  const token = requireBearerToken(tokenFile);
  const server = createApiServer({ store, tokenFile, ...(seam ? { recovery: seam } : {}) });
  const { port } = await server.listen();
  return {
    port,
    token,
    server,
    async cleanup() {
      await server.close();
      store.close();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

test('GET /v1/recovery returns the health report (read scope)', async () => {
  const f = await setup({ report: () => REPORT });
  try {
    const res = await request(f.port, 'GET', '/v1/recovery', f.token);
    assert.equal(res.status, 200);
    assert.equal(res.json.ok, true);
    assert.equal(res.json.schemaVersion, 29);
    const snapshots = res.json.snapshots as Array<Record<string, unknown>>;
    assert.equal(snapshots[0]?.version, 28);
    assert.equal(snapshots[0]?.verified, true);
  } finally {
    await f.cleanup();
  }
});

test('GET /v1/recovery without a token is refused and reports nothing', async () => {
  const f = await setup({ report: () => REPORT });
  try {
    const res = await request(f.port, 'GET', '/v1/recovery');
    assert.equal(res.status, 401);
    assert.equal('snapshots' in res.json, false);
  } finally {
    await f.cleanup();
  }
});

test('GET /v1/recovery with no seam answers 501 and a throwing seam answers 503', async () => {
  const unwired = await setup();
  try {
    assert.equal((await request(unwired.port, 'GET', '/v1/recovery', unwired.token)).status, 501);
  } finally {
    await unwired.cleanup();
  }
  const broken = await setup({
    report: () => {
      throw new Error('store unreadable');
    },
  });
  try {
    const res = await request(broken.port, 'GET', '/v1/recovery', broken.token);
    assert.equal(res.status, 503);
    assert.equal((res.json.error as Record<string, unknown>).code, 'recovery-unavailable');
  } finally {
    await broken.cleanup();
  }
});

test('GET /v1/recovery is read-only: two calls return the same report', async () => {
  const f = await setup({ report: () => REPORT });
  try {
    const first = await request(f.port, 'GET', '/v1/recovery', f.token);
    const second = await request(f.port, 'GET', '/v1/recovery', f.token);
    assert.deepEqual(second.json, first.json);
  } finally {
    await f.cleanup();
  }
});
