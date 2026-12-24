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

test('a network failure is the unreachable state, never fixtures pretending to be live (scenario: Network failure is unreachable, never fixtures)', async () => {
  const mod = await import('../src/dashboard.ts');
  const original = globalThis.fetch;
  globalThis.fetch = (async () => {
    throw new TypeError('fetch failed');
  }) as typeof fetch;
  try {
    const result = await mod.loadDashboard();
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.equal(result.failure.kind, 'unreachable');
      assert.equal(result.failure.retryable, true);
    }
  } finally {
    globalThis.fetch = original;
  }
});

test('501 on the dashboard route renders fixtures with the banner (scenario: 501 shows fixtures with the banner)', async () => {
  const mod = await import('../src/dashboard.ts');
  await withFetch(() => ({ status: 501, body: { error: { code: 'not-implemented', message: 'not implemented' } } }), async () => {
    const result = await mod.loadDashboard();
    assert.equal(result.ok, true);
    if (result.ok) assert.equal(result.source, 'fixture');
  });
});

test('200 with tokenEconomizer rows parses them verbatim (scenario: Rows render verbatim with the propose-only text)', async () => {
  const mod = await import('../src/dashboard.ts');
  const body = {
    ...LIVE,
    tokenEconomizer: [{
      projectId: 'alpha', host: 'opencode', sessions: 12, effectiveTokens: 45000,
      overheadTokens: 1200, factsInjected: 34, nudges: 3, toolpruneProposal: ['Bash', 'WebFetch'],
    }],
  };
  await withFetch(() => ({ status: 200, body }), async () => {
    const result = await mod.loadDashboard();
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.source, 'live');
      assert.equal(result.data.tokenEconomizer?.length, 1);
      assert.equal(result.data.tokenEconomizer?.[0]?.effectiveTokens, 45000);
      assert.deepEqual(result.data.tokenEconomizer?.[0]?.toolpruneProposal, ['Bash', 'WebFetch']);
    }
  });
});

function makeDashboard(partial: Record<string, unknown>): import('../src/dashboard.ts').Dashboard {
  return {
    agents: [], taskCounts: {}, providers: [], recentEscalations: [], freeRuns: 0, paidRuns: 0,
    ...(partial as object),
  } as import('../src/dashboard.ts').Dashboard;
}

test('isTaskEventRefresh accepts task/attempt events, rejects everything else (scenario: Task event refreshes live data)', async () => {
  const mod = await import('../src/dashboard.ts');
  assert.equal(mod.isTaskEventRefresh({ kind: 'attempt-launched', taskId: 't-1' }), true);
  assert.equal(mod.isTaskEventRefresh({ kind: 'task.created', taskId: 't-2' }), true);
  assert.equal(mod.isTaskEventRefresh({ kind: 'other', payload: { taskId: 't-3' } }), true);
  assert.equal(mod.isTaskEventRefresh({ kind: 'log.line', payload: 'text' }), false);
  assert.equal(mod.isTaskEventRefresh({ kind: 'heartbeat' }), false);
  assert.equal(mod.isTaskEventRefresh('attempt-launched'), false);
  assert.equal(mod.isTaskEventRefresh(null), false);
  assert.equal(mod.isTaskEventRefresh([{ kind: 'attempt-launched' }]), false);
});

test('the dashboard poll interval is ten seconds (scenario: Ten-second poll refreshes live data)', async () => {
  const mod = await import('../src/dashboard.ts');
  assert.equal(mod.DASHBOARD_POLL_MS, 10_000);
});

test('draft, leased and blocked have human labels (live builder states)', async () => {
  const mod = await import('../src/dashboard.ts');
  assert.equal(mod.STATE_LABELS['draft'], 'Draft');
  assert.equal(mod.STATE_LABELS['leased'], 'Leased');
  assert.equal(mod.STATE_LABELS['blocked'], 'Blocked');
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

// R-H17 (brand guide §03 mock, DESIGN §06): exactly three tiles —
// Verified (verified/total), Running, Review — from taskCounts; an
// absent state is unknown, never a guessed zero; tiles drill into Tasks.
// Blocked is not a tile: it is a Needs attention entry.
test('overviewMetrics: three tiles, verified/total, unknown never a guessed zero (scenario: Absent state renders unknown)', async () => {
  const mod = await import('../src/dashboard.ts');
  const metrics = mod.overviewMetrics(makeDashboard({ taskCounts: { running: 2, done: 7, blocked: 1 } }));
  assert.deepEqual(metrics.map((m) => [m.key, m.label]), [['verified', 'Verified'], ['running', 'Running'], ['review', 'Review']]);
  const byKey = Object.fromEntries(metrics.map((m) => [m.key, m]));
  assert.equal(byKey.verified?.value, 7);
  assert.equal(byKey.verified?.total, 10);
  assert.equal(byKey.verified?.display, '7/10');
  assert.equal(byKey.running?.display, '2');
  // taskCounts groups real rows: a missing state beside real counts is a true 0.
  assert.equal(byKey.review?.value, 0);
  // No task data at all: unknown, never a guessed zero.
  const empty = mod.overviewMetrics(makeDashboard({ taskCounts: {} }));
  assert.ok(empty.every((m) => m.value === null && m.display === '—'));
});

test('overviewMetrics: Review drills into awaiting-review, Verified into done (scenario: Metric drills into Tasks)', async () => {
  const mod = await import('../src/dashboard.ts');
  const byKey = Object.fromEntries(mod.overviewMetrics(makeDashboard({ taskCounts: { 'awaiting-review': 3, completed: 4 } })).map((m) => [m.key, m]));
  assert.equal(byKey.review?.value, 3);
  assert.equal(byKey.review?.drillState, 'awaiting-review');
  assert.equal(byKey.verified?.drillState, 'done');
  assert.equal(byKey.blocked, undefined, 'blocked is never a tile');
});

test('attentionItems: review, blocked, failed chips with one sentence each; honest empty (R-H17)', async () => {
  const mod = await import('../src/dashboard.ts');
  assert.deepEqual(mod.attentionItems(makeDashboard({})), []);
  const items = mod.attentionItems(makeDashboard({ taskCounts: { 'awaiting-review': 5, blocked: 2, failed: 1 } }));
  assert.deepEqual(items.map((i) => [i.key, i.chip, i.drillState]), [
    ['review', '5 reviews ready', 'awaiting-review'], ['blocked', '2 blocked', 'blocked'], ['failed', '1 failed', 'failed'],
  ]);
  assert.match(items[0]?.text ?? '', /^Inspect evidence and changes before integration\.$/);
  assert.equal(mod.attentionItems(makeDashboard({ taskCounts: { 'awaiting-review': 1 } }))[0]?.chip, '1 review ready');
});

test('stateTone maps states to the guide status colours (R-H17)', async () => {
  const { stateTone } = await import('../src/dashboard.ts');
  assert.deepEqual(['running', 'awaiting-review', 'blocked', 'integrated', 'done', 'ready', 'failed', 'draft'].map(stateTone),
    ['running', 'review', 'waiting', 'ok', 'ok', 'ready', 'failed', 'idle']);
});

test('nextRecovery: earliest future limit pause from /v1/quota rows, else null (R-H17)', async () => {
  const { nextRecovery } = await import('../src/dashboard.ts');
  const now = Date.parse('2026-12-14T12:00:00Z');
  const rows = [
    { id: 'a1', provider: 'codex', availability: { state: 'limit-paused', pausedUntil: now + 3_600_000, resetSource: 'x' } },
    { id: 'a2', provider: 'claude', availability: { state: 'limit-paused', pausedUntil: now + 600_000, resetSource: 'x' } },
    { id: 'a3', provider: 'old', availability: { state: 'limit-paused', pausedUntil: now - 1, resetSource: 'x' } },
    { id: 'a4', provider: 'ok', availability: { state: 'available' } },
  ];
  assert.deepEqual(nextRecovery(rows, now), { provider: 'claude', at: now + 600_000 });
  assert.equal(nextRecovery([rows[3]], now), null);
  assert.equal(nextRecovery(null, now), null);
  assert.equal(nextRecovery([{ junk: true }], now), null);
});

test('providerStatus: short honest per-provider line (R-H17)', async () => {
  const { providerStatus } = await import('../src/dashboard.ts');
  assert.deepEqual(providerStatus({ id: 'p', healthy: true, quotaUsedPct: null }), { label: 'signed in', tone: 'ok' });
  assert.deepEqual(providerStatus({ id: 'p', healthy: false, quotaUsedPct: null }), { label: 'paused', tone: 'wait' });
  assert.deepEqual(providerStatus({ id: 'p', healthy: null, quotaUsedPct: null }), { label: 'unknown', tone: 'idle' });
});

test('providerHealthCopy: healthy=true is "signed in", never optimistic Healthy (scenario: Quota never claims healthy without telemetry)', async () => {
  const mod = await import('../src/dashboard.ts');
  const signedIn = mod.providerHealthCopy({ id: 'omniroute', healthy: true, quotaUsedPct: null });
  assert.match(signedIn.label, /Signed in/);
  assert.doesNotMatch(signedIn.label, /^Healthy$/);
  assert.equal(mod.providerHealthCopy({ id: 'x', healthy: false, quotaUsedPct: null }).label, 'Limit paused');
  assert.equal(mod.providerHealthCopy({ id: 'y', healthy: null, quotaUsedPct: null }).label, 'Unknown');
});

// R-H01 correction round 3: an unknown tile value renders a SHORT
// dash plus a VISIBLE "unknown" word — never a full-width bar that
// reads as a loading skeleton — and the same words carry the
// accessible name. StatTile lives in primitives.tsx (needs React DOM,
// which node --test skips here); pin the CSS hooks + the accessible
// naming contract at source level, the same way ui-premium pins the
// shell CSS. The Playwright sweep shows it rendered.
test('unknown metric renders a short dash plus a visible "unknown" sublabel, with the same accessible name (scenario: Absent state renders unknown)', async () => {
  const { readFileSync } = await import('node:fs');
  const prim = readFileSync(new URL('../src/primitives.tsx', import.meta.url), 'utf8');
  const styles = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
  // Visible word (a plain sibling span, NOT sr-only) + short dash.
  assert.match(prim, /className="stat-unknown-word"/);
  assert.match(prim, /unknownLabel \?\? 'unknown'/);
  assert.doesNotMatch(prim, /className="sr-only">unknown/);
  // Accessible name carries label + the same unknown word.
  assert.match(prim, /aria-label=\{`\$\{label\}: \$\{unknownWord\}`\}/);
  // The dash span is inline-flex (short), never a block bar.
  assert.match(styles, /\.stat-value-unknown\s*\{[^}]*display:\s*inline-flex/);
  assert.match(styles, /\.stat-unknown-word\s*\{[^}]*color:\s*var\(--text-muted\)/);
});

test('flowStages: Plan -> Implement -> Review; only the in-flight stage is active (R-H17)', async () => {
  const mod = await import('../src/dashboard.ts');
  const stages = mod.flowStages(makeDashboard({ taskCounts: { draft: 1, ready: 2, running: 3, 'awaiting-review': 4, reviewed: 5 } }));
  assert.deepEqual(stages.map((s) => [s.key, s.label, s.value, s.active]), [
    ['plan', 'Plan', 3, false], ['implement', 'Implement', 3, true], ['review', 'Review', 4, false],
  ]);
  assert.deepEqual(stages.map((s) => s.drillState), ['ready', 'running', 'awaiting-review']);
  const reviewOnly = mod.flowStages(makeDashboard({ taskCounts: { 'awaiting-review': 2, ready: 1 } }));
  assert.deepEqual(reviewOnly.map((s) => s.active), [false, false, true]);
  const idle = mod.flowStages(makeDashboard({ taskCounts: { ready: 4, done: 2 } }));
  assert.ok(idle.every((s) => !s.active), 'nothing in flight: no highlight');
  assert.ok(mod.flowStages(makeDashboard({ taskCounts: {} })).every((s) => s.value === null && !s.active), 'no counts means unknown');
});

test('architectCopy reports holder, epoch and honest lease status (R-H04)', async () => {
  const { architectCopy } = await import('../src/dashboard.ts');
  const now = Date.parse('2026-12-13T12:00:00Z');
  const base = { projectId: 'p1', epoch: 9, renewedAt: '2026-12-13T11:00:00Z' };
  const live = architectCopy({ ...base, holder: 'claude/opus', expiresAt: '2026-12-13T13:00:00Z', live: true }, now);
  assert.equal(live.holder, 'claude/opus');
  assert.equal(live.epochLabel, 'epoch 9');
  assert.equal(live.status, 'Live lease');
  assert.equal(live.className, 'state-done');
  const expired = architectCopy({ ...base, holder: 'claude/opus', expiresAt: '2026-12-13T11:30:00Z', live: true }, now);
  assert.equal(expired.status, 'Lease expired');
  assert.equal(expired.className, 'state-waiting');
  const vacant = architectCopy({ ...base, holder: null, expiresAt: '2026-12-13T13:00:00Z', live: false }, now);
  assert.equal(vacant.status, 'Vacant');
  assert.equal(vacant.holder, 'No holder');
});

test('dashboard without architects still validates as live (older controllers)', async () => {
  const mod = await import('../src/dashboard.ts');
  await withFetch(() => ({ status: 200, body: LIVE }), async () => {
    const result = await mod.loadDashboard();
    assert.equal(result.ok && result.source, 'live');
    assert.equal(mod.DASHBOARD_FIXTURE.architects?.length, 1);
  });
});

// project-files-and-overview D7: shared overview KPIs render verbatim from
// the server payload. Five tiles, `—` for null members, capacity `—`
// without a probe, server trend only; absent overview = no tiles
// (honest absence, never derived client-side).
test('overviewKpiTiles: verbatim shared-overview rendering (scenario: Shared overview, verbatim)', async () => {
  const mod = await import('../src/dashboard.ts');
  const data = makeDashboard({
    overview: {
      projectId: null,
      reviewQueue: { count: 3, oldestAgeMs: 7_200_000 },
      firstPassRate: { passed: 4, decided: 5 },
      workerUtilisation: { active: 2, capacity: null },
      freeQuotaHeadroom: [
        { accountId: 'acct-a', remaining: 40, unit: 'requests' },
        { accountId: 'acct-b', remaining: null, unit: null },
      ],
      integrations: { today: 2, trend: [{ day: '2026-12-15', count: 2 }, { day: '2026-12-14', count: 1 }] },
    },
  });
  const tiles = mod.overviewKpiTiles(data);
  assert.deepEqual(tiles.map((t) => t.key), ['review-age', 'first-pass', 'utilisation', 'quota', 'integrations']);
  const byKey = Object.fromEntries(tiles.map((t) => [t.key, t]));
  assert.equal(byKey['review-age']?.display, '2.0h');
  assert.equal(byKey['review-age']?.detail, '3 waiting');
  assert.equal(byKey['review-age']?.drillState, 'awaiting-review');
  assert.equal(byKey['first-pass']?.display, '4/5');
  assert.equal(byKey['utilisation']?.display, '2');
  assert.equal(byKey['utilisation']?.detail, 'capacity —');
  assert.equal(byKey['quota']?.display, '40 requests');
  assert.equal(byKey['quota']?.detail, '2 accounts');
  assert.equal(byKey['integrations']?.display, '2');
  assert.equal(byKey['integrations']?.drillState, 'integrated');
});

test('overviewKpiTiles: null members render — (scenario: Unsourced KPI is honest absence)', async () => {
  const mod = await import('../src/dashboard.ts');
  const tiles = mod.overviewKpiTiles(makeDashboard({
    overview: {
      projectId: null,
      reviewQueue: null,
      firstPassRate: null,
      workerUtilisation: null,
      freeQuotaHeadroom: null,
      integrations: null,
    },
  }));
  assert.equal(tiles.length, 5);
  assert.ok(tiles.every((t) => t.display === '—' && t.detail === null));
});

test('overviewKpiTiles: capacity reported shows the denominator (scenario: Utilisation with a probe)', async () => {
  const mod = await import('../src/dashboard.ts');
  const tiles = mod.overviewKpiTiles(makeDashboard({
    overview: {
      projectId: null,
      reviewQueue: { count: 1, oldestAgeMs: null },
      firstPassRate: null,
      workerUtilisation: { active: 3, capacity: 8 },
      freeQuotaHeadroom: [{ accountId: 'a', remaining: null, unit: null }],
      integrations: { today: null, trend: [] },
    },
  }));
  const byKey = Object.fromEntries(tiles.map((t) => [t.key, t]));
  assert.equal(byKey['review-age']?.display, '—', 'unknown age renders the dash, count still shown');
  assert.equal(byKey['review-age']?.detail, '1 waiting');
  assert.equal(byKey['utilisation']?.display, '3');
  assert.equal(byKey['utilisation']?.detail, 'capacity 8');
  assert.equal(byKey['quota']?.display, '—', 'no reported figure: never estimated');
  assert.equal(byKey['integrations']?.display, '—');
});

test('overviewKpiTiles: absent overview yields no tiles (older controllers, honest absence)', async () => {
  const mod = await import('../src/dashboard.ts');
  assert.deepEqual(mod.overviewKpiTiles(makeDashboard({})), []);
  assert.deepEqual(mod.overviewKpiTiles(mod.DASHBOARD_FIXTURE), []);
});

test('loadDashboard passes overview through verbatim when the server sends it', async () => {
  const mod = await import('../src/dashboard.ts');
  const overview = {
    projectId: null,
    reviewQueue: { count: 1, oldestAgeMs: 60_000 },
    firstPassRate: null,
    workerUtilisation: { active: 1, capacity: null },
    freeQuotaHeadroom: null,
    integrations: null,
  };
  await withFetch(() => ({ status: 200, body: { ...LIVE, overview } }), async () => {
    const result = await mod.loadDashboard();
    assert.equal(result.ok, true);
    if (result.ok) assert.deepEqual(result.data.overview, overview);
  });
});

test('loadDashboard sends the project id; an unknown project is a failure, not fixtures', async () => {
  const mod = await import('../src/dashboard.ts');
  const urls: string[] = [];
  const real = globalThis.fetch;
  globalThis.fetch = (async (url: unknown) => {
    urls.push(String(url));
    return new Response(JSON.stringify({ error: { code: 'not-found', message: 'not found' } }), { status: 404 });
  }) as typeof fetch;
  try {
    const scoped = await mod.loadDashboard('my project');
    assert.equal(scoped.ok, false);
    await mod.loadDashboard();
    assert.deepEqual(urls, ['/v1/dashboard?projectId=my%20project', '/v1/dashboard']);
  } finally {
    globalThis.fetch = real;
  }
});
