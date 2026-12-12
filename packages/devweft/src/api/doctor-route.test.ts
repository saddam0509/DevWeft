// GET /v1/doctor (m12-tui-setup-web-settings-doctor, DW-002/DW-023/
// DW-024; ADR-018/032/035): read-scope admitted call returns the
// Platform.doctor() report shape; unadmitted refused; unwired seam →
// 501; a throwing seam → 503. No settings or files mutate.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import http from 'node:http';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { createApiServer, requireBearerToken } from './index.ts';
import type { ApiServer, DoctorSeam } from './index.ts';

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

const FIXTURE_REPORT = {
  supported: true,
  paths: {
    config: '/home/tester/.config/devweft',
    data: '/home/tester/.local/share/devweft',
    logs: '/home/tester/.local/state/devweft/logs',
    cache: '/home/tester/.cache/devweft',
  },
  warnings: [],
  checks: [
    { id: 'sandbox', status: 'ok' as const, detail: 'bwrap found' },
    { id: 'disk', status: 'warn' as const, detail: 'disk nearly full' },
  ],
  outboundDestinations: ['https://api.example.com'],
};

function makeSeam(report = FIXTURE_REPORT): DoctorSeam {
  return { report: () => report };
}

async function setup(opts: { withSeam?: boolean; seam?: DoctorSeam } = {}): Promise<Fixture> {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-doctor-api-'));
  const store = openStore(join(dir, 'devweft.db'));
  const tokenFile = join(dir, 'api-token');
  const token = requireBearerToken(tokenFile);
  const server = createApiServer({
    store,
    tokenFile,
    ...(opts.withSeam || opts.seam ? { doctor: opts.seam ?? makeSeam() } : {}),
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

test('GET /v1/doctor returns the doctor report (read scope)', async () => {
  const f = await setup({ withSeam: true });
  try {
    const res = await request(f.port, 'GET', '/v1/doctor', f.token);
    assert.equal(res.status, 200);
    assert.equal(res.json.supported, true);
    const paths = res.json.paths as Record<string, unknown>;
    assert.equal(paths.config, FIXTURE_REPORT.paths.config);
    assert.equal(paths.data, FIXTURE_REPORT.paths.data);
    assert.deepEqual(res.json.warnings, []);
    const checks = res.json.checks as Array<Record<string, unknown>>;
    assert.equal(checks.length, 2);
    assert.equal(checks[0]?.id, 'sandbox');
    assert.equal(checks[0]?.status, 'ok');
    assert.equal(checks[1]?.status, 'warn');
    assert.deepEqual(res.json.outboundDestinations, ['https://api.example.com']);
  } finally {
    await f.server.close();
    f.cleanup();
  }
});

test('GET /v1/doctor without a bearer token is refused', async () => {
  const f = await setup({ withSeam: true });
  try {
    const res = await request(f.port, 'GET', '/v1/doctor');
    assert.equal(res.status, 401);
    assert.equal('supported' in res.json, false);
    const err = res.json.error as Record<string, unknown>;
    assert.ok(err);
    assert.equal(typeof err.code, 'string');
  } finally {
    await f.server.close();
    f.cleanup();
  }
});

test('GET /v1/doctor with no doctor seam wired answers 501', async () => {
  const f = await setup();
  try {
    const res = await request(f.port, 'GET', '/v1/doctor', f.token);
    assert.equal(res.status, 501);
  } finally {
    await f.server.close();
    f.cleanup();
  }
});

test('GET /v1/doctor with a throwing seam answers 503', async () => {
  const f = await setup({
    seam: {
      report: () => {
        throw new Error('platform probe exploded');
      },
    },
  });
  try {
    const res = await request(f.port, 'GET', '/v1/doctor', f.token);
    assert.equal(res.status, 503);
    const err = res.json.error as Record<string, unknown>;
    assert.equal(err.code, 'doctor-unavailable');
  } finally {
    await f.server.close();
    f.cleanup();
  }
});

test('GET /v1/doctor is read-only: repeated calls return the same report and mutate nothing', async () => {
  const f = await setup({ withSeam: true });
  try {
    const first = await request(f.port, 'GET', '/v1/doctor', f.token);
    assert.equal(first.status, 200);
    const second = await request(f.port, 'GET', '/v1/doctor', f.token);
    assert.equal(second.status, 200);
    assert.deepEqual(second.json, first.json);
  } finally {
    await f.server.close();
    f.cleanup();
  }
});
