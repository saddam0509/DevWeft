// free-model-router 6.1 (ADR-045, ADR-018): /v1/router/* management routes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import http from 'node:http';
import { openStore, type Store } from '../store/index.ts';
import { createRouterService, consentDigestFor, ROUTER_SOURCES } from '../router/index.ts';
import { createApiServer, requireBearerToken } from './index.ts';
import { createRouterApi, type RouterApiSeam, type RouterEndpointState } from './router.ts';
import type { Principal } from './types.ts';

const human: Principal = { kind: 'cli', id: 'cli', scopes: ['read', 'local'] };
const remote: Principal = { kind: 'remote', id: 'phone', scopes: ['read'] };
const NOW = Date.UTC(2026, 11, 24, 12);

function fixture(running = true): { api: RouterApiSeam; store: Store; rotated: string[]; cleanup(): void } {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-router-api-'));
  const store = openStore(join(dir, 'devweft.db'));
  const service = createRouterService({
    store, getSecret: (id) => (id === 'groq-key' ? 'fake-secret-value' : null), version: 'test', now: () => NOW,
    fetch: (async () => { throw new Error('no network in tests'); }) as typeof fetch,
  });
  let token = 'router-token-aaaaaaaaaaaaaaaa';
  const rotated: string[] = [];
  const endpoint = (): RouterEndpointState => ({
    running, reason: running ? null : 'Port 42107 is in use; the free router is off.', baseUrl: 'http://127.0.0.1:42107/v1', port: 42107,
    token: () => (running ? token : null),
    rotateToken: () => { if (!running) return null; token = 'router-token-bbbbbbbbbbbbbbbb'; rotated.push(token); return token; },
  });
  const api = createRouterApi({
    service, endpoint, snapshotDate: '2026-12-24', now: () => NOW,
    store: { listRouterSources: () => store.listRouterSources(), upsertRouterSource: (id, p) => store.upsertRouterSource(id, p), listRouterUsage: (d) => store.listRouterUsage(d), getVaultKey: (id) => (id === 'groq-key' ? { provider: 'groq' } : id === 'or-key' ? { provider: 'openrouter' } : null) },
  });
  return { api, store, rotated, cleanup: () => { store.close(); rmSync(dir, { recursive: true, force: true }); } };
}

test('GET sources lists the whole catalogue in the web shape, with no key id or token', async () => {
  const f = fixture();
  try {
    f.store.upsertRouterSource('groq', { keyId: 'groq-key' });
    const out = await f.api.handle({ method: 'GET', segments: ['sources'], body: null, principal: remote });
    assert.equal(out.status, 200);
    const body = out.body as { mode: string; snapshotDate: string; sources: Array<Record<string, unknown>> };
    assert.equal(body.mode, 'auto');
    assert.equal(body.snapshotDate, '2026-12-24');
    assert.equal(body.sources.length, 17);
    const kilo = body.sources.find((s) => s.id === 'kilo');
    for (const key of ['label', 'tier', 'auth', 'enabled', 'connected', 'status', 'consentNeeded', 'consented', 'consentReasons', 'terms', 'warning', 'limitsNote', 'verifiedOn', 'limits', 'usageToday', 'priority', 'coolingUntil', 'lockReason', 'modelCount', 'signupUrl', 'keyUrl', 'docsUrl']) {
      assert.ok(kilo && key in kilo, `missing ${key}`);
    }
    assert.equal(kilo?.status, 'needs-consent');
    const text = JSON.stringify(body);
    assert.doesNotMatch(text, /groq-key|keyId|router-token|fake-secret-value/);
    assert.equal(body.sources.find((s) => s.id === 'groq')?.connected, true);
  } finally {
    f.cleanup();
  }
});

test('consent and key attach need a human; consent ties to the terms digest', async () => {
  const f = fixture();
  try {
    const denied = await f.api.handle({ method: 'PUT', segments: ['sources', 'kilo'], body: { consent: true }, principal: remote });
    assert.equal(denied.status, 403);
    assert.equal((await f.api.handle({ method: 'PUT', segments: ['sources', 'groq'], body: { keyId: 'groq-key' }, principal: remote })).status, 403);
    assert.equal((await f.api.handle({ method: 'PUT', segments: ['sources', 'kilo'], body: { consent: true }, principal: human })).status, 200);
    const row = f.store.getRouterSource('kilo');
    assert.equal(row?.consentedAt, NOW);
    assert.match(row?.consentDigest ?? '', /^[0-9a-f]{64}$/);
    const view = await f.api.handle({ method: 'GET', segments: ['sources', 'kilo'], body: null, principal: remote });
    assert.equal((view.body as { consented: boolean }).consented, true);
    assert.equal((await f.api.handle({ method: 'PUT', segments: ['sources', 'groq'], body: { keyId: 'missing' }, principal: human })).status, 400);
    assert.equal((await f.api.handle({ method: 'PUT', segments: ['sources', 'groq'], body: { keyId: 'groq-key' }, principal: human })).status, 200);
    assert.equal(f.store.getRouterSource('groq')?.keyId, 'groq-key');
    assert.equal((await f.api.handle({ method: 'PUT', segments: ['sources', 'cloudflare'], body: { accountId: '..' }, principal: human })).status, 400, 'no path tricks in the account id');
    const foreign = await f.api.handle({ method: 'PUT', segments: ['sources', 'groq'], body: { keyId: 'or-key' }, principal: human });
    assert.equal(foreign.status, 400, 'a key saved for another provider is refused');
    assert.match(JSON.stringify(foreign.body), /saved for openrouter/);
    assert.equal(f.store.getRouterSource('groq')?.keyId, 'groq-key');
    assert.equal((await f.api.handle({ method: 'PUT', segments: ['sources', 'cloudflare'], body: { accountId: 'cfk_notAnAccountIdButAToken' }, principal: human })).status, 400, 'a token in the account id field is refused');
    assert.equal((await f.api.handle({ method: 'PUT', segments: ['sources', 'cloudflare'], body: { accountId: '0123456789abcdef0123456789abcdef' }, principal: human })).status, 200);
  } finally {
    f.cleanup();
  }
});

test('enable, priority and order validate input; auto clears the manual order', async () => {
  const f = fixture();
  try {
    assert.equal((await f.api.handle({ method: 'PUT', segments: ['sources', 'nope'], body: { enabled: true }, principal: human })).status, 404);
    assert.equal((await f.api.handle({ method: 'PUT', segments: ['sources', 'groq'], body: { enabled: 'yes' }, principal: human })).status, 400);
    assert.equal((await f.api.handle({ method: 'PUT', segments: ['sources', 'groq'], body: { priority: -1 }, principal: human })).status, 400);
    assert.equal((await f.api.handle({ method: 'PUT', segments: ['sources', 'groq'], body: {}, principal: human })).status, 400);
    assert.equal((await f.api.handle({ method: 'PUT', segments: ['sources', 'groq'], body: { enabled: false }, principal: remote })).status, 200, 'enable is gated by local scope in the route table, not by the human check');
    assert.equal((await f.api.handle({ method: 'PUT', segments: ['order'], body: { mode: 'manual', order: ['groq', 'groq'] }, principal: human })).status, 400);
    assert.equal((await f.api.handle({ method: 'PUT', segments: ['order'], body: { mode: 'manual', order: ['bogus'] }, principal: human })).status, 400);
    assert.equal((await f.api.handle({ method: 'PUT', segments: ['order'], body: { mode: 'manual', order: ['groq', 'kilo'] }, principal: human })).status, 200);
    assert.equal(f.store.getRouterSource('groq')?.priority, 0);
    assert.equal(f.store.getRouterSource('kilo')?.priority, 1);
    assert.equal(f.store.getRouterSource('pollinations')?.priority, 16);
    const manual = await f.api.handle({ method: 'GET', segments: ['sources'], body: null, principal: human });
    assert.equal((manual.body as { mode: string }).mode, 'manual');
    await f.api.handle({ method: 'PUT', segments: ['order'], body: { mode: 'auto' }, principal: human });
    assert.ok(f.store.listRouterSources().every((r) => r.priority === null));
  } finally {
    f.cleanup();
  }
});

test('endpoint shows the masked token to anyone, the full token and rotation only to a human', async () => {
  const f = fixture();
  try {
    const read = await f.api.handle({ method: 'GET', segments: ['endpoint'], body: null, principal: remote });
    const { snippets, ...rest } = read.body as { snippets: Array<{ id: string; code: string }> };
    assert.deepEqual(rest, { running: true, reason: null, baseUrl: 'http://127.0.0.1:42107/v1', port: 42107, tokenMasked: '••••aaaa' });
    assert.deepEqual(snippets.map((x) => x.id), ['opencode', 'env-posix', 'env-powershell', 'opendesign']);
    assert.ok(snippets.every((x) => x.code.includes('<router-token>') && !x.code.includes('router-token-aaaa')));
    assert.equal((await f.api.handle({ method: 'GET', segments: ['endpoint', 'token'], body: null, principal: remote })).status, 403);
    const full = await f.api.handle({ method: 'GET', segments: ['endpoint', 'token'], body: null, principal: human });
    assert.equal((full.body as { token: string }).token, 'router-token-aaaaaaaaaaaaaaaa');
    assert.equal((await f.api.handle({ method: 'POST', segments: ['endpoint', 'rotate'], body: {}, principal: remote })).status, 403);
    const rotated = await f.api.handle({ method: 'POST', segments: ['endpoint', 'rotate'], body: {}, principal: human });
    assert.equal((rotated.body as { token: string }).token, 'router-token-bbbbbbbbbbbbbbbb');
    assert.equal(f.rotated.length, 1);
  } finally {
    f.cleanup();
  }
  const off = fixture(false);
  try {
    const read = await off.api.handle({ method: 'GET', segments: ['endpoint'], body: null, principal: human });
    assert.equal((read.body as { running: boolean }).running, false);
    assert.match((read.body as { reason: string }).reason, /in use/);
    assert.equal((read.body as { tokenMasked: null }).tokenMasked, null);
    assert.equal((await off.api.handle({ method: 'POST', segments: ['endpoint', 'rotate'], body: {}, principal: human })).status, 409);
  } finally {
    off.cleanup();
  }
});

test('usage, explain and unknown paths', async () => {
  const f = fixture();
  try {
    f.store.addRouterUsage('kilo', '2026-12-24', 120);
    const usage = await f.api.handle({ method: 'GET', segments: ['usage'], body: null, principal: remote });
    assert.equal((usage.body as { day: string }).day, '2026-12-24');
    assert.equal((usage.body as { usage: Array<{ tokens: number }> }).usage[0]?.tokens, 120);
    const explain = await f.api.handle({ method: 'GET', segments: ['explain'], body: null, principal: remote });
    assert.ok(Array.isArray((explain.body as { ordered: unknown[] }).ordered));
    assert.equal((await f.api.handle({ method: 'GET', segments: ['sources', 'kilo', 'x'], body: null, principal: human })).status, 404);
    assert.equal((await f.api.handle({ method: 'DELETE', segments: ['sources', 'kilo'], body: null, principal: human })).status, 404);
  } finally {
    f.cleanup();
  }
});

function request(port: number, method: string, path: string, token: string, body?: unknown): Promise<{ status: number; json: Record<string, unknown> }> {
  return new Promise((resolve, reject) => {
    const payload = body === undefined ? null : JSON.stringify(body);
    const req = http.request({ host: '127.0.0.1', port, method, path, headers: { authorization: `Bearer ${token}`, ...(payload !== null ? { 'content-type': 'application/json' } : {}) } }, (res) => {
      const chunks: Buffer[] = [];
      res.on('data', (c: Buffer) => chunks.push(c));
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve({ status: res.statusCode ?? 0, json: text === '' ? {} : (JSON.parse(text) as Record<string, unknown>) });
      });
    });
    req.on('error', reject);
    if (payload !== null) req.write(payload);
    req.end();
  });
}

test('the routes are wired through the API server and answer 501 when the seam is absent', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-router-routes-'));
  const store = openStore(join(dir, 'devweft.db'));
  const tokenFile = join(dir, 'api-token');
  const token = requireBearerToken(tokenFile);
  const seen: Array<{ method: string; segments: string[]; body: unknown }> = [];
  const seam: RouterApiSeam = { handle: async (r) => { seen.push({ method: r.method, segments: r.segments, body: r.body }); return { status: 200, body: { ok: true } }; }, oauthCallback: async () => ({ ok: true }) };
  const wired = createApiServer({ store, tokenFile, router: seam });
  const bare = createApiServer({ store, tokenFile });
  const a = await wired.listen();
  const b = await bare.listen();
  try {
    assert.equal((await request(a.port, 'GET', '/v1/router/sources', token)).status, 200);
    assert.equal((await request(a.port, 'GET', '/v1/router/models', token)).status, 200);
    assert.deepEqual(seen.at(-1)?.segments, ['models']);
    assert.equal((await request(a.port, 'PUT', '/v1/router/sources/open%20router', token, { enabled: true })).status, 200);
    assert.deepEqual(seen[2], { method: 'PUT', segments: ['sources', 'open router'], body: { enabled: true } });
    assert.equal((await request(a.port, 'POST', '/v1/router/endpoint/rotate', token, {})).status, 200);
    assert.equal((await request(a.port, 'DELETE', '/v1/router/sources/kilo', token)).status, 405);
    assert.equal((await request(b.port, 'GET', '/v1/router/sources', token)).status, 501);
  } finally {
    await wired.close();
    await bare.close();
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('oauth start is human-only, needs the oauth seam, and builds the auth URL from the callback', async () => {
  const f = fixture();
  try {
    const cb = 'http://localhost:4100/v1/router/oauth/callback';
    assert.equal((await f.api.handle({ method: 'POST', segments: ['oauth', 'start'], body: {}, principal: human, callbackUrl: cb })).status, 501);
  } finally {
    f.cleanup();
  }
  const dir = mkdtempSync(join(tmpdir(), 'devweft-router-oauth-'));
  const store = openStore(join(dir, 'devweft.db'));
  try {
    const service = createRouterService({ store, getSecret: () => null, version: 'test', now: () => NOW, fetch: (async () => { throw new Error('no network'); }) as typeof fetch });
    const started: string[] = [];
    const api = createRouterApi({
      service, snapshotDate: '2026-12-24', now: () => NOW,
      endpoint: () => ({ running: false, reason: 'off', baseUrl: 'http://127.0.0.1:1/v1', port: 1, token: () => null, rotateToken: () => null }),
      store: { listRouterSources: () => store.listRouterSources(), upsertRouterSource: (id, p) => store.upsertRouterSource(id, p), listRouterUsage: (d) => store.listRouterUsage(d), getVaultKey: () => null },
      oauth: { start: (cb) => { started.push(cb); return { authUrl: 'https://openrouter.ai/auth?x=1' }; }, complete: async () => ({ ok: true }) },
    });
    const cb = 'http://localhost:4100/v1/router/oauth/callback';
    assert.equal((await api.handle({ method: 'POST', segments: ['oauth', 'start'], body: {}, principal: remote, callbackUrl: cb })).status, 403);
    const ok = await api.handle({ method: 'POST', segments: ['oauth', 'start'], body: {}, principal: human, callbackUrl: cb });
    assert.deepEqual(ok, { status: 200, body: { authUrl: 'https://openrouter.ai/auth?x=1' } });
    assert.deepEqual(started, [cb]);
    assert.deepEqual(await api.oauthCallback('s', 'c'), { ok: true });
    const locked = createRouterApi({
      service, snapshotDate: '2026-12-24', now: () => NOW,
      endpoint: () => ({ running: false, reason: 'off', baseUrl: 'http://127.0.0.1:1/v1', port: 1, token: () => null, rotateToken: () => null }),
      store: { listRouterSources: () => store.listRouterSources(), upsertRouterSource: (id, p) => store.upsertRouterSource(id, p), listRouterUsage: (d) => store.listRouterUsage(d), getVaultKey: () => null },
      oauth: { start: () => { throw new Error('must not start'); }, complete: async () => ({ ok: true }) },
      vaultBlocked: () => 'Your key vault is locked.',
    });
    const refused = await locked.handle({ method: 'POST', segments: ['oauth', 'start'], body: {}, principal: human, callbackUrl: cb });
    assert.equal(refused.status, 409);
    assert.equal((refused.body as { error: { code: string } }).error.code, 'vault-locked');
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

function rawGet(port: number, path: string, host: string): Promise<{ status: number; headers: http.IncomingHttpHeaders; text: string }> {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path, method: 'GET', headers: { host } }, (res) => {
      let text = '';
      res.setEncoding('utf8');
      res.on('data', (c) => { text += c; });
      res.on('end', () => resolve({ status: res.statusCode ?? 0, headers: res.headers, text }));
    });
    req.on('error', reject);
    req.end();
  });
}

test('the OAuth callback is admitted by loopback Host plus state only, and answers an escaped static page', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-router-cb-'));
  const store = openStore(join(dir, 'devweft.db'));
  const tokenFile = join(dir, 'api-token');
  const token = requireBearerToken(tokenFile);
  const calls: Array<[string, string]> = [];
  const seam: RouterApiSeam = {
    handle: async (r) => ({ status: 200, body: { callbackUrl: r.callbackUrl } }),
    oauthCallback: async (state, code) => { calls.push([state, code]); return state === 'good' ? { ok: true } : { ok: false, reason: '<script>x</script> bad' }; },
  };
  const server = createApiServer({ store, tokenFile, router: seam });
  const { port } = await server.listen();
  try {
    const host = `localhost:${port}`;
    const started = await request(port, 'POST', '/v1/router/oauth/start', token, {});
    assert.equal(started.json.callbackUrl, `http://localhost:${port}/v1/router/oauth/callback`);
    assert.equal((await rawGet(port, '/v1/router/oauth/callback?state=good&code=c1', 'evil.example')).status, 421);
    const missing = await rawGet(port, '/v1/router/oauth/callback?code=c1', host);
    assert.equal(missing.status, 400);
    assert.equal(calls.length, 0);
    const ok = await rawGet(port, '/v1/router/oauth/callback?state=good&code=c1', host);
    assert.equal(ok.status, 200);
    assert.match(ok.text, /OpenRouter connected/);
    assert.match(String(ok.headers['content-security-policy']), /default-src 'none'/);
    assert.equal(ok.headers['cache-control'], 'no-store');
    const bad = await rawGet(port, '/v1/router/oauth/callback?state=other&code=c2', host);
    assert.equal(bad.status, 400);
    assert.doesNotMatch(bad.text, /<script>/);
    assert.match(bad.text, /&#60;script&#62;/);
    assert.deepEqual(calls, [['good', 'c1'], ['other', 'c2']]);
  } finally {
    await server.close();
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('GET /v1/router/models lists real models with auto first', async () => {
  // Mark kilo as ready so it contributes models.
  const f = fixture(true);
  const kilo = ROUTER_SOURCES.find((s) => s.id === 'kilo');
  f.store.upsertRouterSource('kilo', { enabled: true, consentedAt: NOW, consentDigest: kilo === undefined ? '' : consentDigestFor(kilo) });
  try {
    // Verify the endpoint returns the fixed auto models plus source models.
    const res = await f.api.handle({ method: 'GET', segments: ['models'], body: null, principal: remote });
    assert.equal(res.status, 200);
    const body = res.body as { models: Array<{ provider: string; model: string }> };
    assert.ok(Array.isArray(body.models));

    // First item should be "devweft/auto"
    assert.equal(body.models[0]?.provider, 'devweft');
    assert.equal(body.models[0]?.model, 'auto', 'Auto should be first with provider "devweft"');

    // Second item should be "devweft/coding"
    assert.equal(body.models[1]?.provider, 'devweft');
    assert.equal(body.models[1]?.model, 'coding', 'Coding should be second with provider "devweft"');

    // Verify we have exactly two fixed devweft models
    const autoModels = body.models.filter((m) => m.provider === 'devweft');
    assert.equal(autoModels.length, 2, 'Should have exactly two devweft models (auto, coding)');

  } finally {
    f.cleanup();
  }
});


test('GET /v1/router/models answers 503 with a plain message when the router is off', async () => {
  const f = fixture(false);
  try {
    const res = await f.api.handle({ method: 'GET', segments: ['models'], body: null, principal: remote });
    assert.equal(res.status, 503);
    assert.match((res.body as { error: { message: string } }).error.message, /not running/);
  } finally {
    f.cleanup();
  }
});
