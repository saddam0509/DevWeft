import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import http from 'node:http';
import { openStore } from '../store/index.ts';
import type { StoredResourceRecord } from '../store/index.ts';
import { createApiServer, requireBearerToken } from '../api/index.ts';
import type { ApiServer } from '../api/index.ts';
import { SEED_RESOURCES } from '../resources/index.ts';
import type { CliIo } from './index.ts';
import { Platform } from '../platform/index.ts';
import type { DataRoots } from '../platform/index.ts';
import { runResourceList } from './resources.ts';
import type { LoopbackClient } from './client.ts';
import type { ClientOutcome } from './client.ts';

interface Resp {
  status: number;
  body: string;
}

function request(
  port: number,
  method: string,
  path: string,
  token?: string,
  body?: string,
): Promise<Resp> {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        host: '127.0.0.1',
        port,
        method,
        path,
        headers: {
          host: `127.0.0.1:${port}`,
          ...(token !== undefined ? { authorization: `Bearer ${token}` } : {}),
          ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
        },
      },
      (res) => {
        let data = '';
        res.on('data', (c: Buffer) => {
          data += c.toString('utf8');
        });
        res.on('end', () => resolve({ status: res.statusCode ?? 0, body: data }));
      },
    );
    req.on('error', reject);
    if (body !== undefined) req.write(body);
    req.end();
  });
}

function asStored(r: {
  resource_id: string;
  category: string;
  provider: string;
  plan: string;
  license_or_terms: string;
  cost_class: string;
  currency?: string;
  known_limits?: string;
  usage_status?: string;
  requires_card?: boolean;
  regions?: string[];
  commercial_use?: boolean;
  data_policy?: string;
  expires_at?: number;
  last_verified_at: number;
  source_urls: string[];
  trust_state: string;
  alternatives?: string[];
  approval_scope?: string;
}): StoredResourceRecord {
  return {
    resource_id: r.resource_id,
    category: r.category,
    provider: r.provider,
    plan: r.plan,
    license_or_terms: r.license_or_terms,
    cost_class: r.cost_class,
    currency: r.currency ?? null,
    known_limits: r.known_limits ?? null,
    usage_status: r.usage_status ?? null,
    requires_card: r.requires_card ?? null,
    regions: r.regions ?? null,
    commercial_use: r.commercial_use ?? null,
    data_policy: r.data_policy ?? null,
    expires_at: r.expires_at ?? null,
    last_verified_at: r.last_verified_at,
    source_urls: r.source_urls,
    trust_state: r.trust_state,
    alternatives: r.alternatives ?? null,
    approval_scope: r.approval_scope ?? null,
  };
}

/** Secret-signalling substrings the routes must never return (FR-02/D3). */
const FORBIDDEN = [
  /api[-_ ]?key/i,
  /secret/i,
  /bearer/i,
  /token/i,
  /credential/i,
  /password/i,
  /sk-[A-Za-z0-9]/,
  /ghp_[A-Za-z0-9]/,
  /AKIA[0-9A-Z]{12,}/,
];

function assertNoSecrets(body: string, context: string): void {
  for (const pattern of FORBIDDEN) {
    assert.doesNotMatch(body, pattern, `${context} must not contain a secret-like token: ${pattern}`);
  }
}

async function withServer(
  fn: (ctx: { port: number; token: string; dir: string }) => Promise<void>,
  options: {
    seedStore?: (store: ReturnType<typeof openStore>) => void;
  } = {},
): Promise<void> {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-api-resources-'));
  const tokenFile = join(dir, 'config', 'api-token');
  const token = requireBearerToken(tokenFile);
  const store = openStore(join(dir, 'devweft.db'));
  options.seedStore?.(store);
  const server: ApiServer = createApiServer({ store, tokenFile });
  const { port } = await server.listen();
  try {
    await fn({ port, token, dir });
  } finally {
    await server.close();
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
}

test('GET /v1/resources with no records returns 404 catalogue_missing (provider-catalogue precedent)', async () => {
  await withServer(async ({ port, token }) => {
    const res = await request(port, 'GET', '/v1/resources', token);
    assert.equal(res.status, 404);
    assert.match(res.body, /catalogue_missing/);
  });
});

test('GET /v1/resources returns stored records without credentials and is read-only', async () => {
  await withServer(
    async ({ port, token }) => {
      const res = await request(port, 'GET', '/v1/resources', token);
      assert.equal(res.status, 200);
      const parsed = JSON.parse(res.body) as {
        rows: Array<{ resource_id: string; provider: string; plan: string; cost_class: string; trust_state: string }>;
        total: number;
      };
      assert.equal(parsed.total, 1);
      assert.equal(parsed.rows.length, 1);
      assert.equal(parsed.rows[0]?.resource_id, 'cloudflare-pages-free-test');
      assert.equal(parsed.rows[0]?.provider, 'Cloudflare');
      assert.equal(parsed.rows[0]?.cost_class, 'free tier');
      assertNoSecrets(res.body, 'GET /v1/resources response');

      // Read-only: POST on the read view itself is not admitted.
      const post = await request(port, 'POST', '/v1/resources', token, '{}');
      assert.equal(post.status, 405);
    },
    {
      seedStore: (store) => {
        store.replaceResourceRecords([
          asStored({
            resource_id: 'cloudflare-pages-free-test',
            category: 'frontend hosting',
            provider: 'Cloudflare',
            plan: 'Pages Free (test fixture)',
            license_or_terms: 'free tier under reviewed terms',
            cost_class: 'free tier',
            last_verified_at: Date.UTC(2026, 11, 15),
            source_urls: ['https://developers.cloudflare.com/pages/functions/pricing/'],
            trust_state: 'trusted',
          }),
        ]);
      },
    },
  );
});

test('GET /v1/resources serves the shipped seed catalogue when seeded through the store port', async () => {
  await withServer(
    async ({ port, token }) => {
      const res = await request(port, 'GET', '/v1/resources?limit=1000&offset=0', token);
      assert.equal(res.status, 200);
      const parsed = JSON.parse(res.body) as { total: number; rows: Array<{ resource_id: string }> };
      assert.equal(parsed.total, SEED_RESOURCES.length);
      assert.equal(parsed.rows.length, SEED_RESOURCES.length);
      assertNoSecrets(res.body, 'GET /v1/resources seed response');
    },
    {
      seedStore: (store) => {
        store.replaceResourceRecords(SEED_RESOURCES.map(asStored));
      },
    },
  );
});

test('GET /v1/resources without a bearer token is refused (401 unauthenticated)', async () => {
  await withServer(
    async ({ port }) => {
      const res = await request(port, 'GET', '/v1/resources');
      assert.equal(res.status, 401);
      assert.match(res.body, /unauthenticated/);
    },
    {
      seedStore: (store) => {
        store.replaceResourceRecords([asStored(SEED_RESOURCES[0] as never)]);
      },
    },
  );
});

function ioFor(home: string): { io: CliIo; out: string[]; err: string[] } {
  const out: string[] = [];
  const err: string[] = [];
  const io: CliIo = {
    stdout: (t) => {
      out.push(t);
    },
    stderr: (t) => {
      err.push(t);
    },
    prompt: async () => '',
    cwd: home,
    env: { DEVWEFT_HOME: home },
  };
  return { io, out, err };
}

function rootsFor(home: string): DataRoots {
  return Platform.paths({ home, env: { DEVWEFT_HOME: home }, cwd: home });
}

/** Minimal LoopbackClient-alike backed by a live API server (real HTTP). */
function loopbackClientFor(port: number, token: string): LoopbackClient {
  const client = Object.create(
    Object.getPrototypeOf(Object.create(null)),
  ) as LoopbackClient;
  const request = async <T>(method: string, path: string): Promise<ClientOutcome<T>> => {
    const resp = await requestHttp(port, method, path, token);
    if (resp.status < 200 || resp.status >= 300) {
      return { ok: false, exitCode: 1, message: `HTTP ${resp.status}: ${resp.body}` };
    }
    return { ok: true, value: JSON.parse(resp.body) as T };
  };
  (client as unknown as { request: typeof request }).request = request;
  return client;
}

function requestHttp(
  port: number,
  method: string,
  path: string,
  token: string,
): Promise<Resp> {
  return request(port, method, path, token);
}

test('documented CLI command `devweft resource list` returns records without credentials end-to-end', async () => {
  await withServer(
    async ({ port, token, dir }) => {
      const roots = rootsFor(dir);
      const { io, out, err } = ioFor(dir);
      const code = await runResourceList(
        {
          roots,
          json: false,
          host: '127.0.0.1',
          port,
          connect: async () => ({ ok: true as const, value: loopbackClientFor(port, token) }),
        },
        io,
      );
      assert.equal(code, 0, `expected 0, stderr: ${err.join('')}`);
      const text = out.join('');
      assert.match(text, /cloudflare-pages-free/);
      assert.match(text, /Cloudflare\//);
      assert.match(text, /trust: trusted/);
      assertNoSecrets(text, 'devweft resource list output');
    },
    {
      seedStore: (store) => {
        store.replaceResourceRecords([
          asStored({
            resource_id: 'cloudflare-pages-free',
            category: 'frontend hosting',
            provider: 'Cloudflare',
            plan: 'Pages Free',
            license_or_terms: 'free tier under reviewed terms',
            cost_class: 'free tier',
            last_verified_at: Date.UTC(2026, 11, 15),
            source_urls: ['https://developers.cloudflare.com/pages/functions/pricing/'],
            trust_state: 'trusted',
          }),
        ]);
      },
    },
  );
});

test('devweft resource list --json prints one JSON record per line, still without credentials', async () => {
  await withServer(
    async ({ port, token, dir }) => {
      const roots = rootsFor(dir);
      const { io, out, err } = ioFor(dir);
      const code = await runResourceList(
        {
          roots,
          json: true,
          host: '127.0.0.1',
          port,
          connect: async () => ({ ok: true as const, value: loopbackClientFor(port, token) }),
        },
        io,
      );
      assert.equal(code, 0, `expected 0, stderr: ${err.join('')}`);
      const lines = out.join('').trim().split('\n').filter((l) => l !== '');
      assert.equal(lines.length, 1);
      const parsed = JSON.parse(lines[0] ?? '') as { resource_id: string; cost_class: string };
      assert.equal(parsed.resource_id, 'cloudflare-pages-free');
      assert.equal(parsed.cost_class, 'free tier');
      assertNoSecrets(out.join(''), 'devweft resource list --json output');
    },
    {
      seedStore: (store) => {
        store.replaceResourceRecords([
          asStored({
            resource_id: 'cloudflare-pages-free',
            category: 'frontend hosting',
            provider: 'Cloudflare',
            plan: 'Pages Free',
            license_or_terms: 'free tier under reviewed terms',
            cost_class: 'free tier',
            last_verified_at: Date.UTC(2026, 11, 15),
            source_urls: ['https://developers.cloudflare.com/pages/functions/pricing/'],
            trust_state: 'trusted',
          }),
        ]);
      },
    },
  );
});
