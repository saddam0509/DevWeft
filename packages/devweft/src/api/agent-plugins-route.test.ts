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

// M10-01 (ADR-042; ADR-017/018): the plugins catalogue is read-scope;
// install is local-scope plus the human-principal gate; the body is
// validated before delegation; absent seam answers 501; unauthenticated
// answers 401; a remote principal is refused before the seam runs.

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
  installCalls: Array<Record<string, unknown>>;
  cleanup(): Promise<void>;
}

const OFFERS = [
  {
    id: 'tokeneconomizer',
    name: 'TokenEconomizer',
    licence: 'MIT',
    summary: 'Cuts session cost.',
    changes: ['Installs session hooks.'],
    agents: [{ agent: 'claude-code', installed: true, installable: true, reason: null }],
  },
];

async function setup(opts: { wired?: boolean } = {}): Promise<Fixture> {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-agent-plugins-api-'));
  const store = openStore(join(dir, 'devweft.db'));
  const tokenFile = join(dir, 'api-token');
  const token = requireBearerToken(tokenFile);
  const installCalls: Array<Record<string, unknown>> = [];
  const server = createApiServer({
    store,
    tokenFile,
    ...(opts.wired
      ? {
          agentPlugins: {
            async catalogue() {
              return OFFERS;
            },
            async install(input: {
              pluginId: string;
              agent: string;
              confirm: boolean;
              principalKind: string;
              principalScopes: readonly string[];
            }) {
              installCalls.push({ ...input, principalScopes: [...input.principalScopes] });
              return { ok: true, detail: 'installed', commands: [['claude', 'plugin', 'install', 'x']] };
            },
          },
        }
      : {}),
  });
  const { port } = await server.listen();
  return {
    dir,
    store,
    server,
    port,
    token,
    installCalls,
    cleanup: async () => {
      await server.close();
      store.close();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

test('catalogue read returns the offers; install delegates with the validated body', async () => {
  const fx = await setup({ wired: true });
  try {
    const cat = await request(fx.port, 'GET', '/v1/setup/plugins', fx.token);
    assert.equal(cat.status, 200, cat.raw);
    const plugins = cat.json['plugins'] as Array<Record<string, unknown>>;
    assert.equal(plugins[0]?.['id'], 'tokeneconomizer');

    const inst = await request(fx.port, 'POST', '/v1/setup/plugins/tokeneconomizer/install', fx.token, {
      agent: 'claude-code',
      confirm: true,
    });
    assert.equal(inst.status, 200, inst.raw);
    assert.equal(inst.json['ok'], true);
    assert.deepEqual(inst.json['commands'], [['claude', 'plugin', 'install', 'x']]);
    assert.equal(fx.installCalls.length, 1);
    assert.equal(fx.installCalls[0]?.['pluginId'], 'tokeneconomizer');
    assert.equal(fx.installCalls[0]?.['agent'], 'claude-code');
    assert.equal(fx.installCalls[0]?.['confirm'], true);
    assert.equal(fx.installCalls[0]?.['principalKind'], 'cli');

    const unconfirmed = await request(fx.port, 'POST', '/v1/setup/plugins/tokeneconomizer/install', fx.token, {
      agent: 'claude-code',
    });
    assert.equal(unconfirmed.status, 200, unconfirmed.raw);
    assert.equal(fx.installCalls.at(-1)?.['confirm'], false, 'missing confirm reaches the seam as false and is refused there');
  } finally {
    await fx.cleanup();
  }
});

test('install validates body types before delegating', async () => {
  const fx = await setup({ wired: true });
  try {
    const badAgent = await request(fx.port, 'POST', '/v1/setup/plugins/tokeneconomizer/install', fx.token, {
      agent: 42,
      confirm: true,
    });
    assert.equal(badAgent.status, 400, badAgent.raw);
    assert.equal((badAgent.json['error'] as Record<string, unknown> | undefined)?.['code'], 'bad-request');
    const badConfirm = await request(fx.port, 'POST', '/v1/setup/plugins/tokeneconomizer/install', fx.token, {
      agent: 'claude-code',
      confirm: 'yes',
    });
    assert.equal(badConfirm.status, 400, badConfirm.raw);
    assert.equal(fx.installCalls.length, 0, 'seam never ran on malformed bodies');
  } finally {
    await fx.cleanup();
  }
});

test('plugins routes refuse unauthenticated; absent seam answers 501', async () => {
  const fx = await setup({});
  try {
    const noAuthList = await request(fx.port, 'GET', '/v1/setup/plugins');
    assert.equal(noAuthList.status, 401, noAuthList.raw);
    const noAuthInstall = await request(fx.port, 'POST', '/v1/setup/plugins/tokeneconomizer/install', undefined, {
      agent: 'claude-code',
      confirm: true,
    });
    assert.equal(noAuthInstall.status, 401, noAuthInstall.raw);
    const missing = await request(fx.port, 'GET', '/v1/setup/plugins', fx.token);
    assert.equal(missing.status, 501, missing.raw);
    assert.equal((missing.json['error'] as Record<string, unknown> | undefined)?.['code'], 'not-implemented');
    const missingInstall = await request(fx.port, 'POST', '/v1/setup/plugins/tokeneconomizer/install', fx.token, {
      agent: 'claude-code',
      confirm: true,
    });
    assert.equal(missingInstall.status, 501, missingInstall.raw);
  } finally {
    await fx.cleanup();
  }
});

test('human gate input: the admitted principal reaches the seam; remote admission is refused (admit level)', async () => {
  // The bearer token admits as a local-scoped cli principal; the seam
  // receives exactly that (kind + scopes) and applies the human gate
  // (covered at module level in agentplugins.test.ts). A remote
  // principal never holds `local` at admission, so the local-scoped
  // install route refuses it before any handler runs — asserted here
  // through the same admit() the server uses, with the test override.
  const { admit } = await import('./index.ts');
  const base = {
    method: 'POST',
    headers: { host: '127.0.0.1:9999', authorization: 'Bearer anything' },
    authorities: new Set(['127.0.0.1:9999']),
    origins: new Set(['http://127.0.0.1:9999']),
    bearerToken: 'bearer-token-value',
    hasUiSession: () => false,
  };
  const remote = admit({ ...base, principalOverride: { kind: 'remote', id: 'phone', scopes: ['read', 'local'] } }, { scope: 'local' });
  assert.equal(remote.ok, false, 'even a local-carrying remote principal fails the human gate shape');
  if (!remote.ok) assert.equal(remote.status, 403);

  const fx = await setup({ wired: true });
  try {
    const inst = await request(fx.port, 'POST', '/v1/setup/plugins/egm/install', fx.token, {
      agent: 'claude-code',
      confirm: true,
    });
    assert.equal(inst.status, 200, inst.raw);
    assert.equal(fx.installCalls[0]?.['principalKind'], 'cli');
    assert.ok(((fx.installCalls[0]?.['principalScopes'] ?? []) as string[]).includes('local'));
    assert.equal(fx.installCalls.length, 1);
  } finally {
    await fx.cleanup();
  }
});
