// R-N02 API clients: stubbed fetch asserts request shape and
// envelope classification for accounts, quota and leadership.
import { test } from 'node:test';
import assert from 'node:assert/strict';

interface StubResponse { status: number; body: unknown }

function stubFetch(respond: (url: string, init?: RequestInit) => StubResponse, calls: Array<{ url: string; init?: RequestInit }>): typeof fetch {
  return (async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    calls.push({ url, init });
    const r = respond(url, init);
    return new Response(JSON.stringify(r.body), { status: r.status, headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
}

async function withFetch<T>(respond: (url: string, init?: RequestInit) => StubResponse, fn: (calls: Array<{ url: string; init?: RequestInit }>) => Promise<T>): Promise<T> {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const original = globalThis.fetch;
  globalThis.fetch = stubFetch(respond, calls);
  try { return await fn(calls); } finally { globalThis.fetch = original; }
}

const ACCOUNT = { id: 'gh-acme', provider: 'github', signedIn: false, signedInAt: null, pausedUntil: null, resetSource: null };

test('listAccountsWithQuota reads both routes and joins by id', async () => {
  const mod = await import('../src/api.ts');
  await withFetch((url) => url.startsWith('/v1/accounts')
    ? { status: 200, body: { rows: [ACCOUNT], total: 1 } }
    : { status: 200, body: { rows: [{ id: 'gh-acme', provider: 'github', signedIn: false, signedInAt: null, availability: { state: 'available' }, attemptsLast24h: 0, remaining: { state: 'unknown', reason: 'no-reader' } }], total: 1 } },
  async (calls) => {
    const result = await mod.listAccountsWithQuota();
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.value.accounts.length, 1);
      assert.equal(result.value.quota.length, 1);
      assert.equal(result.value.quotaStale, false);
    }
    assert.ok(calls.some((c) => c.url === '/v1/accounts?limit=100&offset=0'));
    assert.ok(calls.some((c) => c.url === '/v1/quota?limit=100&offset=0'));
  });
});

test('listAccountsWithQuota pages through until total (opus fix 2)', async () => {
  const mod = await import('../src/api.ts');
  const accounts = Array.from({ length: 101 }, (_, i) => ({ ...ACCOUNT, id: `acct-${i}` }));
  await withFetch((url) => {
    const parsed = new URL(url, 'http://loopback.invalid');
    if (parsed.pathname === '/v1/accounts') {
      const limit = Number(parsed.searchParams.get('limit') ?? '25');
      const offset = Number(parsed.searchParams.get('offset') ?? '0');
      return { status: 200, body: { rows: accounts.slice(offset, offset + limit), total: accounts.length } };
    }
    return { status: 200, body: { rows: [], total: 0 } };
  }, async (calls) => {
    const result = await mod.listAccountsWithQuota();
    assert.equal(result.ok, true);
    if (result.ok) assert.equal(result.value.accounts.length, 101, 'all pages joined, never a silent first page');
    assert.ok(calls.some((c) => c.url === '/v1/accounts?limit=100&offset=100'));
  });
});

test('quota 501 degrades to accounts with quotaStale, never a failure', async () => {
  const mod = await import('../src/api.ts');
  await withFetch((url) => url.startsWith('/v1/accounts')
    ? { status: 200, body: { rows: [ACCOUNT], total: 1 } }
    : { status: 501, body: { error: { code: 'not-implemented', message: 'quota not wired' } } },
  async () => {
    const result = await mod.listAccountsWithQuota();
    assert.equal(result.ok, true);
    if (result.ok) { assert.deepEqual(result.value.quota, []); assert.equal(result.value.quotaStale, true); }
  });
});

test('postAccount sends id+provider and returns the confirmed account', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(() => ({ status: 201, body: { account: ACCOUNT } }), async (calls) => {
    const result = await mod.postAccount({ id: 'gh-acme', provider: 'github' });
    assert.equal(result.ok, true);
    assert.equal(calls[0]?.url, '/v1/accounts');
    assert.equal(calls[0]?.init?.method, 'POST');
    assert.deepEqual(JSON.parse(String(calls[0]?.init?.body)), { id: 'gh-acme', provider: 'github' });
  });
});

test('account commands send exactly one POST each with the right body', async () => {
  const mod = await import('../src/api.ts');
  const bodies: unknown[] = [];
  await withFetch((_url, init) => { bodies.push(JSON.parse(String(init?.body))); return { status: 200, body: { account: ACCOUNT } }; }, async (calls) => {
    await mod.postAccountCommand('gh-acme', { command: 'sign-in' });
    await mod.postAccountCommand('gh-acme', { command: 'pause', pausedUntil: 123, resetSource: 'manual' });
    await mod.postAccountCommand('gh-acme', { command: 'clear-pause' });
    assert.equal(calls[0]?.url, '/v1/accounts/gh-acme/commands');
    assert.deepEqual(bodies, [
      { command: 'sign-in' },
      { command: 'pause', pausedUntil: 123, resetSource: 'manual' },
      { command: 'clear-pause' },
    ]);
  });
});

test('account 403 classifies not-admitted with the server message verbatim', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(() => ({ status: 403, body: { error: { code: 'insufficient-scope', message: 'principal may not change account state' } } }), async () => {
    const result = await mod.postAccountCommand('gh-acme', { command: 'sign-in' });
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.equal(result.failure.kind, 'not-admitted');
      assert.equal(result.serverMessage, 'principal may not change account state');
    }
  });
});

const LEAD = { projectId: 'p1', candidateIds: ['a/x'], minHoldMs: 300000, leaseTtlMs: 60000, holder: null, token: 0, expiry: 0, acquiredAt: null, renewedAt: null, history: [] };

test('getLeadership and postLeadership use the project leadership routes', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(() => ({ status: 200, body: LEAD }), async (calls) => {
    const got = await mod.getLeadership('p1');
    assert.equal(got.ok, true);
    if (got.ok) assert.equal(got.value.holder, null);
    const saved = await mod.postLeadership('p1', ['b/y', 'a/x']);
    assert.equal(saved.ok, true);
    assert.equal(calls[0]?.url, '/v1/projects/p1/leadership');
    assert.equal(calls[1]?.url, '/v1/projects/p1/leadership');
    assert.equal(calls[1]?.init?.method, 'POST');
    assert.deepEqual(JSON.parse(String(calls[1]?.init?.body)), { candidateIds: ['b/y', 'a/x'] });
  });
});

test('listModels returns provider/model rows', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(() => ({ status: 200, body: { rows: [{ provider: 'omniroute', model: 'free', entry: {} }], total: 1 } }), async (calls) => {
    const result = await mod.listModels();
    assert.equal(result.ok, true);
    if (result.ok) assert.equal(result.value[0]?.provider, 'omniroute');
    assert.equal(calls[0]?.url, '/v1/models?limit=100&offset=0');
  });
});
