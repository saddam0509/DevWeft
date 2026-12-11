// Dashboard loading (M9-01, DW-003/DW-024; ADR-041/018): feature-
// detects `GET /v1/dashboard` from UX-API-CONTRACTS.md — 404 falls
// back to contract fixtures with a visible banner flag, 200 renders
// live data with no banner, other failures classify explicitly.
// Stubbed fetch — no network.
import { test } from 'node:test';
import assert from 'node:assert/strict';

interface StubResponse {
  status: number;
  body: unknown;
}

async function withFetch<T>(
  respond: () => StubResponse,
  fn: () => Promise<T>,
): Promise<T> {
  const original = globalThis.fetch;
  globalThis.fetch = (async () => {
    const r = respond();
    return new Response(JSON.stringify(r.body), {
      status: r.status,
      headers: { 'content-type': 'application/json' },
    });
  }) as typeof fetch;
  try {
    return await fn();
  } finally {
    globalThis.fetch = original;
  }
}

const LIVE = {
  agents: [
    { taskId: 't-7', title: 'Wire the CLI', model: 'omniroute/coding-free-fallback', role: 'coder', state: 'running', startedAt: '2026-12-11T10:00:00Z', attempt: 1 },
  ],
  taskCounts: { running: 1, 'awaiting-review': 2, done: 5 },
  providers: [{ id: 'omniroute', healthy: true, quotaUsedPct: 12 }],
  recentEscalations: [{ taskId: 't-3', at: '2026-12-11T09:00:00Z', reason: 'quota' }],
  freeRuns: 42,
  paidRuns: 3,
};

test('404 on the dashboard route renders fixtures with the banner (scenario: Fixture banner while the route is absent)', async () => {
  const mod = await import('../src/dashboard.ts');
  await withFetch(() => ({ status: 404, body: { error: { code: 'not-found', message: 'no such route' } } }), async () => {
    const result = await mod.loadDashboard();
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.source, 'fixture');
      assert.ok(result.data.agents.length >= 1);
      assert.equal(result.data.freeRuns + result.data.paidRuns > 0, true);
    }
  });
});

test('200 on the dashboard route renders live data without the banner (scenario: Live data replaces fixtures without the banner)', async () => {
  const mod = await import('../src/dashboard.ts');
  await withFetch(() => ({ status: 200, body: LIVE }), async () => {
    const result = await mod.loadDashboard();
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.source, 'live');
      assert.equal(result.data.agents[0]?.taskId, 't-7');
      assert.equal(result.data.freeRuns, 42);
      assert.equal(result.data.taskCounts['awaiting-review'], 2);
    }
  });
});

test('a 500 surfaces the classified failure, never fixtures pretending to be live', async () => {
  const mod = await import('../src/dashboard.ts');
  await withFetch(() => ({ status: 500, body: { error: { code: 'internal', message: 'boom' } } }), async () => {
    const result = await mod.loadDashboard();
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.failure.kind, 'error');
  });
});

test('a network failure falls back to fixtures (route not reachable yet)', async () => {
  const mod = await import('../src/dashboard.ts');
  const original = globalThis.fetch;
  globalThis.fetch = (async () => {
    throw new TypeError('fetch failed');
  }) as typeof fetch;
  try {
    const result = await mod.loadDashboard();
    assert.equal(result.ok, true);
    if (result.ok) assert.equal(result.source, 'fixture');
  } finally {
    globalThis.fetch = original;
  }
});

test('the fixture matches the contract shape (agents, counts, providers, escalations, runs)', async () => {
  const mod = await import('../src/dashboard.ts');
  const f = mod.DASHBOARD_FIXTURE;
  assert.ok(Array.isArray(f.agents) && f.agents.length >= 2);
  for (const a of f.agents) {
    assert.equal(typeof a.taskId, 'string');
    assert.equal(typeof a.title, 'string');
    assert.equal(typeof a.model, 'string');
    assert.equal(typeof a.state, 'string');
  }
  assert.equal(typeof f.taskCounts, 'object');
  assert.ok(Array.isArray(f.providers));
  assert.ok(Array.isArray(f.recentEscalations));
  assert.equal(typeof f.freeRuns, 'number');
  assert.equal(typeof f.paidRuns, 'number');
});

test('state labels pair every state with a word, never colour alone', async () => {
  const mod = await import('../src/dashboard.ts');
  for (const [state, label] of Object.entries(mod.STATE_LABELS)) {
    assert.ok(label.length > 0, `${state} has no label`);
    assert.notEqual(label, state, `${state} label must say more than the raw key`);
  }
  assert.equal(mod.stateMeta('running').className, 'state-running');
  assert.equal(mod.stateMeta('awaiting-review').className, 'state-review');
  assert.equal(mod.stateMeta('failed').className, 'state-failed');
  assert.equal(mod.stateMeta('done').className, 'state-done');
  assert.equal(mod.stateMeta('something-else').className, 'state-neutral');
});
