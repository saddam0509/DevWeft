import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import http from 'node:http';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { createApiServer, requireBearerToken } from '../api/index.ts';
import type { ApiServer, Principal, TaskCommandRequest } from '../api/index.ts';
import { loadConfig } from '../config/index.ts';
import { loadReviewedOverlay } from '../models/index.ts';
import { Platform } from '../platform/index.ts';
import type { DataRoots } from '../platform/index.ts';
import { ServeHandler } from './serve.ts';
import { runnerDoctorInfo } from './doctor.ts';

// M9-05 (#88, ADR-041 decisions 3–4): POST /v1/overlay/entries and the
// recipe routes. Mutations are local-scope and human-gated server-side;
// overlay writes stamp review fields from the confirmation + clock,
// stay owner-only, and the running controller reloads them. Recipe
// apply requires a live plan id (10-minute expiry) and writes overlay
// entries only under confirmOverlay. An unwired seam answers 501.

interface Resp {
  status: number;
  body: string;
  json: Record<string, unknown>;
}

function request(
  port: number,
  method: string,
  path: string,
  options: { token?: string; body?: unknown } = {},
): Promise<Resp> {
  return new Promise((resolve, reject) => {
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const req = http.request(
      {
        host: '127.0.0.1',
        port,
        method,
        path,
        headers: {
          host: `127.0.0.1:${port}`,
          ...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
          ...(payload !== undefined ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(payload) } : {}),
        },
      },
      (res) => {
        let data = '';
        res.on('data', (c: Buffer) => { data += c.toString('utf8'); });
        res.on('end', () => {
          let json: Record<string, unknown> = {};
          try { json = JSON.parse(data) as Record<string, unknown>; } catch { /* keep {} */ }
          resolve({ status: res.statusCode ?? 0, body: data, json });
        });
      },
    );
    req.on('error', reject);
    if (payload !== undefined) req.write(payload);
    req.end();
  });
}

interface Fixture {
  home: string;
  roots: DataRoots;
  store: Store;
  handler: ServeHandler;
  server: ApiServer;
  port: number;
  token: string;
  nowRef: { now: number };
}

async function setup(opts: { wireRecipes?: boolean; now?: number; configSeed?: Record<string, unknown>; discoveryReport?: import('../discovery/index.ts').DiscoveryReport | null | undefined } = {}): Promise<Fixture> {
  const home = mkdtempSync(join(tmpdir(), 'devweft-api-recipes-'));
  const roots = Platform.paths({ home, env: {}, cwd: home });
  Platform.ensureRoots(roots);
  writeFileSync(join(roots.config, 'config.json'), JSON.stringify({ $schema: 'urn:devweft:schema:config:v1', ...opts.configSeed }) + '\n', 'utf8');
  const store = openStore(join(roots.data, 'devweft.db'));
  const config = loadConfig({ userFile: join(roots.config, 'config.json') });
  const nowRef = { now: opts.now ?? Date.parse('2026-12-11T10:00:00Z') };
  const handler = new ServeHandler(store, config, 'cli', roots.data, roots.config, {
    now: () => nowRef.now,
    ...(opts.discoveryReport !== undefined ? { discoveryReport: opts.discoveryReport } : {}),
  });
  const tokenFile = join(roots.config, 'api-token');
  const server = createApiServer({
    store,
    tokenFile,
    handlers: handler,
    now: () => nowRef.now,
    ...(opts.wireRecipes === false ? {} : { recipes: handler.recipesSeam() }),
  });
  const { port } = await server.listen();
  const token = requireBearerToken(tokenFile);
  return { home, roots, store, handler, server, port, token, nowRef };
}

async function teardown(f: Fixture): Promise<void> {
  await f.server.close();
  f.store.close();
  rmSync(f.home, { recursive: true, force: true });
}

function humanPrincipal(): Principal {
  return { kind: 'cli', id: 'owner', scopes: ['read', 'approve', 'local'] };
}

function overlayBody(over: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    entry: {
      provider: 'acme', model: 'coder-x', access: 'local',
      cost: { input: 0, output: 0 }, limit: { context: 128000 },
      toolCall: true, trainsOnPrompts: false,
      reviewedBy: 'owner', reviewedAt: '2026-12-11T09:00:00.000Z',
      evidence: 'checked the local docs',
      ...over,
    },
    confirmation: { reviewedBy: 'owner', acknowledged: true, evidence: 'checked the local docs' },
  };
}

test('POST /v1/overlay/entries without acknowledgement is refused and writes nothing', async () => {
  const f = await setup();
  try {
    const body = overlayBody();
    (body.confirmation as Record<string, unknown>).acknowledged = false;
    const res = await request(f.port, 'POST', '/v1/overlay/entries', { token: f.token, body });
    assert.equal(res.status, 400, res.body);
    assert.match(res.body, /acknowledged/);
    assert.equal(existsSync(join(f.roots.config, 'reviewed-overlay.json')), false);
  } finally {
    await teardown(f);
  }
});

test('POST /v1/overlay/entries refuses gateway routes and bad fields', async () => {
  const f = await setup();
  try {
    const gateway = await request(f.port, 'POST', '/v1/overlay/entries', {
      token: f.token, body: overlayBody({ gateway: true }),
    });
    assert.equal(gateway.status, 400, gateway.body);
    assert.match(gateway.body, /gateway-route-evidence-required/);

    const badAccess = await request(f.port, 'POST', '/v1/overlay/entries', {
      token: f.token, body: overlayBody({ access: 'web-session' }),
    });
    assert.equal(badAccess.status, 400, badAccess.body);

    const noEvidence = overlayBody();
    (noEvidence.confirmation as Record<string, unknown>).evidence = '';
    (noEvidence.entry as Record<string, unknown>).evidence = '';
    const refused = await request(f.port, 'POST', '/v1/overlay/entries', { token: f.token, body: noEvidence });
    assert.equal(refused.status, 400, refused.body);
    assert.equal(existsSync(join(f.roots.config, 'reviewed-overlay.json')), false);
  } finally {
    await teardown(f);
  }
});

test('confirmed overlay write is owner-only, stamps review fields, and reloads into the controller', async () => {
  const f = await setup();
  try {
    const res = await request(f.port, 'POST', '/v1/overlay/entries', { token: f.token, body: overlayBody() });
    assert.equal(res.status, 200, res.body);
    const stored = res.json.entry as Record<string, unknown>;
    assert.equal(stored.reviewedBy, 'owner');
    assert.equal(stored.reviewedAt, '2026-12-11T10:00:00.000Z');
    assert.equal(stored.evidence, 'checked the local docs');

    const path = join(f.roots.config, 'reviewed-overlay.json');
    assert.equal((statSync(path).mode & 0o777).toString(8), '600');
    const loaded = loadReviewedOverlay(path);
    assert.equal(loaded.refused, undefined);
    assert.equal(loaded.entries.length, 1);

    // The running handler picked the entry up (reload without restart).
    assert.deepEqual(f.handler.reviewOverlayKeys(), ['acme/coder-x']);
    // ...and GET /v1/overlay (what the Models table reads) lists it without a catalogue refresh.
    const listed = await request(f.port, 'GET', '/v1/overlay', { token: f.token });
    assert.equal(listed.status, 200, listed.body);
    assert.match(listed.body, /coder-x/);
  } finally {
    await teardown(f);
  }
});

test('overlay write is human-gated server-side', async () => {
  const f = await setup();
  try {
    // A remote principal reaches the handler only through the admitted
    // Principal: drive handleCommand directly with a non-human one.
    const request: TaskCommandRequest = {
      method: 'POST',
      path: '/v1/overlay/entries',
      body: overlayBody(),
      principal: { kind: 'remote', id: 'phone', scopes: ['read', 'approve'] },
      scopes: ['read', 'approve'],
    };
    const result = await f.handler.handleCommand(request);
    assert.equal(result.status, 403, JSON.stringify(result));
    assert.equal(existsSync(join(f.roots.config, 'reviewed-overlay.json')), false);
  } finally {
    await teardown(f);
  }
});

test('recipe list/show return the bundled set; unknown id is not found', async () => {
  const f = await setup();
  try {
    const list = await request(f.port, 'GET', '/v1/recipes', { token: f.token });
    assert.equal(list.status, 200, list.body);
    const recipes = list.json.rows as Array<Record<string, unknown>>;
    assert.equal(list.json.total, recipes.length);
    assert.deepEqual(recipes.map((r) => r.id).sort(), [
      'free-student', 'magpie-gateway', 'offline-private', 'omniroute-gateway', 'subscription-power-user',
    ]);
    for (const r of recipes) {
      assert.equal(typeof r.name, 'string');
      assert.match(String(r.evidenceDate), /^\d{4}-\d{2}-\d{2}$/);
    }

    const show = await request(f.port, 'GET', '/v1/recipes/offline-private', { token: f.token });
    assert.equal(show.status, 200, show.body);
    const recipe = show.json.recipe as Record<string, unknown>;
    assert.equal(recipe.id, 'offline-private');
    assert.ok(Array.isArray(recipe.overlayEntries));

    const missing = await request(f.port, 'GET', '/v1/recipes/nope', { token: f.token });
    assert.equal(missing.status, 404, missing.body);
  } finally {
    await teardown(f);
  }
});

test('recipe plan is a dry run; apply writes exactly the planned changes', async () => {
  const f = await setup({ configSeed: { spendPolicy: 'budget' } });
  try {
    const configPath = join(f.roots.config, 'config.json');
    const before = readFileSync(configPath, 'utf8');

    const planned = await request(f.port, 'POST', '/v1/recipes/offline-private/plan', { token: f.token, body: {} });
    assert.equal(planned.status, 200, planned.body);
    const plan = planned.json.plan as Record<string, unknown>;
    assert.equal(plan.recipeId, 'offline-private');
    assert.equal(typeof plan.planId, 'string');
    const changes = plan.changes as Array<Record<string, unknown>>;
    assert.ok(changes.some((c) => c.kind === 'config' && c.key === 'spendPolicy'));
    assert.ok(changes.some((c) => c.kind === 'overlay'));
    assert.equal(readFileSync(configPath, 'utf8'), before, 'plan writes nothing');
    assert.equal(existsSync(join(f.roots.config, 'reviewed-overlay.json')), false);

    const applied = await request(f.port, 'POST', '/v1/recipes/offline-private/apply', {
      token: f.token, body: { planId: plan.planId, confirmOverlay: true },
    });
    assert.equal(applied.status, 200, applied.body);
    const appliedPlan = applied.json.applied as Record<string, unknown>;
    assert.deepEqual(appliedPlan.changes, changes);

    const config = JSON.parse(readFileSync(configPath, 'utf8')) as Record<string, unknown>;
    assert.equal(config.spendPolicy, 'free-only');
    assert.equal(config.catalogueRefresh, false);

    const loaded = loadReviewedOverlay(join(f.roots.config, 'reviewed-overlay.json'));
    assert.equal(loaded.refused, undefined);
    assert.deepEqual(loaded.entries.map((e) => `${e.provider}/${e.model}`).sort(), ['lmstudio/local-model', 'ollama/llama3.1']);
    for (const entry of loaded.entries) {
      assert.equal(entry.reviewedBy, 'cli');
      assert.equal(entry.reviewedAt, '2026-12-11T10:00:00.000Z');
      assert.match(entry.evidence, /recipe:offline-private/);
    }

    // Single use: replaying the same plan id is refused.
    const replay = await request(f.port, 'POST', '/v1/recipes/offline-private/apply', {
      token: f.token, body: { planId: plan.planId, confirmOverlay: true },
    });
    assert.equal(replay.status, 400, replay.body);
  } finally {
    await teardown(f);
  }
});

test('apply writes the overlay keys into allowedRunners even after config.json was edited outside the controller', async () => {
  // Live M01 rerun (2026-12-22): the controller still held the old allowedRunners in
  // memory after `config unset`, saw no change and skipped the write.
  const f = await setup({ configSeed: { allowedRunners: ['lmstudio/local-model', 'ollama/llama3.1'] } });
  try {
    const configPath = join(f.roots.config, 'config.json');
    writeFileSync(configPath, JSON.stringify({ $schema: 'urn:devweft:schema:config:v1' }) + '\n', 'utf8');
    const planned = await request(f.port, 'POST', '/v1/recipes/offline-private/plan', { token: f.token, body: {} });
    const plan = planned.json.plan as Record<string, unknown>;
    const applied = await request(f.port, 'POST', '/v1/recipes/offline-private/apply', {
      token: f.token, body: { planId: plan.planId, confirmOverlay: true },
    });
    assert.equal(applied.status, 200, applied.body);
    const config = JSON.parse(readFileSync(configPath, 'utf8')) as Record<string, unknown>;
    assert.deepEqual([...(config.allowedRunners as string[])].sort(), ['lmstudio/local-model', 'ollama/llama3.1']);
  } finally {
    await teardown(f);
  }
});

test('apply stamps each confirmed overlay entry with its registered provider origin (live M01)', async () => {
  // Live M01 (2026-12-22): a registered provider row with no stamp made the
  // candidates join drop recipe-written entries as "attestation stale".
  const f = await setup();
  try {
    f.store.insertProvider({ id: 'ollama', kind: 'custom', baseUrl: 'http://127.0.0.1:11434/v1', enabled: true });
    const planned = await request(f.port, 'POST', '/v1/recipes/offline-private/plan', { token: f.token, body: {} });
    const plan = planned.json.plan as Record<string, unknown>;
    const applied = await request(f.port, 'POST', '/v1/recipes/offline-private/apply', {
      token: f.token, body: { planId: plan.planId, confirmOverlay: true },
    });
    assert.equal(applied.status, 200, applied.body);
    const loaded = loadReviewedOverlay(join(f.roots.config, 'reviewed-overlay.json'));
    const byKey = new Map(loaded.entries.map((e) => [`${e.provider}/${e.model}`, e]));
    assert.equal(byKey.get('ollama/llama3.1')?.attestedOrigin, 'http://127.0.0.1:11434');
    assert.equal(byKey.get('lmstudio/local-model')?.attestedOrigin, undefined, 'no registered row, no stamp');
    assert.equal(f.store.getProvider('ollama')?.attestedOrigin, 'http://127.0.0.1:11434');
  } finally {
    await teardown(f);
  }
});

test('apply without overlay confirmation writes config but no overlay entries', async () => {
  const f = await setup();
  try {
    const planned = await request(f.port, 'POST', '/v1/recipes/offline-private/plan', { token: f.token, body: {} });
    const plan = planned.json.plan as Record<string, unknown>;
    const applied = await request(f.port, 'POST', '/v1/recipes/offline-private/apply', {
      token: f.token, body: { planId: plan.planId, confirmOverlay: false },
    });
    assert.equal(applied.status, 200, applied.body);
    const config = JSON.parse(readFileSync(join(f.roots.config, 'config.json'), 'utf8')) as Record<string, unknown>;
    assert.equal(config.spendPolicy, 'free-only');
    assert.equal(existsSync(join(f.roots.config, 'reviewed-overlay.json')), false);
  } finally {
    await teardown(f);
  }
});

test('CORRECTION 1: plan uses the discovered gateway URL; apply writes it and stamps the confirmation', async () => {
  const report: import('../discovery/index.ts').DiscoveryReport = {
    scannedAt: '2026-12-11T09:55:00.000Z',
    agents: [],
    gateways: [{ id: 'omniroute', name: 'OmniRoute', url: 'http://127.0.0.1:8080', reachable: true, authRequired: true, models: [] }],
    localServers: [],
    envKeys: [],
    device: { cpuCores: 4, memoryGb: 16, gpu: null, recommendedWorkers: 2 },
  };
  const f = await setup({ discoveryReport: report });
  try {
    const planned = await request(f.port, 'POST', '/v1/recipes/omniroute-gateway/plan', { token: f.token, body: {} });
    assert.equal(planned.status, 200, planned.body);
    const plan = planned.json.plan as Record<string, unknown>;
    const changes = plan.changes as Array<Record<string, unknown>>;
    const gw = changes.find((c) => c.kind === 'config' && c.key === 'gatewayBaseUrl');
    assert.equal(gw?.to, 'http://127.0.0.1:8080', 'plan carries the discovered URL, not the recipe default');
    assert.deepEqual(plan.missing, [], 'reachable gateway is not missing');
    assert.ok((plan.hints as string[]).includes('needs a key: devweft key add omniroute'), 'authRequired hint rides the plan');

    const applied = await request(f.port, 'POST', '/v1/recipes/omniroute-gateway/apply', {
      token: f.token, body: { planId: plan.planId, confirmOverlay: true },
    });
    assert.equal(applied.status, 200, applied.body);
    const config = JSON.parse(readFileSync(join(f.roots.config, 'config.json'), 'utf8')) as Record<string, unknown>;
    assert.equal(config.gatewayBaseUrl, 'http://127.0.0.1:8080', 'apply writes the discovered URL');

    const loaded = loadReviewedOverlay(join(f.roots.config, 'reviewed-overlay.json'));
    assert.equal(loaded.refused, undefined);
    assert.equal(loaded.entries.length, 1);
    const entry = loaded.entries[0] as unknown as Record<string, unknown>;
    assert.equal(entry.reviewedBy, 'cli', 'stamp carries the confirming principal');
    assert.equal(entry.reviewedAt, '2026-12-11T10:00:00.000Z', 'stamp equals the injected clock (never the epoch)');
    assert.match(String(entry.evidence), /recipe:omniroute-gateway/);

    // A second plan+apply has no gatewayBaseUrl change and must keep the discovered URL.
    const again = await request(f.port, 'POST', '/v1/recipes/omniroute-gateway/plan', { token: f.token, body: {} });
    const againPlan = again.json.plan as Record<string, unknown>;
    const reapplied = await request(f.port, 'POST', '/v1/recipes/omniroute-gateway/apply', {
      token: f.token, body: { planId: againPlan.planId },
    });
    assert.equal(reapplied.status, 200, reapplied.body);
    const config2 = JSON.parse(readFileSync(join(f.roots.config, 'config.json'), 'utf8')) as Record<string, unknown>;
    assert.equal(config2.gatewayBaseUrl, 'http://127.0.0.1:8080', 'second apply keeps the discovered URL');
  } finally {
    await teardown(f);
  }
});

test('CORRECTION 1: unreachable discovered gateway keeps the recipe default and the missing entry', async () => {
  const report: import('../discovery/index.ts').DiscoveryReport = {
    scannedAt: '2026-12-11T09:55:00.000Z',
    agents: [],
    gateways: [{ id: 'omniroute', name: 'OmniRoute', url: null, reachable: false, models: [] }],
    localServers: [],
    envKeys: [],
    device: { cpuCores: 4, memoryGb: 16, gpu: null, recommendedWorkers: 2 },
  };
  const f = await setup({ discoveryReport: report });
  try {
    const planned = await request(f.port, 'POST', '/v1/recipes/omniroute-gateway/plan', { token: f.token, body: {} });
    assert.equal(planned.status, 200, planned.body);
    const plan = planned.json.plan as Record<string, unknown>;
    const changes = plan.changes as Array<Record<string, unknown>>;
    assert.equal(changes.find((c) => c.key === 'gatewayBaseUrl')?.to, 'http://127.0.0.1:20128');
    const missing = plan.missing as Array<Record<string, unknown>>;
    assert.ok(missing.some((m) => m.kind === 'gateway' && m.id === 'omniroute'), 'missing entry kept beside the default');
    assert.equal(plan.hints, undefined);
  } finally {
    await teardown(f);
  }
});

test('CORRECTION 1: refused overlay confirmation writes no overlay entry', async () => {
  const f = await setup();
  try {
    // No confirmOverlay: config lands, the overlay file stays absent.
    const planned = await request(f.port, 'POST', '/v1/recipes/offline-private/plan', { token: f.token, body: {} });
    const plan = planned.json.plan as Record<string, unknown>;
    const refused = await request(f.port, 'POST', '/v1/recipes/offline-private/apply', {
      token: f.token, body: { planId: plan.planId, confirmOverlay: false },
    });
    assert.equal(refused.status, 200, refused.body);
    assert.equal(existsSync(join(f.roots.config, 'reviewed-overlay.json')), false);

    // Truthy-but-not-true is refused the same way (=== true only).
    const planned2 = await request(f.port, 'POST', '/v1/recipes/offline-private/plan', { token: f.token, body: {} });
    const plan2 = planned2.json.plan as Record<string, unknown>;
    const refused2 = await request(f.port, 'POST', '/v1/recipes/offline-private/apply', {
      token: f.token, body: { planId: plan2.planId, confirmOverlay: 'yes' },
    });
    assert.equal(refused2.status, 200, refused2.body);
    assert.equal(existsSync(join(f.roots.config, 'reviewed-overlay.json')), false, 'non-boolean confirmation writes nothing');
  } finally {
    await teardown(f);
  }
});

test('expired plan is refused', async () => {
  const f = await setup();
  try {
    const planned = await request(f.port, 'POST', '/v1/recipes/offline-private/plan', { token: f.token, body: {} });
    const plan = planned.json.plan as Record<string, unknown>;
    f.nowRef.now += 11 * 60 * 1000;
    const applied = await request(f.port, 'POST', '/v1/recipes/offline-private/apply', {
      token: f.token, body: { planId: plan.planId, confirmOverlay: true },
    });
    assert.equal(applied.status, 400, applied.body);
    assert.match(applied.body, /expired|unknown/);
    assert.equal(existsSync(join(f.roots.config, 'reviewed-overlay.json')), false);
  } finally {
    await teardown(f);
  }
});

test('recipe apply is human-gated server-side', async () => {
  const f = await setup();
  try {
    const planned = await f.handler.recipesSeam().plan('offline-private');
    const remote: TaskCommandRequest = {
      method: 'POST',
      path: '/v1/recipes/offline-private/apply',
      body: { planId: planned.planId, confirmOverlay: true },
      principal: { kind: 'remote', id: 'phone', scopes: ['read', 'approve'] },
      scopes: ['read', 'approve'],
    };
    const result = await f.handler.handleCommand(remote);
    assert.equal(result.status, 403, JSON.stringify(result));
  } finally {
    await teardown(f);
  }
});

test('unverified free claims are written as unknown cost, never zero', async () => {
  const f = await setup();
  try {
    const recipe = {
      id: 'synthetic-free',
      name: 'Synthetic',
      tagline: 'test',
      description: 'test recipe',
      audience: 'learner',
      costClass: 'free',
      evidenceDate: '2026-12-11',
      requires: [],
      config: {},
      roles: {
        version: 1,
        assignments: [
          'architect', 'planner', 'coder', 'reviewer', 'tester', 'docs',
        ].map((role) => ({ role, enabled: true, chain: [], rules: { freeOnly: false, budgetCeiling: null, requireToolCalls: false } })),
      },
      overlayEntries: [
        { provider: 'acme', model: 'mystery', access: 'api-key', claimedFree: true, evidence: 'a page said free', evidenceUrl: 'https://example.com/free' },
      ],
    };
    const imported = await request(f.port, 'POST', '/v1/recipes/import', { token: f.token, body: { recipe } });
    assert.equal(imported.status, 200, imported.body);

    const planned = await request(f.port, 'POST', '/v1/recipes/synthetic-free/plan', { token: f.token, body: {} });
    assert.equal(planned.status, 200, planned.body);
    const plan = planned.json.plan as Record<string, unknown>;
    assert.deepEqual(plan.unverifiedFree, ['acme/mystery']);

    const applied = await request(f.port, 'POST', '/v1/recipes/synthetic-free/apply', {
      token: f.token, body: { planId: plan.planId, confirmOverlay: true },
    });
    assert.equal(applied.status, 200, applied.body);
    const loaded = loadReviewedOverlay(join(f.roots.config, 'reviewed-overlay.json'));
    assert.equal(loaded.entries.length, 1);
    assert.equal(loaded.entries[0]?.cost, undefined);
  } finally {
    await teardown(f);
  }
});

test('import refuses unknown keys and bad config', async () => {
  const f = await setup();
  try {
    const bad = await request(f.port, 'POST', '/v1/recipes/import', {
      token: f.token,
      body: { recipe: { id: 'bad-one', bogus: true } },
    });
    assert.equal(bad.status, 400, bad.body);
    const listed = await request(f.port, 'GET', '/v1/recipes/bad-one', { token: f.token });
    assert.equal(listed.status, 404, listed.body);
  } finally {
    await teardown(f);
  }
});

test('unwired recipes seam answers 501', async () => {
  const f = await setup({ wireRecipes: false });
  try {
    const list = await request(f.port, 'GET', '/v1/recipes', { token: f.token });
    assert.equal(list.status, 501, list.body);
  } finally {
    await teardown(f);
  }
});

test('handler helper: human principal passes the gate (sanity)', async () => {
  const f = await setup();
  try {
    const req: TaskCommandRequest = {
      method: 'POST',
      path: '/v1/overlay/entries',
      body: overlayBody(),
      principal: humanPrincipal(),
      scopes: ['local'],
    };
    const result = await f.handler.handleCommand(req);
    assert.equal(result.status, 200, JSON.stringify(result));
  } finally {
    await teardown(f);
  }
});

test('free-student runner: confirmed apply allows it (doctor ok), unconfirmed leaves allowedRunners alone', async () => {
  const report = {
    agents: [{ id: 'opencode', installed: true, models: ['opencode/hy4-flash-free'] }], gateways: [], localServers: [],
  } as unknown as import('../discovery/index.ts').DiscoveryReport;
  for (const confirmOverlay of [false, true]) {
    const f = await setup({ discoveryReport: report });
    try {
      const planned = await request(f.port, 'POST', '/v1/recipes/free-student/plan', { token: f.token, body: {} });
      const plan = planned.json.plan as { planId: string; changes: Array<{ key: string; runner?: unknown }> };
      assert.deepEqual(plan.changes.filter((c) => c.runner).map((c) => c.key), ['opencode/hy4-flash-free']);
      const applied = await request(f.port, 'POST', '/v1/recipes/free-student/apply', {
        token: f.token, body: { planId: plan.planId, confirmOverlay },
      });
      assert.equal(applied.status, 200, applied.body);
      assert.ok((applied.json.applied as typeof plan).changes.some((c) => c.runner), 'runner stays named in the result');
      const config = JSON.parse(readFileSync(join(f.roots.config, 'config.json'), 'utf8')) as { allowedRunners?: string[] };
      const overlayFile = join(f.roots.config, 'reviewed-overlay.json');
      if (confirmOverlay) {
        assert.deepEqual(config.allowedRunners, ['opencode/hy4-flash-free']);
        assert.equal(runnerDoctorInfo(f.roots.config).status, 'ok');
        assert.deepEqual(loadReviewedOverlay(overlayFile).entries.map((e) => [e.model, e.cost]), [['hy4-flash-free', { input: 0, output: 0 }]]);
      } else {
        assert.equal(config.allowedRunners, undefined);
        assert.equal(existsSync(overlayFile), false);
      }
    } finally {
      await teardown(f);
    }
  }
});
