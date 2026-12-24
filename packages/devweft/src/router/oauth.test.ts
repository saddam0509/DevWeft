// OpenRouter PKCE sign-in (free-model-router 6.3): fake token endpoint, injected clock.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { codeChallenge, createOpenRouterOAuth, OAUTH_PENDING_TTL_MS, OPENROUTER_KEY_EXCHANGE_URL } from './oauth.ts';

const CB = 'http://localhost:4100/v1/router/oauth/callback';

function setup(reply: (body: Record<string, unknown>) => Response | Promise<Response> = () => Response.json({ key: 'sk-or-v1-fakefakefake' })) {
  let t = 1_000;
  const calls: Array<{ url: string; body: Record<string, unknown> }> = [];
  const saved: string[] = [];
  const oauth = createOpenRouterOAuth({
    now: () => t,
    fetch: (async (url: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body)) as Record<string, unknown>;
      calls.push({ url, body });
      return reply(body);
    }) as typeof fetch,
    saveKey: (k) => { saved.push(k); },
  });
  return { oauth, calls, saved, advance: (ms: number) => { t += ms; } };
}

function params(authUrl: string): URLSearchParams {
  const u = new URL(authUrl);
  assert.equal(`${u.origin}${u.pathname}`, 'https://openrouter.ai/auth');
  return u.searchParams;
}

test('start builds an S256 auth URL with a localhost callback and a fresh state', () => {
  const { oauth } = setup();
  const a = params(oauth.start(CB).authUrl);
  const b = params(oauth.start(CB).authUrl);
  assert.equal(a.get('callback_url'), CB);
  assert.equal(a.get('code_challenge_method'), 'S256');
  assert.match(a.get('code_challenge') ?? '', /^[A-Za-z0-9_-]{43}$/);
  assert.match(a.get('state') ?? '', /^[A-Za-z0-9_-]{43}$/);
  assert.notEqual(a.get('state'), b.get('state'));
  assert.notEqual(a.get('code_challenge'), b.get('code_challenge'));
});

test('start refuses a non-localhost callback', () => {
  const { oauth } = setup();
  assert.throws(() => oauth.start('https://evil.example/cb'), /localhost/);
  assert.throws(() => oauth.start('http://127.0.0.1:4100/cb'), /localhost/);
});

test('complete exchanges the code with the matching verifier and saves the key once', async () => {
  const { oauth, calls, saved } = setup();
  const p = params(oauth.start(CB).authUrl);
  const state = p.get('state') as string;
  assert.deepEqual(await oauth.complete(state, 'code-123'), { ok: true });
  assert.equal(calls.length, 1);
  assert.equal(calls[0]?.url, OPENROUTER_KEY_EXCHANGE_URL);
  assert.equal(calls[0]?.body.code, 'code-123');
  assert.equal(calls[0]?.body.code_challenge_method, 'S256');
  assert.equal(codeChallenge(calls[0]?.body.code_verifier as string), p.get('code_challenge'));
  assert.deepEqual(saved, ['sk-or-v1-fakefakefake']);
  // Single use: replaying the same state does nothing.
  const again = await oauth.complete(state, 'code-123');
  assert.equal(again.ok, false);
  assert.equal(calls.length, 1);
});

test('unknown state, expired state and a malformed code never call OpenRouter', async () => {
  const { oauth, calls, saved, advance } = setup();
  assert.equal((await oauth.complete('nope', 'code')).ok, false);
  const s1 = params(oauth.start(CB).authUrl).get('state') as string;
  assert.equal((await oauth.complete(s1, 'bad code<>')).ok, false);
  const s2 = params(oauth.start(CB).authUrl).get('state') as string;
  advance(OAUTH_PENDING_TTL_MS + 1);
  const late = await oauth.complete(s2, 'code');
  assert.equal(late.ok, false);
  assert.match(late.ok ? '' : late.reason, /10 minutes/);
  assert.equal(calls.length, 0);
  assert.deepEqual(saved, []);
});

test('a refused exchange, a missing key and a vault failure report a reason without the key', async () => {
  for (const [reply, pattern] of [
    [() => new Response('{}', { status: 403 }), /HTTP 403/],
    [() => Response.json({ nokey: true }), /usable key/],
  ] as const) {
    const { oauth, saved } = setup(reply);
    const s = params(oauth.start(CB).authUrl).get('state') as string;
    const r = await oauth.complete(s, 'code');
    assert.equal(r.ok, false);
    assert.match(r.ok ? '' : r.reason, pattern);
    assert.deepEqual(saved, []);
  }
  const locked = createOpenRouterOAuth({ now: () => 0, fetch: (async () => Response.json({ key: 'sk-or-v1-secretvalue' })) as unknown as typeof fetch, saveKey: () => { throw new Error('vault locked sk-or-v1-secretvalue'); } });
  const s = params(locked.start(CB).authUrl).get('state') as string;
  const r = await locked.complete(s, 'code');
  assert.equal(r.ok, false);
  assert.doesNotMatch(r.ok ? '' : r.reason, /sk-or/);
  assert.match(r.ok ? '' : r.reason, /vault/);
});

test('pending sign-ins are capped', async () => {
  const { oauth, calls } = setup();
  const first = params(oauth.start(CB).authUrl).get('state') as string;
  for (let i = 0; i < 10; i += 1) oauth.start(CB);
  assert.equal((await oauth.complete(first, 'code')).ok, false);
  assert.equal(calls.length, 0);
});
