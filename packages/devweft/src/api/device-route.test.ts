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
import type { DeviceSeam } from './api.ts';

// M6-01 (design decision 5; DW-016, ADR-023): GET /v1/device is read-scope
// admitted and returns the profile + current recommendation. Unwired
// seam -> 501 like other unwired handlers; no store write, no network.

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

const seam: DeviceSeam = {
  async snapshot() {
    return {
      profile: {
        os: { value: 'linux/x64', source: 'os', confidence: 'measured' },
        cpus: { value: 8, source: 'os', confidence: 'measured' },
        totalRamMb: { value: 16384, source: 'os memory (totalmem)', confidence: 'measured' },
        freeRamMb: { value: 12288, source: 'os memory (freemem)', confidence: 'measured' },
        load1: { value: 0.5, source: 'os loadavg', confidence: 'measured' },
        freeDiskMb: { value: 51200, source: 'fs.statfs (data root)', confidence: 'measured' },
        nearlyFull: false,
        gpusList: [],
        gpusReading: { value: null, source: 'gpu probe', confidence: 'unknown', sourcesTried: ['gpu probe'] },
        tools: [],
        sandboxLevels: { value: ['L0', 'L1'], source: 'sandbox backend levels()', confidence: 'measured' },
        sandboxAvailability: [
          { level: 'L0', available: true, label: 'L0 (reduced isolation)' },
          { level: 'L1', available: true, label: 'L1' },
        ],
        cpuCount: 8,
      },
      maxWorkers: 4,
      recommendation: { workers: 4, reasons: ['configured maxWorkers cap (4) is the binding constraint'] },
      sandbox: { level: 'L1', label: 'L1', reasons: ['L1 is available on this device'] },
      running: 1,
    } as Awaited<ReturnType<DeviceSeam['snapshot']>>;
  },
};

async function setup(opts: { withSeam?: boolean } = {}): Promise<Fixture> {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-device-api-'));
  const store = openStore(join(dir, 'devweft.db'));
  const tokenFile = join(dir, 'api-token');
  const token = requireBearerToken(tokenFile); // creates the token file when absent
  const server = createApiServer({
    store,
    tokenFile,
    ...(opts.withSeam ? { device: seam } : {}),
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

test('GET /v1/device returns profile and recommendation (read scope)', async () => {
  const f = await setup({ withSeam: true });
  try {
    const res = await request(f.port, 'GET', '/v1/device', f.token);
    assert.equal(res.status, 200);
    const profile = res.json.profile as Record<string, unknown>;
    assert.ok(profile);
    assert.equal((profile.os as Record<string, unknown>).value, 'linux/x64');
    assert.equal((profile.freeRamMb as Record<string, unknown>).value, 12288);
    const rec = res.json.recommendation as Record<string, unknown>;
    assert.equal(rec.workers, 4);
    assert.equal(res.json.maxWorkers, 4);
    assert.equal((res.json.sandbox as Record<string, unknown>).level, 'L1');
  } finally {
    await f.server.close();
    f.cleanup();
  }
});

test('GET /v1/device without a bearer token is refused', async () => {
  const f = await setup({ withSeam: true });
  try {
    const res = await request(f.port, 'GET', '/v1/device');
    assert.equal(res.status, 401);
  } finally {
    await f.server.close();
    f.cleanup();
  }
});

test('GET /v1/device with no device seam wired answers 501', async () => {
  const f = await setup();
  try {
    const res = await request(f.port, 'GET', '/v1/device', f.token);
    assert.equal(res.status, 501);
  } finally {
    await f.server.close();
    f.cleanup();
  }
});
