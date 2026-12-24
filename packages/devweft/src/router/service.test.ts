import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openStore } from '../store/index.ts';
import { createRouterService, consentDigestFor, type RouteSink } from './service.ts';
import type { RouterSource } from './types.ts';

// free-model-router 5.1 (ADR-045): every free-router failover scenario against fake upstreams.

const base: Pick<RouterSource, 'chatPath' | 'modelsPath' | 'signupUrl' | 'keyUrl' | 'limits' | 'restrictions' | 'docsUrl' | 'terms'> = {
  chatPath: '/chat/completions', modelsPath: '/models', signupUrl: null, keyUrl: null,
  limits: { note: 'test', verifiedOn: null }, restrictions: [], docsUrl: 'https://example.test', terms: 'Test terms.',
};
const A: RouterSource = { ...base, id: 'alpha', label: 'Alpha', tier: 'builtin', auth: 'bearer-key', baseUrl: 'https://alpha.test/v1', dataUse: 'no-training', defaultEnabled: true };
const B: RouterSource = { ...base, id: 'beta', label: 'Beta', tier: 'builtin', auth: 'none', baseUrl: 'https://beta.test/v1', dataUse: 'no-training', defaultEnabled: true };
const K: RouterSource = { ...base, id: 'kilo', label: 'Kilo', tier: 'builtin', auth: 'none', baseUrl: 'https://kilo.test/api', dataUse: 'may-train', defaultEnabled: true };
const P: RouterSource = { ...B, id: 'paid', baseUrl: 'https://paid.test/v1', defaultEnabled: false };

type Reply = Response | ((init?: RequestInit) => Response | Promise<Response>) | Error;

interface Fake {
  fetch: typeof fetch;
  calls: Array<{ url: string; headers: Record<string, string>; body: Record<string, unknown> | null }>;
}

function fakeFetch(routes: Record<string, Reply | Reply[]>): Fake {
  const calls: Fake['calls'] = [];
  const queues = new Map(Object.entries(routes).map(([k, v]) => [k, Array.isArray(v) ? [...v] : [v]]));
  const fn = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, headers: (init?.headers ?? {}) as Record<string, string>, body: init?.body ? JSON.parse(String(init.body)) as Record<string, unknown> : null });
    const q = queues.get(url);
    if (q === undefined || q.length === 0) throw new Error(`unexpected fetch ${url}`);
    const next = q.length > 1 ? q.shift()! : q[0]!;
    if (next instanceof Error) throw next;
    return typeof next === 'function' ? next(init) : next.clone();
  }) as typeof fetch;
  return { fetch: fn, calls };
}

const models = (...ids: string[]): Response => Response.json({ data: ids.map((id) => ({ id })) });
const ok = (text = 'hi', tokens = 7): Response => Response.json({ choices: [{ message: { role: 'assistant', content: text } }], usage: { total_tokens: tokens } });

function sink(): RouteSink & { status: number | null; headers: Record<string, string>; text: string; ended: boolean } {
  const s = {
    status: null as number | null, headers: {} as Record<string, string>, text: '', ended: false,
    start(status: number, headers: Record<string, string>) { assert.equal(s.status, null, 'start once'); s.status = status; s.headers = headers; },
    write(chunk: string) { s.text += chunk; },
    end() { s.ended = true; },
  };
  return s;
}

function setup(sources: RouterSource[], routes: Record<string, Reply | Reply[]>, clock = { t: Date.UTC(2026, 11, 24, 12) }) {
  const store = openStore(':memory:', { now: () => clock.t });
  const fake = fakeFetch(routes);
  const secrets: Record<string, string> = { 'key-a': 'sk-alpha-secret' };
  const svc = createRouterService({ store, getSecret: (id) => secrets[id] ?? null, fetch: fake.fetch, now: () => clock.t, version: '9.9.9', sources });
  return { store, fake, svc, clock };
}

test('answers through the first healthy source with honest headers and the route header', async () => {
  const { store, fake, svc } = setup([A, B], {
    'https://alpha.test/v1/models': models('a1'),
    'https://beta.test/v1/models': models('b1'),
    'https://alpha.test/v1/chat/completions': ok('from alpha', 11),
  });
  store.upsertRouterSource('alpha', { keyId: 'key-a' });
  const out = sink();
  const summary = await svc.route({ model: 'devweft/auto', messages: [{ role: 'user', content: 'hi' }] }, out);
  assert.equal(summary.status, 200);
  assert.equal(out.headers['x-devweft-route'], 'alpha/a1');
  assert.match(out.text, /from alpha/);
  const chat = fake.calls.find((c) => c.url.endsWith('/chat/completions'))!;
  assert.equal(chat.headers['user-agent'], 'DevWeft/9.9.9');
  assert.equal(chat.headers['authorization'], 'Bearer sk-alpha-secret');
  assert.equal(chat.body?.['model'], 'a1');
  assert.ok(!Object.keys(chat.headers).some((h) => /opencode|kilo-code|cursor/i.test(`${h}:${chat.headers[h]}`)), 'no other client identity');
  assert.deepEqual(store.listRouterUsage('2026-12-24'), [{ source: 'alpha', day: '2026-12-24', requests: 1, tokens: 11 }]);
});

test('a 429 with retry-after fails over and cools the first source for exactly that long', async () => {
  const { store, svc, clock } = setup([A, B], {
    'https://alpha.test/v1/models': models('a1'),
    'https://beta.test/v1/models': models('b1'),
    'https://alpha.test/v1/chat/completions': () => new Response('{"error":"slow down"}', { status: 429, headers: { 'retry-after': '30' } }),
    'https://beta.test/v1/chat/completions': ok('from beta'),
  });
  store.upsertRouterSource('alpha', { keyId: 'key-a' });
  const out = sink();
  const summary = await svc.route({ messages: [] }, out);
  assert.equal(out.headers['x-devweft-route'], 'beta/b1');
  assert.deepEqual(summary.tried.map((t) => t.outcome), ['rate-limited', 'ok']);
  assert.equal(svc.health.isAvailable({ source: 'alpha', model: 'a1' }), false);
  clock.t += 31_000;
  assert.equal(svc.health.isAvailable({ source: 'alpha', model: 'a1' }), true);
});

test('a bad request returns its message and no other source is called', async () => {
  const { store, fake, svc } = setup([A, B], {
    'https://alpha.test/v1/models': models('a1'),
    'https://beta.test/v1/models': models('b1'),
    'https://alpha.test/v1/chat/completions': () => new Response('{"error":{"message":"messages must be an array"}}', { status: 400 }),
  });
  store.upsertRouterSource('alpha', { keyId: 'key-a' });
  const out = sink();
  const summary = await svc.route({ messages: 'nope' }, out);
  assert.equal(out.status, 400);
  assert.match(out.text, /messages must be an array/);
  assert.equal(summary.tried.length, 1);
  assert.ok(!fake.calls.some((c) => c.url === 'https://beta.test/v1/chat/completions'));
});

test('every candidate failing gives 503 naming each candidate and outcome without secrets', async () => {
  const { store, svc } = setup([A, B], {
    'https://alpha.test/v1/models': models('a1'),
    'https://beta.test/v1/models': models('b1'),
    'https://alpha.test/v1/chat/completions': () => new Response('bad key', { status: 401 }),
    'https://beta.test/v1/chat/completions': new Error('ECONNREFUSED'),
  });
  store.upsertRouterSource('alpha', { keyId: 'key-a' });
  const out = sink();
  await svc.route({ messages: [] }, out);
  assert.equal(out.status, 503);
  const body = JSON.parse(out.text) as { error: { tried: Array<{ source: string; outcome: string }> } };
  assert.deepEqual(body.error.tried.map((t) => `${t.source}:${t.outcome}`), ['alpha:auth', 'beta:network']);
  assert.ok(!out.text.includes('sk-alpha-secret'));
  const views = await svc.describeSources();
  assert.equal(views.find((v) => v.source.id === 'alpha')?.status, 'locked');
});

test('streaming: role-only chunk then an error before content fails over; content after that is relayed', async () => {
  const sse = (...events: string[]): Response => new Response(events.map((e) => `data: ${e}\n\n`).join(''), { headers: { 'content-type': 'text/event-stream' } });
  const { store, svc } = setup([A, B], {
    'https://alpha.test/v1/models': models('a1'),
    'https://beta.test/v1/models': models('b1'),
    'https://alpha.test/v1/chat/completions': () => sse('{"choices":[{"delta":{"role":"assistant"}}]}', '{"error":{"message":"upstream busy"}}'),
    'https://beta.test/v1/chat/completions': () => sse('{"choices":[{"delta":{"content":"Hel"}}]}', '{"choices":[{"delta":{"content":"lo"}}]}', '[DONE]'),
  });
  store.upsertRouterSource('alpha', { keyId: 'key-a' });
  const out = sink();
  const summary = await svc.route({ stream: true, messages: [] }, out);
  assert.equal(out.headers['x-devweft-route'], 'beta/b1');
  assert.equal(out.headers['content-type'], 'text/event-stream');
  assert.ok(!out.text.includes('upstream busy'));
  assert.match(out.text, /Hel[\s\S]*lo[\s\S]*\[DONE\]/);
  assert.deepEqual(summary.tried.map((t) => t.outcome), ['stream-failed', 'ok']);
});

test('consent: Kilo is skipped until accepted, then used; a terms change asks again', async () => {
  const routes = { 'https://kilo.test/api/models': Response.json({ data: [{ id: 'k1', isFree: true }, { id: 'k-paid', isFree: false }] }), 'https://kilo.test/api/chat/completions': ok('from kilo') };
  const { store, svc } = setup([K], routes);
  const first = sink();
  await svc.route({ messages: [] }, first);
  assert.equal(first.status, 503);
  assert.equal((await svc.describeSources())[0]?.status, 'needs-consent');
  store.upsertRouterSource('kilo', { consentedAt: 1, consentDigest: consentDigestFor(K) });
  const second = sink();
  await svc.route({ messages: [] }, second);
  assert.equal(second.headers['x-devweft-route'], 'kilo/k1');
  const changed = setup([{ ...K, terms: 'New terms.' }], routes);
  changed.store.upsertRouterSource('kilo', { consentedAt: 1, consentDigest: consentDigestFor(K) });
  assert.equal((await changed.svc.describeSources())[0]?.status, 'needs-consent');
});

test('manual order wins; a daily limit removes a source until the next UTC day', async () => {
  const limited: RouterSource = { ...B, limits: { rpd: 1, note: '1 a day', verifiedOn: null } };
  const { store, svc, clock } = setup([A, limited], {
    'https://alpha.test/v1/models': models('a1'),
    'https://beta.test/v1/models': models('b1'),
    'https://alpha.test/v1/chat/completions': ok('from alpha'),
    'https://beta.test/v1/chat/completions': ok('from beta'),
  });
  store.upsertRouterSource('alpha', { keyId: 'key-a', priority: 2 });
  store.upsertRouterSource('beta', { priority: 1 });
  const one = sink();
  await svc.route({ messages: [] }, one);
  assert.equal(one.headers['x-devweft-route'], 'beta/b1');
  const two = sink();
  await svc.route({ messages: [] }, two);
  assert.equal(two.headers['x-devweft-route'], 'alpha/a1', 'beta used its one request today');
  clock.t = Date.UTC(2026, 11, 25, 0, 0, 1);
  const three = sink();
  await svc.route({ messages: [] }, three);
  assert.equal(three.headers['x-devweft-route'], 'beta/b1');
});

test('disabled, unconnected and unknown-pinned sources are never called; a pin moves its model first', async () => {
  const { store, fake, svc } = setup([A, B, P], {
    'https://beta.test/v1/models': models('b1', 'b2'),
    'https://beta.test/v1/chat/completions': ok('from beta'),
  });
  const out = sink();
  await svc.route({ model: 'beta/b2', messages: [] }, out);
  assert.equal(out.headers['x-devweft-route'], 'beta/b2');
  assert.ok(!fake.calls.some((c) => c.url.includes('alpha.test') || c.url.includes('paid.test')), 'no key for alpha, paid is off');
  const listed = await svc.listModels();
  assert.deepEqual(listed.data.map((m) => m.id), ['devweft/auto', 'devweft/coding', 'beta/b1', 'beta/b2']);
  store.upsertRouterSource('beta', { enabled: false });
  const off = sink();
  await svc.route({ messages: [] }, off);
  assert.equal(off.status, 503);
});

// Security review 5.4 regressions.
test('the timeout bounds only the wait for headers: a slow answer body still arrives', async () => {
  const store = openStore(':memory:');
  const slowBody = (): Response => new Response(new ReadableStream<Uint8Array>({
    async start(ctl) {
      await new Promise((r) => setTimeout(r, 60));
      ctl.enqueue(new TextEncoder().encode(JSON.stringify({ choices: [{ message: { content: 'late' } }] })));
      ctl.close();
    },
  }), { headers: { 'content-type': 'application/json' } });
  const fake = fakeFetch({ 'https://beta.test/v1/models': models('b1'), 'https://beta.test/v1/chat/completions': slowBody });
  const svc = createRouterService({ store, getSecret: () => null, fetch: fake.fetch, now: () => Date.now(), version: '1', sources: [B], timeoutMs: 20 });
  const out = sink();
  await svc.route({ messages: [] }, out);
  assert.equal(out.status, 200);
  assert.match(out.text, /late/);
});

test('a refused request relays only the upstream message, never the raw body', async () => {
  const { store, svc } = setup([A], {
    'https://alpha.test/v1/models': models('a1'),
    'https://alpha.test/v1/chat/completions': () => new Response('{"error":{"message":"bad messages","debug":"Authorization: Bearer sk-alpha-secret"}}', { status: 422 }),
  });
  store.upsertRouterSource('alpha', { keyId: 'key-a' });
  const out = sink();
  await svc.route({ messages: [] }, out);
  assert.equal(out.status, 422);
  assert.deepEqual(JSON.parse(out.text), { error: { message: 'bad messages', type: 'upstream_error' } });
});

test('a 400 "API key not valid" is a key problem: lock the source and fail over', async () => {
  const { store, svc } = setup([A, B], {
    'https://alpha.test/v1/models': models('a1'),
    'https://beta.test/v1/models': models('b1'),
    'https://alpha.test/v1/chat/completions': () => new Response('{"error":{"message":"API key not valid. Please pass a valid API key."}}', { status: 400 }),
    'https://beta.test/v1/chat/completions': ok('from beta'),
  });
  store.upsertRouterSource('alpha', { keyId: 'key-a' });
  const out = sink();
  const summary = await svc.route({ messages: [] }, out);
  assert.equal(out.status, 200);
  assert.match(out.text, /from beta/);
  assert.equal(summary.tried[0]?.outcome, 'auth');
});

test('noTraining keeps a request on sources that never train, and says so when none is left (9.3)', async () => {
  const may: RouterSource = { ...B, id: 'mayer', baseUrl: 'https://mayer.test/v1', dataUse: 'may-train' };
  const { svc, fake } = setup([may, B], {
    'https://mayer.test/v1/models': models('m1'),
    'https://beta.test/v1/models': models('b1'),
    'https://mayer.test/v1/chat/completions': ok('from mayer'),
    'https://beta.test/v1/chat/completions': ok('from beta'),
  });
  const out = sink();
  const summary = await svc.route({ messages: [] }, out, undefined, { noTraining: true });
  assert.equal(out.headers['x-devweft-route'], 'beta/b1');
  assert.ok(!fake.calls.some((c) => c.url.startsWith('https://mayer.test/v1/chat')), 'the may-train source is never called');
  assert.deepEqual(summary.tried.map((t) => t.source), ['beta']);
  const only = setup([may], { 'https://mayer.test/v1/models': models('m1'), 'https://mayer.test/v1/chat/completions': ok('x') });
  const none = sink();
  assert.equal((await only.svc.route({ messages: [] }, none, undefined, { noTraining: true })).status, 503);
  assert.match(none.text, /never trains on prompts/);
});

test('a local server gets the longer header timeout: a cold model load is not a network failure', async () => {
  const store = openStore(':memory:');
  const L: RouterSource = { ...B, id: 'loc', tier: 'local', baseUrl: 'http://127.0.0.1:11434/v1' };
  // Rejects like real fetch when the router aborts the wait.
  const late = (init?: RequestInit): Promise<Response> => new Promise((resolve, reject) => {
    const t = setTimeout(() => resolve(ok('warm now')), 60);
    init?.signal?.addEventListener('abort', () => { clearTimeout(t); reject(new Error('aborted')); });
  });
  const fake = fakeFetch({ 'http://127.0.0.1:11434/v1/models': models('l1'), 'http://127.0.0.1:11434/v1/chat/completions': late });
  const svc = createRouterService({ store, getSecret: () => null, fetch: fake.fetch, now: () => Date.now(), version: '1', sources: [L], timeoutMs: 20, localTimeoutMs: 500 });
  const out = sink();
  await svc.route({ messages: [] }, out);
  assert.equal(out.status, 200);
  assert.match(out.text, /warm now/);
});

test('a cloud source still times out at the short header timeout', async () => {
  const store = openStore(':memory:');
  const late = (init?: RequestInit): Promise<Response> => new Promise((resolve, reject) => {
    const t = setTimeout(() => resolve(ok('too late')), 60);
    init?.signal?.addEventListener('abort', () => { clearTimeout(t); reject(new Error('aborted')); });
  });
  const fake = fakeFetch({ 'https://beta.test/v1/models': models('b1'), 'https://beta.test/v1/chat/completions': late });
  const svc = createRouterService({ store, getSecret: () => null, fetch: fake.fetch, now: () => Date.now(), version: '1', sources: [B], timeoutMs: 20, localTimeoutMs: 500 });
  const out = sink();
  const summary = await svc.route({ messages: [] }, out);
  assert.equal(summary.status, 503);
  assert.deepEqual(summary.tried.map((t) => t.outcome), ['network']);
});
