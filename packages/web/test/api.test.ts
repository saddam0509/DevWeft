// API client (M5-02): diff/skills/licences calls over a stubbed fetch —
// no network. Asserts request shape and envelope classification only.
import { test } from 'node:test';
import assert from 'node:assert/strict';

interface StubResponse {
  status: number;
  body: unknown;
}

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
  try {
    return await fn(calls);
  } finally {
    globalThis.fetch = original;
  }
}

test('getTaskDiff returns the recorded diff text (scenario: Recorded diff is returned verbatim)', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(() => ({ status: 200, body: { taskId: 't1', diff: '+x\n-y' } }), async (calls) => {
    const result = await mod.getTaskDiff('t1');
    assert.equal(result.ok, true);
    if (result.ok) assert.equal(result.value, '+x\n-y');
    assert.equal(calls[0]?.url, '/v1/tasks/t1/diff');
  });
});

test('getTaskDiff maps an empty diff to the explicit empty state (scenario: No recorded diff is an explicit empty state)', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(() => ({ status: 200, body: { taskId: 't1', diff: '' } }), async () => {
    const result = await mod.getTaskDiff('t1');
    assert.equal(result.ok, true);
    if (result.ok) assert.equal(result.value, '');
  });
});

test('listReviewSkills queries review intakes (scenario: Scoped skill approval confirms before mutating)', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(() => ({ status: 200, body: { skills: [{ id: 's1', sourceName: 'x', origin: 'local', licence: 'MIT', status: 'review' }] } }), async (calls) => {
    const result = await mod.listReviewSkills();
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.value.length, 1);
      assert.equal(result.value[0]?.id, 's1');
    }
    assert.match(calls[0]?.url ?? '', /\/v1\/skills\?status=review/);
  });
});

test('postSkillDecision sends exactly one command POST (scenario: Scoped skill approval confirms before mutating)', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(() => ({ status: 200, body: { skill: { id: 's1' } } }), async (calls) => {
    const result = await mod.postSkillDecision('s1', 'approve');
    assert.equal(result.ok, true);
    assert.equal(calls.length, 1);
    assert.equal(calls[0]?.url, '/v1/skills/s1/commands');
    assert.equal(calls[0]?.init?.method, 'POST');
    assert.deepEqual(JSON.parse(String(calls[0]?.init?.body)), { command: 'approve' });
  });
});

test('postSkillDecision surfaces a server refusal via the envelope (scenario: Unscoped skill approval sends nothing)', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(() => ({ status: 403, body: { error: { code: 'insufficient-scope', message: 'principal lacks the required scope' } } }), async () => {
    const result = await mod.postSkillDecision('s1', 'approve');
    assert.equal(result.ok, false);
    if (!result.ok) assert.match(result.failure.message, /devweft ui|Not admitted/);
  });
});

test('getLicences returns the notices entries (scenario: Web UI About view lists the notices entries)', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(() => ({ status: 200, body: { licences: [{ name: 'react', version: '19.3.1', license: 'MIT' }] } }), async (calls) => {
    const result = await mod.getLicences();
    assert.equal(result.ok, true);
    if (result.ok) assert.deepEqual(result.value, [{ name: 'react', version: '19.3.1', license: 'MIT' }]);
    assert.equal(calls[0]?.url, '/v1/about/licences');
  });
});

test('getLicences maps the 501 (no notices) case to a classified failure (scenario: Missing notices file is explicit, not fabricated)', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(() => ({ status: 501, body: { error: { code: 'not-implemented', message: 'licences unavailable' } } }), async () => {
    const result = await mod.getLicences();
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.failure.kind, 'error');
  });
});
