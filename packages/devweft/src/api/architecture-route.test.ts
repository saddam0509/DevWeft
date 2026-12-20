// GET /v1/architecture (architect-tiers; ADR-017/018): read-scope, read-only
// plan for the Web UI and TUI. Unwired seam → 501; a throwing seam → 503;
// no token → 401. The api module runs no planner and opens no store.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import http from 'node:http';
import { openStore } from '../store/index.ts';
import { createApiServer, requireBearerToken } from './index.ts';
import type { ApiServer, ArchitectureSeam } from './index.ts';

function request(port: number, method: string, path: string, token?: string): Promise<{ status: number; json: Record<string, unknown> }> {
  return new Promise((resolve, reject) => {
    const req = http.request(
      { host: '127.0.0.1', port, method, path, headers: token ? { authorization: `Bearer ${token}` } : {} },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => {
          const body = Buffer.concat(chunks).toString('utf8');
          resolve({ status: res.statusCode ?? 0, json: body === '' ? {} : JSON.parse(body) as Record<string, unknown> });
        });
      },
    );
    req.on('error', reject);
    req.end();
  });
}

const VIEW = {
  source: 'built-in',
  issues: [],
  weight: 'standard',
  plan: { step: 'standard', onBackup: true, handbackAt: 1700000000000, activeArchitect: { tierId: 'codex', label: 'Codex', model: 'openai/gpt-5.5' } },
};

async function setup(seam?: ArchitectureSeam): Promise<{ port: number; token: string; cleanup(): Promise<void> }> {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-architecture-api-'));
  const store = openStore(join(dir, 'devweft.db'));
  const tokenFile = join(dir, 'api-token');
  const token = requireBearerToken(tokenFile);
  const server: ApiServer = createApiServer({ store, tokenFile, ...(seam ? { architecture: seam } : {}) });
  const { port } = await server.listen();
  return {
    port,
    token,
    async cleanup() {
      await server.close();
      store.close();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

test('GET /v1/architecture returns the plan (read scope)', async () => {
  const f = await setup({ view: () => VIEW });
  try {
    const res = await request(f.port, 'GET', '/v1/architecture', f.token);
    assert.equal(res.status, 200);
    assert.equal(res.json.source, 'built-in');
    const plan = res.json.plan as Record<string, unknown>;
    assert.equal(plan.onBackup, true);
    assert.equal((plan.activeArchitect as Record<string, unknown>).tierId, 'codex');
  } finally {
    await f.cleanup();
  }
});

test('GET /v1/architecture without a token is refused and reports nothing', async () => {
  const f = await setup({ view: () => VIEW });
  try {
    const res = await request(f.port, 'GET', '/v1/architecture');
    assert.equal(res.status, 401);
    assert.equal('plan' in res.json, false);
  } finally {
    await f.cleanup();
  }
});

test('GET /v1/architecture with no seam answers 501 and a throwing seam answers 503', async () => {
  const unwired = await setup();
  try {
    assert.equal((await request(unwired.port, 'GET', '/v1/architecture', unwired.token)).status, 501);
  } finally {
    await unwired.cleanup();
  }
  const broken = await setup({
    view: () => {
      throw new Error('architecture unreadable');
    },
  });
  try {
    const res = await request(broken.port, 'GET', '/v1/architecture', broken.token);
    assert.equal(res.status, 503);
    assert.equal((res.json.error as Record<string, unknown>).code, 'architecture-unavailable');
  } finally {
    await broken.cleanup();
  }
});

test('GET /v1/architecture accepts a valid weight and passes it to the seam', async () => {
  const seen: string[] = [];
  const f = await setup({ view: (w?: string) => { seen.push(w ?? '<none>'); return VIEW; } });
  try {
    const res = await request(f.port, 'GET', '/v1/architecture?weight=heavy', f.token);
    assert.equal(res.status, 200);
    assert.deepEqual(seen, ['heavy']);
  } finally {
    await f.cleanup();
  }
});

test('GET /v1/architecture refuses an unknown weight with 400', async () => {
  const f = await setup({ view: () => VIEW });
  try {
    const res = await request(f.port, 'GET', '/v1/architecture?weight=foo', f.token);
    assert.equal(res.status, 400);
  } finally {
    await f.cleanup();
  }
});
