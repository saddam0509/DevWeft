import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { loadConfig } from '../config/index.ts';
import type { Config } from '../config/index.ts';
import { readGatewayToken, createServeGateway, ServeHandler } from './serve.ts';
import { gatewayTokenDoctorInfo } from './doctor.ts';

// M2-08a tasks 1.4/1.5: owner-only gateway token file, doctor reporting,
// and the controller-enforced catalogue refresh. The token must never
// appear in errors, logs or API responses.

const dirs: string[] = [];

afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true, maxRetries: 40, retryDelay: 100 });
});

function tempDir(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  dirs.push(dir);
  return dir;
}

function freshStore(): Store {
  return openStore(join(tempDir('devweft-serve-gw-'), 'devweft.db'), { now: () => 1000 });
}

function makeConfig(body: Record<string, unknown>): Config {
  const dir = tempDir('devweft-serve-gw-cfg-');
  mkdirSync(join(dir, 'config'), { recursive: true });
  const userFile = join(dir, 'config', 'config.json');
  writeFileSync(userFile, JSON.stringify({ $schema: 'urn:devweft:schema:config:v1', ...body }));
  return loadConfig({ userFile });
}

const skipPosix = { skip: process.platform === 'win32' };

test('group-readable token file is refused (scenario: Group-readable token file is refused)', skipPosix, () => {
  const configRoot = tempDir('devweft-serve-gw-token-');
  const tokenPath = join(configRoot, 'gateway-token');
  writeFileSync(tokenPath, 'super-secret-token\n', { mode: 0o600 });
  chmodSync(tokenPath, 0o644);

  const read = readGatewayToken(configRoot);
  assert.ok('refused' in read);
  assert.match(read.refused, /owner-only|mode/);

  const info = gatewayTokenDoctorInfo(configRoot);
  assert.equal(info.status, 'warn');
  assert.equal(info.refusedReason, read.refused);
  assert.equal(info.present, true);

  // The token value never appears in the reader result, errors or doctor info.
  const exposed = JSON.stringify({ read, info });
  assert.ok(!exposed.includes('super-secret-token'), 'token must not leak into results');

  const gateway = createServeGateway(configRoot, 'http://127.0.0.1:20128');
  gateway?.close();
});

test('owner-only token file is read and trimmed; absent file is not an error', skipPosix, () => {
  const configRoot = tempDir('devweft-serve-gw-token2-');
  const tokenPath = join(configRoot, 'gateway-token');
  writeFileSync(tokenPath, '  tok-abc  \n', { mode: 0o600 });
  assert.deepEqual(readGatewayToken(configRoot), { token: 'tok-abc' });

  const info = gatewayTokenDoctorInfo(configRoot);
  assert.equal(info.status, 'ok');
  assert.equal(info.present, true);
  assert.ok(info.fallbackWarning?.includes('file fallback'));

  const emptyRoot = tempDir('devweft-serve-gw-token3-');
  assert.deepEqual(readGatewayToken(emptyRoot), { absent: true });
  assert.equal(gatewayTokenDoctorInfo(emptyRoot).status, 'ok');
});

test('refresh is refused when not opted in, with no fetch (scenario: Controller refuses refresh when not opted in)', async () => {
  const store = freshStore();
  let fetched = false;
  const config = makeConfig({ allowedRunners: [] });
  const handler = new ServeHandler(store, config, 'cli', tempDir('devweft-serve-gw-data-'), tempDir('devweft-serve-gw-root-'), {
    fetchSnapshot: async () => {
      fetched = true;
      return {};
    },
  });
  const res = await handler.handleCommand({
    method: 'POST',
    path: '/v1/catalogue/refresh',
    body: {},
    principal: { kind: 'cli', id: 'cli', scopes: ['local'] },
  } as never);
  assert.equal(res.status, 403);
  assert.equal((res.body as { error: { code: string } }).error.code, 'refresh-not-enabled');
  assert.equal(fetched, false, 'no network request when refresh is not opted in');
  store.close();
});

test('opted-in refresh with an injected fetch replaces the snapshot (scenario: Opted-in refresh updates the snapshot)', async () => {
  const store = freshStore();
  store.replaceCatalogueSnapshot([{ provider: 'acme', model: 'old-model', entry: {} }], 1000);
  const config = makeConfig({ allowedRunners: [], catalogueRefresh: true });
  const handler = new ServeHandler(store, config, 'cli', tempDir('devweft-serve-gw-data2-'), tempDir('devweft-serve-gw-root2-'), {
    fetchSnapshot: async () => ({
      globex: { models: { 'new-model': { cost: { input: 0, output: 0 }, tool_call: true } } },
    }),
  });
  const res = await handler.handleCommand({
    method: 'POST',
    path: '/v1/catalogue/refresh',
    body: {},
    principal: { kind: 'cli', id: 'cli', scopes: ['local'] },
  } as never);
  assert.equal(res.status, 200);
  const body = res.body as { refreshed: boolean; models: number };
  assert.equal(body.refreshed, true);
  const rows = store.listCatalogueSnapshot();
  assert.deepEqual(rows.map((r) => `${r.provider}/${r.model}`), ['globex/new-model']);
  store.close();
});

test('failed candidate rebuild records candidates-rebuild-failed and keeps previous candidates (correction 4)', async () => {
  const backing = freshStore();
  backing.replaceCatalogueSnapshot([{ provider: 'acme', model: 'free-model', entry: { cost: { input: 0, output: 0 }, limit: { context: 128000 }, tool_call: true } }], 1000);
  // A store facade whose snapshot read fails on demand (like a wedged DB):
  // the pipeline throws, the handler records the event and keeps the
  // previously rebuilt candidates.
  let failReads = false;
  const store = new Proxy(backing, {
    get(target, prop) {
      const value = Reflect.get(target, prop, target);
      if (prop === 'listCatalogueSnapshot' && failReads) {
        return () => {
          throw new Error('snapshot read exploded');
        };
      }
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });
  const config = makeConfig({ allowedRunners: ['acme/free-model'] });
  const handler = new ServeHandler(store, config, 'cli', tempDir('devweft-serve-gw-data3-'), tempDir('devweft-serve-gw-root3-'), {
    listing: async () => ({ models: ['acme/free-model'], source: 'runner' as const }),
  });
  const before = await handler.rebuildCandidates();
  assert.deepEqual(before.map((c) => `${c.provider}/${c.model}`), ['acme/free-model']);

  failReads = true;
  const after = await handler.rebuildCandidates();
  assert.deepEqual(after.map((c) => `${c.provider}/${c.model}`), ['acme/free-model'], 'previous candidates are kept');

  failReads = false;
  const events = backing.listEvents({ limit: 100 });
  const failed = events.find((e) => e.kind === 'candidates-rebuild-failed');
  assert.ok(failed, 'a candidates-rebuild-failed event is recorded');
  assert.match(JSON.stringify(failed.payload), /snapshot read exploded/);
  backing.close();
});

test('unreachable gateway request carries no token in output (scenario: Token never appears in output)', async () => {
  const configRoot = tempDir('devweft-serve-gw-token4-');
  const tokenPath = join(configRoot, 'gateway-token');
  writeFileSync(tokenPath, 'tok-should-never-leak\n', { mode: 0o600 });
  const gateway = createServeGateway(configRoot, 'http://127.0.0.1:1');
  assert.ok(gateway);
  const route = await gateway.resolveRoute('my-alias');
  const exposed = JSON.stringify(route);
  assert.ok(!exposed.includes('tok-should-never-leak'), 'token must not appear in gateway output');
  assert.equal(route.members, undefined);
  gateway.close();
});

test('startup-seeded candidates are not pinned: a later rebuild replaces them (scenario: Evidence changes take effect without restart)', async () => {
  const store = freshStore();
  const config = makeConfig({ allowedRunners: ['acme/model-a'] });
  const handler = new ServeHandler(store, config, 'cli', tempDir('devweft-serve-gw-data-'), undefined, {
    listing: async () => ({ models: ['acme/model-a'], source: 'runner' }),
  });
  const seeded = [{ provider: 'seed', model: 'stale', entry: {}, listed: false }];
  handler.seedCandidates(seeded);
  const rebuilt = await handler.rebuildCandidates();
  assert.deepEqual(rebuilt.map((c) => `${c.provider}/${c.model}`), ['acme/model-a']);
  handler.closeKnowledgeIndex();
  store.close();
});
