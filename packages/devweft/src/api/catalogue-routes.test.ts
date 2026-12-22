import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import http from 'node:http';
import { openStore } from '../store/index.ts';
import { reloadCatalogueFromFiles } from '../catalogue/index.ts';
import { admit, createApiServer, requireBearerToken } from './index.ts';
import type { ApiServer, TaskCommandHandler } from './index.ts';

interface Resp { status: number; body: string }

function request(port: number, method: string, path: string, token?: string): Promise<Resp> {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        host: '127.0.0.1', port, method, path,
        headers: {
          host: `127.0.0.1:${port}`,
          ...(token !== undefined ? { authorization: `Bearer ${token}` } : {}),
        },
      },
      (res) => {
        let data = '';
        res.on('data', (c: Buffer) => { data += c.toString('utf8'); });
        res.on('end', () => resolve({ status: res.statusCode ?? 0, body: data }));
      },
    );
    req.on('error', reject);
    req.end();
  });
}

async function withServer(
  fn: (ctx: { store: ReturnType<typeof openStore>; port: number; token: string; dir: string }) => Promise<void>,
  options: {
    seedStore?: (store: ReturnType<typeof openStore>) => void;
    handlers?: TaskCommandHandler;
  } = {},
): Promise<void> {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-api-cat-'));
  const tokenFile = join(dir, 'config', 'api-token');
  const token = requireBearerToken(tokenFile);
  const store = openStore(join(dir, 'devweft.db'));
  options.seedStore?.(store);
  const server: ApiServer = createApiServer({
    store,
    tokenFile,
    ...(options.handlers !== undefined ? { handlers: options.handlers } : {}),
  });
  const { port } = await server.listen();
  try {
    await fn({ store, port, token, dir });
  } finally {
    await server.close();
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
}

test('GET /v1/catalogue with no snapshot returns 404 catalogue_missing (scenario: Catalogue endpoint returns missing catalogue only when no snapshot exists)', async () => {
  await withServer(async ({ port, token }) => {
    const res = await request(port, 'GET', '/v1/catalogue', token);
    assert.equal(res.status, 404);
    assert.match(res.body, /catalogue_missing/);
  });
});

test('GET /v1/catalogue, /v1/overlay, /v1/models serve the stored catalogue (scenario: CLI shows catalogue providers)', async () => {
  await withServer(async ({ port, token }) => {
    const cat = await request(port, 'GET', '/v1/catalogue', token);
    assert.equal(cat.status, 200);
    const parsed = JSON.parse(cat.body) as { status: string; providers: string[] };
    assert.equal(parsed.status, 'ok');
    assert.deepEqual(parsed.providers, ['acme']);
    const models = await request(port, 'GET', '/v1/models', token);
    assert.equal(models.status, 200);
    assert.match(models.body, /free-model/);
    const overlay = await request(port, 'GET', '/v1/overlay', token);
    assert.equal(overlay.status, 200);
    assert.match(overlay.body, /api-key/);
    // Read-only: POST on the catalogue view itself is not admitted.
    const post = await request(port, 'POST', '/v1/catalogue', token);
    assert.equal(post.status, 405);
  }, {
    seedStore: (store) => {
      store.replaceCatalogueSnapshot([
        { provider: 'acme', model: 'free-model', entry: { cost: { input: 0, output: 0 }, tool_call: true } },
      ], 1000);
      store.replaceOverlayRows([
        { provider: 'acme', model: 'free-model', access: 'api-key', trainsOnPrompts: false, source: 'local', verifiedBy: 'owner' },
      ]);
    },
  });
});

test('failed refresh keeps serving previous snapshot with refresh_failure status (scenario: Refresh failure keeps serving the previous snapshot)', async () => {
  await withServer(async ({ port, token }) => {
    const res = await request(port, 'GET', '/v1/catalogue', token);
    assert.equal(res.status, 200);
    const parsed = JSON.parse(res.body) as { status: string; snapshotAt: number };
    assert.equal(parsed.status, 'refresh_failure');
    assert.equal(parsed.snapshotAt, 1000);
  }, {
    seedStore: (store) => {
      store.replaceCatalogueSnapshot([
        { provider: 'acme', model: 'free-model', entry: { tool_call: true } },
      ], 1000);
      store.setCatalogueMeta('last_refresh', 'refresh_failure');
    },
  });
});

test('POST /v1/catalogue/refresh without an injected handler returns 501 not-implemented', async () => {
  await withServer(async ({ port, token }) => {
    const res = await request(port, 'POST', '/v1/catalogue/refresh', token);
    assert.equal(res.status, 501);
    assert.match(res.body, /not-implemented/);
  });
});

test('catalogue refresh route requires local scope: a read-only principal is refused (scope model)', () => {
  const res = admit(
    {
      method: 'POST',
      headers: { host: '127.0.0.1:65535' },
      authorities: new Set(['127.0.0.1:65535']),
      origins: new Set(['http://127.0.0.1:65535']),
      bearerToken: 'token',
      hasUiSession: () => false,
      principalOverride: { kind: 'remote', id: 'device-1', scopes: ['read'] },
    },
    { scope: 'local' },
  );
  assert.deepEqual(res, { ok: false, status: 403, code: 'insufficient-scope' });
});

test('POST /v1/catalogue/refresh delegates to the injected handler and reloads the snapshot', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-api-cat-refresh-'));
  const tokenFile = join(dir, 'config', 'api-token');
  const token = requireBearerToken(tokenFile);
  const configRoot = join(dir, 'config');
  mkdirSync(configRoot, { recursive: true });
  writeFileSync(join(configRoot, 'catalogue-snapshot.json'), JSON.stringify({
    acme: { models: { 'free-model': { cost: { input: 0, output: 0 }, tool_call: true } } },
  }));
  const store = openStore(join(dir, 'devweft.db'));
  const handlers: TaskCommandHandler = {
    handleCommand: (request) => {
      if (request.path !== '/v1/catalogue/refresh') {
        return { status: 404, body: { error: { code: 'not-found', message: 'unknown command path' } } };
      }
      reloadCatalogueFromFiles(store, configRoot);
      return { status: 200, body: { refreshed: true } };
    },
  };
  const server: ApiServer = createApiServer({ store, tokenFile, handlers });
  const { port } = await server.listen();
  try {
    const ok = await request(port, 'POST', '/v1/catalogue/refresh', token);
    assert.equal(ok.status, 200);
    assert.equal(store.listCatalogueSnapshot().length, 1);

    // The route requires `local` scope: an unauthenticated request is refused
    // before the handler runs.
    const unauthenticated = await request(port, 'POST', '/v1/catalogue/refresh');
    assert.equal(unauthenticated.status, 401);
    assert.match(unauthenticated.body, /unauthenticated/);
  } finally {
    await server.close();
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('GET /v1/model-verdicts serves the injected scheduler verdicts, 501 without them (web-ux-pass-1 U13)', async () => {
  await withServer(async ({ port, token }) => {
    assert.equal((await request(port, 'GET', '/v1/model-verdicts', token)).status, 501);
  });
  const dir = mkdtempSync(join(tmpdir(), 'devweft-api-verdicts-'));
  const tokenFile = join(dir, 'config', 'api-token');
  const token = requireBearerToken(tokenFile);
  const store = openStore(join(dir, 'devweft.db'));
  const verdict = { provider: 'omniroute', model: 'coding-free-fallback', eligible: true, reasons: [], toolCall: true };
  const server = createApiServer({ store, tokenFile, modelVerdicts: () => [verdict] });
  const { port } = await server.listen();
  try {
    const res = await request(port, 'GET', '/v1/model-verdicts', token);
    assert.equal(res.status, 200);
    assert.deepEqual((JSON.parse(res.body) as { rows: unknown[] }).rows, [verdict]);
    assert.equal((await request(port, 'GET', '/v1/model-verdicts')).status, 401);
  } finally {
    await server.close();
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
