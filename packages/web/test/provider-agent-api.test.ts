// R-U02b registry API client: stubbed fetch asserts request shapes
// (create/update/enable/disable/delete for providers and agents,
// reassign retry query, 409 provider-in-use surfacing), record parsing
// (metadata only, malformed rows never guessed) and the human-gate
// refusal passthrough.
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

const PROVIDER = {
  id: 'acme', kind: 'custom', displayName: 'Acme', baseUrl: 'https://api.acme.example/v1',
  keyId: 'key-1', keyOrigin: 'https://api.acme.example', models: ['m1'], enabled: true,
  createdAt: 1, updatedAt: 1,
};
const AGENT = {
  id: 'my-cli', kind: 'custom-cli', displayName: 'Mine', command: ['/usr/local/bin/my-cli', 'run'],
  sandboxLevel: 'L1', enabled: true, createdAt: 1, updatedAt: 1,
};

test('listProviders/listAgents parse metadata records and keep running counts', async () => {
  const mod = await import('../src/api.ts');
  // R-U01b contract: {rows,total} pages of 100 via getAllPages.
  await withFetch((url) => url.startsWith('/v1/providers')
    ? { status: 200, body: { rows: [{ ...PROVIDER, enabled: false, runningOnDisabledCount: 2 }], total: 1 } }
    : { status: 200, body: { rows: [AGENT], total: 1 } },
  async (calls) => {
    const providers = await mod.listProviders();
    assert.equal(providers.ok, true);
    if (providers.ok) {
      assert.equal(providers.value[0]?.id, 'acme');
      assert.equal(providers.value[0]?.enabled, false);
      assert.equal(providers.value[0]?.runningOnDisabledCount, 2);
      assert.deepEqual(providers.value[0]?.models, ['m1']);
      assert.equal(providers.value[0]?.keyId, 'key-1');
    }
    const agents = await mod.listAgents();
    assert.equal(agents.ok, true);
    if (agents.ok) assert.equal(agents.value[0]?.command?.[0], '/usr/local/bin/my-cli');
    assert.deepEqual(calls.map((c) => c.url), ['/v1/providers?limit=100&offset=0', '/v1/agents?limit=100&offset=0']);
  });
});

test('malformed provider rows are dropped, never guessed', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(() => ({ status: 200, body: { rows: [{ id: 'ok', enabled: true }, { nope: 1 }, null], total: 3 } }), async () => {
    const result = await mod.listProviders();
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.value.length, 1);
      assert.equal(result.value[0]?.id, 'ok');
    }
  });
});

test('provider create/update/enable/disable send exactly one shaped call each', async () => {
  const mod = await import('../src/api.ts');
  const bodies: unknown[] = [];
  await withFetch((url, init) => {
    bodies.push(init?.body !== undefined ? JSON.parse(String(init.body)) : null);
    if (url.startsWith('/v1/providers/acme')) return { status: 200, body: { provider: PROVIDER } };
    return { status: 201, body: { provider: PROVIDER } };
  }, async (calls) => {
    const created = await mod.createProviderRecord({ id: 'acme', kind: 'custom', baseUrl: 'https://api.acme.example/v1', keyId: 'key-1', models: ['m1'] });
    assert.equal(created.ok, true);
    if (created.ok) assert.equal(created.value.keyId, 'key-1');
    const updated = await mod.updateProviderRecord('acme', { displayName: 'Acme 2' });
    assert.equal(updated.ok, true);
    const disabled = await mod.setProviderEnabled('acme', false);
    assert.equal(disabled.ok, true);
    const enabled = await mod.setProviderEnabled('acme', true);
    assert.equal(enabled.ok, true);
    assert.deepEqual(calls.map((c) => `${c.init?.method} ${c.url}`), [
      'POST /v1/providers',
      'PUT /v1/providers/acme',
      'POST /v1/providers/acme/disable',
      'POST /v1/providers/acme/enable',
    ]);
    assert.deepEqual(bodies[0], { id: 'acme', kind: 'custom', baseUrl: 'https://api.acme.example/v1', keyId: 'key-1', models: ['m1'] });
    assert.deepEqual(bodies[1], { displayName: 'Acme 2' });
  });
});

test('provider delete without reassign surfaces 409 provider-in-use; retry carries reassignTo once', async () => {
  const mod = await import('../src/api.ts');
  let deletedWithReassign = 0;
  await withFetch((url) => {
    if (url.includes('reassignTo=')) {
      deletedWithReassign += 1;
      return { status: 200, body: { deleted: true, reassignedTo: 'beta' } };
    }
    return { status: 409, body: { error: { code: 'provider-in-use', message: 'provider "acme" is still referenced (3 references)' } } };
  }, async (calls) => {
    const first = await mod.deleteProviderRecord('acme');
    assert.equal(first.ok, false);
    if (!first.ok) {
      assert.equal(first.status, 409);
      assert.equal(first.code, 'provider-in-use');
      assert.match(first.serverMessage ?? '', /still referenced/);
    }
    assert.equal(deletedWithReassign, 0, 'no retry before confirmation');
    const second = await mod.deleteProviderRecord('acme', 'beta');
    assert.equal(second.ok, true);
    if (second.ok) assert.equal(second.value.reassignedTo, 'beta');
    assert.equal(deletedWithReassign, 1);
    assert.equal(calls[1]?.url, '/v1/providers/acme?reassignTo=beta');
    assert.equal(calls[1]?.init?.method, 'DELETE');
  });
});

test('agent create/update/enable/disable/delete send exactly one shaped call each', async () => {
  const mod = await import('../src/api.ts');
  await withFetch((url, init) => {
    const method = init?.method ?? 'GET';
    if (method === 'DELETE') return { status: 200, body: { deleted: true } };
    if (method === 'POST' && url === '/v1/agents') return { status: 201, body: { agent: AGENT } };
    return { status: 200, body: { agent: AGENT } };
  }, async (calls) => {
    const created = await mod.createAgentRecord({ id: 'my-cli', command: ['/usr/local/bin/my-cli', 'run'], sandboxLevel: 'L1' });
    assert.equal(created.ok, true);
    const updated = await mod.updateAgentRecord('my-cli', { displayName: 'Mine 2' });
    assert.equal(updated.ok, true);
    const disabled = await mod.setAgentEnabled('my-cli', false);
    assert.equal(disabled.ok, true);
    const removed = await mod.deleteAgentRecord('my-cli');
    assert.equal(removed.ok, true);
    if (removed.ok) assert.equal(removed.value.deleted, true);
    assert.deepEqual(calls.map((c) => `${c.init?.method} ${c.url}`), [
      'POST /v1/agents',
      'PUT /v1/agents/my-cli',
      'POST /v1/agents/my-cli/disable',
      'DELETE /v1/agents/my-cli',
    ]);
  });
});

test('human-gate refusal rides along verbatim with status and code', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(() => ({ status: 403, body: { error: { code: 'insufficient-scope', message: 'a human principal is required to create a provider' } } }), async () => {
    const result = await mod.createProviderRecord({ id: 'acme', kind: 'custom', baseUrl: 'https://x.example/v1' });
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.equal(result.serverMessage, 'a human principal is required to create a provider');
      assert.equal(result.status, 403);
      assert.equal(result.code, 'insufficient-scope');
    }
  });
});
