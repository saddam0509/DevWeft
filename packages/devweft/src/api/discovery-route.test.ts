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

// M9-03 (ADR-041 decision 5; ADR-017/018/021): discovery read returns the
// cached report, refresh is local-only and rescans, the dashboard is built
// read-only from the store, and the provider test delegates one call.
// Absent seams answer 501; unauthenticated answers 401.

interface Resp {
  status: number;
  json: Record<string, unknown>;
  raw: string;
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
          ...(payload ? { 'content-type': 'application/json', 'content-length': String(Buffer.byteLength(payload)) } : {}),
        },
      },
      (res) => {
        let data = '';
        res.on('data', (c: Buffer) => { data += c.toString('utf8'); });
        res.on('end', () => {
          let json: Record<string, unknown> = {};
          try { json = JSON.parse(data) as Record<string, unknown>; } catch { /* keep {} */ }
          resolve({ status: res.statusCode ?? 0, json, raw: data });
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
  cleanup(): Promise<void>;
}

const REPORT_1 = {
  scannedAt: '2026-12-11T10:00:00.000Z',
  agents: [{ id: 'opencode', name: 'OpenCode', installed: true, path: '~/.opencode/bin/opencode', version: '1.2.3', signedIn: null, models: ['openai/gpt-5'] }],
  gateways: [{ id: 'omniroute', name: 'OmniRoute', url: 'http://127.0.0.1:20128', reachable: true, models: ['omni/auto'] }],
  localServers: [{ id: 'ollama', url: 'http://127.0.0.1:11434', reachable: true, models: [{ id: 'llama3.1:8b', sizeGb: 4.9 }] }],
  envKeys: [{ variable: 'OPENAI_API_KEY', provider: 'openai' }],
  device: { cpuCores: 8, memoryGb: 16, gpu: null, recommendedWorkers: 2 },
};
const REPORT_2 = { ...REPORT_1, scannedAt: '2026-12-11T11:00:00.000Z' };

async function setup(opts: { discovery?: boolean; dashboard?: boolean; test?: boolean; seed?: (store: Store) => void } = {}): Promise<Fixture> {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-discovery-api-'));
  const store = openStore(join(dir, 'devweft.db'));
  const tokenFile = join(dir, 'api-token');
  const token = requireBearerToken(tokenFile);
  if (opts.seed) opts.seed(store);
  let cached: typeof REPORT_1 | null = null;
  const server = createApiServer({
    store,
    tokenFile,
    ...(opts.discovery ? {
      discovery: {
        async scan(refresh: boolean) {
          if (refresh || cached === null) cached = refresh ? REPORT_2 : REPORT_1;
          return cached;
        },
      },
    } : {}),
    ...(opts.dashboard ? {
      dashboard: {
        async dashboard() {
          return {
            agents: [{ taskId: 't1', title: 'Fix bug', model: 'openai/gpt-5', role: null, state: 'running', startedAt: '2026-12-11T09:00:00.000Z', attempt: 1 }],
            taskCounts: { running: 1 },
            providers: [{ id: 'openai', healthy: null, quotaUsedPct: null }],
            recentEscalations: [{ taskId: 't1', at: '2026-12-11T09:30:00.000Z', reason: 'stall' }],
            freeRuns: 3,
            paidRuns: 1,
          };
        },
      },
    } : {}),
    ...(opts.test ? {
      connectionTest: {
        async test(input: { providerId: string; model?: string; keyId?: string }) {
          return { ok: true, latencyMs: 42, detail: `Connected to ${input.providerId}; 2 models listed.`, checkedAt: '2026-12-11T12:00:00.000Z' };
        },
      },
    } : {}),
  });
  const { port } = await server.listen();
  return {
    dir,
    store,
    server,
    port,
    token,
    cleanup: async () => {
      await server.close();
      store.close();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

test('discovery read returns the cached report; refresh rescans (local only)', async () => {
  const fx = await setup({ discovery: true });
  try {
    const read1 = await request(fx.port, 'GET', '/v1/setup/discovery', fx.token);
    assert.equal(read1.status, 200, read1.raw);
    assert.equal(read1.json['scannedAt'], REPORT_1.scannedAt);
    const read2 = await request(fx.port, 'GET', '/v1/setup/discovery', fx.token);
    assert.equal(read2.json['scannedAt'], REPORT_1.scannedAt, 'cached read does not rescan');

    const refreshed = await request(fx.port, 'POST', '/v1/setup/discovery/refresh', fx.token);
    assert.equal(refreshed.status, 200, refreshed.raw);
    assert.equal(refreshed.json['scannedAt'], REPORT_2.scannedAt, 'refresh rescans');

    const after = await request(fx.port, 'GET', '/v1/setup/discovery', fx.token);
    assert.equal(after.json['scannedAt'], REPORT_2.scannedAt, 'cache replaced by refresh');
  } finally {
    await fx.cleanup();
  }
});

test('discovery routes refuse unauthenticated and absent seams answer 501', async () => {
  const unwired = await setup({});
  try {
    const noAuth = await request(unwired.port, 'GET', '/v1/setup/discovery');
    assert.equal(noAuth.status, 401, noAuth.raw);
    const missing = await request(unwired.port, 'GET', '/v1/setup/discovery', unwired.token);
    assert.equal(missing.status, 501, missing.raw);
    assert.equal((missing.json['error'] as Record<string, unknown> | undefined)?.['code'], 'not-implemented');
  } finally {
    await unwired.cleanup();
  }
});

test('dashboard read returns the summary shape', async () => {
  const fx = await setup({ dashboard: true });
  try {
    const res = await request(fx.port, 'GET', '/v1/dashboard', fx.token);
    assert.equal(res.status, 200, res.raw);
    assert.deepEqual(res.json['taskCounts'], { running: 1 });
    const agents = res.json['agents'] as Array<Record<string, unknown>>;
    assert.equal(agents[0]?.['model'], 'openai/gpt-5');
    assert.equal(agents[0]?.['role'], null);
    const providers = res.json['providers'] as Array<Record<string, unknown>>;
    assert.equal(providers[0]?.['quotaUsedPct'], null);
    assert.equal(res.json['freeRuns'], 3);
    assert.equal(res.json['paidRuns'], 1);
    const esc = res.json['recentEscalations'] as Array<Record<string, unknown>>;
    assert.equal(esc[0]?.['reason'], 'stall');
  } finally {
    await fx.cleanup();
  }
});

test('provider test delegates with model/keyId and validates the body', async () => {
  const fx = await setup({ test: true });
  try {
    const ok = await request(fx.port, 'POST', '/v1/providers/openai/test', fx.token, { model: 'gpt-5', keyId: 'vault-1' });
    assert.equal(ok.status, 200, ok.raw);
    assert.equal(ok.json['ok'], true);
    assert.equal(ok.json['latencyMs'], 42);
    assert.match(String(ok.json['detail']), /Connected to openai/);

    const badBody = await request(fx.port, 'POST', '/v1/providers/openai/test', fx.token, { model: 42 });
    assert.equal(badBody.status, 400, badBody.raw);
    assert.equal((badBody.json['error'] as Record<string, unknown> | undefined)?.['code'], 'bad-request');

    const noAuth = await request(fx.port, 'POST', '/v1/providers/openai/test', undefined, {});
    assert.equal(noAuth.status, 401, noAuth.raw);
  } finally {
    await fx.cleanup();
  }
});

test('dashboard projectId: known passes through, unknown is 404, malformed is 400', async () => {
  const fx = await setup({ dashboard: true, seed: (store) => { store.addProject({ id: 'alpha', repositoryPath: '/tmp/alpha', targetBranch: 'main' }); } });
  try {
    const known = await request(fx.port, 'GET', '/v1/dashboard?projectId=alpha', fx.token);
    assert.equal(known.status, 200, known.raw);
    const unknown = await request(fx.port, 'GET', '/v1/dashboard?projectId=missing', fx.token);
    assert.equal(unknown.status, 404, unknown.raw);
    assert.match(unknown.raw, /not-found/);
    for (const bad of ['', '..%2Fx', 'a%20b', 'a..b', 'a.']) {
      const res = await request(fx.port, 'GET', `/v1/dashboard?projectId=${bad}`, fx.token);
      assert.equal(res.status, 400, `${bad}: ${res.raw}`);
    }
  } finally {
    await fx.cleanup();
  }
});
