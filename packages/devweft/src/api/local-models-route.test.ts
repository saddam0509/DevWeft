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
import type { LocalModelsSeam } from './api.ts';

// R-N05 (DW-018/DW-016; ADR-018/021/023): GET /v1/local-models is read-scope
// admitted and returns the seam's recommendation rows + policy block.
// Unwired seam -> 501, throwing seam -> 503, no token -> refused; no store
// write, no network, no download.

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
  cleanup(): Promise<void>;
}

const seam: LocalModelsSeam = {
  async recommendations() {
    return {
      recommendations: [
        {
          provider: 'local',
          model: 'llama-7b-q4',
          fit: 'fits-gpu',
          requiredMb: 7500,
          quantBits: 4,
          contextTokens: 32768,
          toolSupport: 'supported',
          recommended: true,
          reasons: [],
          offer: { sizeMb: 4100, licence: 'MIT', needsApproval: true },
        },
        {
          provider: 'local',
          model: 'llama-70b-q8',
          fit: 'does-not-fit',
          requiredMb: 103364,
          quantBits: 8,
          contextTokens: 131072,
          toolSupport: 'supported',
          recommended: false,
          reasons: [],
          offer: { sizeMb: 71680, licence: 'unknown', needsApproval: true },
        },
      ],
      policy: { spendPolicy: 'free-only', approvalMode: 'manual' },
    };
  },
};

async function fixture(localModels?: LocalModelsSeam): Promise<Fixture> {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-localmodels-'));
  const store = openStore(join(dir, 'devweft.db'));
  const tokenFile = join(dir, 'api-token');
  const token = requireBearerToken(tokenFile); // creates the token file when absent
  const server = createApiServer({
    store,
    tokenFile,
    ...(localModels !== undefined ? { localModels } : {}),
  });
  const { port } = await server.listen();
  return {
    dir,
    store,
    server,
    port,
    token,
    async cleanup() {
      await server.close();
      store.close();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

test('GET /v1/local-models returns recommendations and policy (read scope)', async () => {
  const f = await fixture(seam);
  try {
    const res = await request(f.port, 'GET', '/v1/local-models', f.token);
    assert.equal(res.status, 200, JSON.stringify(res.json));
    const recs = res.json.recommendations as Array<Record<string, unknown>>;
    assert.equal(recs.length, 2);
    assert.equal(recs[0]?.model, 'llama-7b-q4');
    assert.equal(recs[0]?.recommended, true);
    assert.equal(recs[1]?.fit, 'does-not-fit');
    assert.equal(recs[1]?.recommended, false);
    const policy = res.json.policy as Record<string, unknown>;
    assert.equal(policy.spendPolicy, 'free-only');
    assert.equal(policy.approvalMode, 'manual');
    assert.equal(f.store.listEvents({ limit: 100 }).length, 0);
  } finally {
    await f.cleanup();
  }
});

test('GET /v1/local-models without a bearer token is refused', async () => {
  const f = await fixture(seam);
  try {
    const res = await request(f.port, 'GET', '/v1/local-models');
    assert.notEqual(res.status, 200);
  } finally {
    await f.cleanup();
  }
});

test('GET /v1/local-models with no seam wired answers 501', async () => {
  const f = await fixture();
  try {
    const res = await request(f.port, 'GET', '/v1/local-models', f.token);
    assert.equal(res.status, 501, JSON.stringify(res.json));
  } finally {
    await f.cleanup();
  }
});

test('GET /v1/local-models with a throwing seam answers 503', async () => {
  const throwing: LocalModelsSeam = {
    async recommendations() {
      throw new Error('probe broke');
    },
  };
  const f = await fixture(throwing);
  try {
    const res = await request(f.port, 'GET', '/v1/local-models', f.token);
    assert.equal(res.status, 503, JSON.stringify(res.json));
  } finally {
    await f.cleanup();
  }
});
