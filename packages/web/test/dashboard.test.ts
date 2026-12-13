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

test('boardColumnModel: a count without agent cards is a link column, not empty text (scenario: Draft count links instead of claiming empty)', async () => {
  const mod = await import('../src/dashboard.ts');
  const columns = mod.boardColumnModel(makeDashboard({ taskCounts: { draft: 2, done: 128 } }));
  const draft = columns.find((c) => c.state === 'draft');
  assert.equal(draft?.kind, 'link');
  assert.equal(draft?.count, 2);
  assert.equal(draft?.label, 'Draft');
  const done = columns.find((c) => c.state === 'done');
  assert.equal(done?.kind, 'link');
  assert.equal(done?.count, 128);
});

test('boardColumnModel: a zero count keeps the honest empty kind (scenario: Zero count keeps the honest empty text)', async () => {
  const mod = await import('../src/dashboard.ts');
  const columns = mod.boardColumnModel(makeDashboard({ taskCounts: { draft: 0 } }));
  assert.equal(columns[0]?.kind, 'empty');
  assert.equal(columns[0]?.count, 0);
});

test('boardColumnModel: agents present make the cards kind with the count from taskCounts', async () => {
  const mod = await import('../src/dashboard.ts');
  const agent = { taskId: 't-1', title: 'Wire', model: 'm/x', role: 'coder', state: 'running', startedAt: null, attempt: 1 };
  const columns = mod.boardColumnModel(makeDashboard({ agents: [agent], taskCounts: { running: 3 } }));
  assert.equal(columns[0]?.kind, 'cards');
  assert.equal(columns[0]?.count, 3);
  assert.equal(columns[0]?.agents.length, 1);
});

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

// R-H01 / MM-14 (DESIGN §06, web-ui delta "Overview metrics come only
// from real counts"): the four tiles read taskCounts; an absent state
// is unknown, never a guessed zero; tiles drill into Tasks.
test('overviewMetrics: absent state renders unknown, never a guessed zero (scenario: Absent state renders unknown)', async () => {
  const mod = await import('../src/dashboard.ts');
  const metrics = mod.overviewMetrics(makeDashboard({ taskCounts: { running: 2, done: 7 } }));
  const byKey = Object.fromEntries(metrics.map((m) => [m.key, m]));
  assert.equal(byKey.verified?.value, 7);
  assert.equal(byKey.running?.value, 2);
  // taskCounts groups real rows: a missing state beside real counts is a true 0.
  assert.equal(byKey.review?.value, 0);
  assert.equal(byKey.blocked?.value, 0);
  // No task data at all: unknown, never a guessed zero.
  const empty = Object.fromEntries(mod.overviewMetrics(makeDashboard({ taskCounts: {} })).map((m) => [m.key, m]));
  assert.equal(empty.verified?.value, null);
  assert.equal(empty.blocked?.value, null);
});

test('overviewMetrics: ready reviews drills into awaiting-review; blocked drills into blocked (scenario: Metric drills into Tasks)', async () => {
  const mod = await import('../src/dashboard.ts');
  const metrics = mod.overviewMetrics(makeDashboard({ taskCounts: { 'awaiting-review': 3, blocked: 1, completed: 4 } }));
  const byKey = Object.fromEntries(metrics.map((m) => [m.key, m]));
  assert.equal(byKey.review?.value, 3);
  assert.equal(byKey.review?.drillState, 'awaiting-review');
  assert.equal(byKey.blocked?.value, 1);
  assert.equal(byKey.blocked?.drillState, 'blocked');
  assert.equal(byKey.verified?.value, 4);
});

test('attentionItems: review + blocked + latest escalation, honest empty (scenario: Escalation appears once with its reason)', async () => {
  const mod = await import('../src/dashboard.ts');
  assert.deepEqual(mod.attentionItems(makeDashboard({})), []);
  const items = mod.attentionItems(makeDashboard({
    taskCounts: { 'awaiting-review': 2, blocked: 1 },
    recentEscalations: [{ taskId: 't-9', at: '2026-12-11T09:00:00Z', reason: 'quota exhausted' }],
  }));
  assert.deepEqual(items.map((i) => i.key), ['review', 'blocked', 'escalation']);
  assert.match(items[2]?.text ?? '', /t-9/);
  assert.match(items[2]?.text ?? '', /quota exhausted/);
  assert.equal(items[2]?.taskId, 't-9');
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

test('flowStages: Plan -> Implement -> Review -> Verified from real counts; unknown stays unknown (R-H03)', async () => {
  const mod = await import('../src/dashboard.ts');
  const stages = mod.flowStages(makeDashboard({ taskCounts: { draft: 1, ready: 2, running: 3, 'awaiting-review': 4, reviewed: 5, 'approved-merge': 1 } }));
  assert.deepEqual(stages.map((s) => [s.key, s.label, s.value]), [
    ['plan', 'Plan', 3], ['implement', 'Implement', 3], ['review', 'Review', 4], ['verified', 'Verified', 6],
  ]);
  assert.deepEqual(stages.map((s) => s.drillState), ['ready', 'running', 'awaiting-review', 'done']);
  assert.ok(mod.flowStages(makeDashboard({ taskCounts: {} })).every((s) => s.value === null), 'no counts means unknown');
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
