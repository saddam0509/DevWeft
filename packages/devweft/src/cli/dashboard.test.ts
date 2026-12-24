import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { loadConfig } from '../config/index.ts';
import { Platform } from '../platform/index.ts';
import { ServeHandler } from './serve.ts';

// M9-03 (ADR-041; ADR-017/021; DW-003, DW-006): the controller-side
// dashboard builder (`ServeHandler.dashboardView`) assembles the contract
// shape read-only from the store: task counts by state, running agents from
// leases + launch events, per-provider health (null unless a limit pause
// makes it false), latest escalations, and free/paid runs by `priceClass`
// (unknown-price runs count in neither).

function freshHome(): { home: string; store: Store; handler: ServeHandler } {
  const home = mkdtempSync(join(tmpdir(), 'devweft-dashboard-'));
  const roots = Platform.paths({ home, env: {}, cwd: home });
  Platform.ensureRoots(roots);
  writeFileSync(join(roots.config, 'config.json'), '{"$schema":"urn:devweft:schema:config:v1"}\n', 'utf8');
  const store = openStore(join(roots.data, 'devweft.db'));
  const config = loadConfig({ userFile: join(roots.config, 'config.json') });
  const handler = new ServeHandler(store, config, 'cli', roots.data);
  return { home, store, handler };
}

function seed(store: Store): void {
  store.addProject({ id: 'alpha', repositoryPath: '/tmp/alpha', targetBranch: 'main' });

  // Tasks across lifecycle states.
  store.insertTask({ id: 't-running', projectId: 'alpha', title: 'Fix the bug', status: 'running', attempt: 2 });
  store.insertTask({ id: 't-done', projectId: 'alpha', title: 'Shipped', status: 'completed', attempt: 1 });
  store.insertTask({ id: 't-ready', projectId: 'alpha', title: 'Queued', status: 'ready', attempt: 0 });

  // A live lease on the running task (owner = provider/model/account).
  store.acquireLease({ taskId: 't-running', owner: 'openai/gpt-5/acct-1', ttlMs: 3_600_000 });

  // Accounts: one signed-in (openai), one paused (anthropic).
  store.upsertAccount({ id: 'acct-1', provider: 'openai' });
  store.setSignedIn('acct-1', true, Date.now());
  store.upsertAccount({ id: 'acct-2', provider: 'anthropic' });
  store.setLimitPause({ accountId: 'acct-2', pausedUntil: Date.now() + 3_600_000, resetSource: 'test' });

  // Catalogue: gpt-5 is free (zero cost), claude is paid, local is local-access.
  store.replaceCatalogueSnapshot([
    { provider: 'openai', model: 'gpt-5', entry: { cost: { input: 0, output: 0 } } },
    { provider: 'anthropic', model: 'claude-sonnet', entry: { cost: { input: 3, output: 15 } } },
    { provider: 'local', model: 'llama3.1', entry: {} },
  ], Date.now());
  store.replaceOverlayRows([
    { provider: 'local', model: 'llama3.1', access: 'local', source: 'test' },
  ]);

  // Launched attempts: 2 free (openai zero-cost + local), 1 paid, 1 unknown
  // (provider/model naming nothing in the catalogue).
  store.appendEvent({ projectId: 'alpha', taskId: 't-running', kind: 'attempt-launched', actor: 'scheduler', payload: { token: 7, attempt: 2, owner: 'openai/gpt-5/acct-1' } });
  store.appendEvent({ projectId: 'alpha', taskId: 't-done', kind: 'attempt-launched', actor: 'scheduler', payload: { token: 3, attempt: 1, owner: 'local/llama3.1' } });
  store.appendEvent({ projectId: 'alpha', taskId: 't-ready', kind: 'attempt-launched', actor: 'scheduler', payload: { token: 4, attempt: 1, owner: 'anthropic/claude-sonnet' } });
  store.appendEvent({ projectId: 'alpha', taskId: 't-ready', kind: 'attempt-launched', actor: 'scheduler', payload: { token: 5, attempt: 2, owner: 'mystery/model-x' } });

  // Escalations (the supervision view flattens reasons).
  store.appendEvent({ projectId: 'alpha', taskId: 't-ready', kind: 'supervision.escalated', actor: 'controller', payload: { reasons: [{ reason: 'attempts-exhausted' }] } });
  store.appendEvent({ projectId: 'alpha', taskId: 't-done', kind: 'supervision.escalated', actor: 'controller', payload: { reasons: ['stall'] } });
}

test('dashboard builder assembles counts, agents, providers, escalations and free/paid runs', async () => {
  const { home, store, handler } = freshHome();
  try {
    seed(store);
    const dash = await handler.dashboardView();

    // Task counts by lifecycle state, keys sorted.
    assert.deepEqual(dash.taskCounts, { completed: 1, ready: 1, running: 1 });
    assert.deepEqual(Object.keys(dash.taskCounts), ['completed', 'ready', 'running']);

    // The running attempt lists its lease model; role stays null (unknown).
    assert.equal(dash.agents.length, 1);
    const agent = dash.agents[0] as NonNullable<(typeof dash.agents)[number]>;
    assert.equal(agent.taskId, 't-running');
    assert.equal(agent.title, 'Fix the bug');
    assert.equal(agent.model, 'openai/gpt-5');
    assert.equal(agent.role, null);
    assert.equal(agent.state, 'running');
    assert.equal(agent.attempt, 2);
    assert.match(agent.startedAt ?? '', /^\d{4}-\d{2}-\d{2}T/);

    // Providers: paused anthropic is unhealthy; signed-in openai healthy;
    // quotaUsedPct is null everywhere (never derived from `remaining`).
    const byId = new Map(dash.providers.map((p) => [p.id, p]));
    assert.equal(byId.get('anthropic')?.healthy, false);
    assert.equal(byId.get('openai')?.healthy, true);
    for (const p of dash.providers) assert.equal(p.quotaUsedPct, null, p.id);

    // Escalations newest first (the t-done one was recorded last), reasons flattened.
    assert.equal(dash.recentEscalations.length, 2);
    assert.equal(dash.recentEscalations[0]?.taskId, 't-done');
    assert.equal(dash.recentEscalations[1]?.taskId, 't-ready');

    // Free/paid by priceClass: openai zero-cost + local = 2 free; anthropic
    // positive cost = 1 paid; mystery/model-x unknown counts in neither.
    assert.equal(dash.freeRuns, 2);
    assert.equal(dash.paidRuns, 1);
  } finally {
    store.close();
    rmSync(home, { recursive: true, force: true });
  }
});

test('dashboard builder is read-only: counts and rows unchanged after a read', async () => {
  const { home, store, handler } = freshHome();
  try {
    seed(store);
    const before = {
      tasks: store.listTasks('alpha').length,
      accounts: store.listAccounts().length,
      events: store.listEvents().length,
    };
    await handler.dashboardView();
    assert.deepEqual(
      {
        tasks: store.listTasks('alpha').length,
        accounts: store.listAccounts().length,
        events: store.listEvents().length,
      },
      before,
    );
  } finally {
    store.close();
    rmSync(home, { recursive: true, force: true });
  }
});

test('dashboard reports one architect lease per project with a lease row (R-H04)', async () => {
  const { home, store, handler } = freshHome();
  try {
    store.addProject({ id: 'alpha', repositoryPath: '/tmp/alpha', targetBranch: 'main' });
    store.addProject({ id: 'beta', repositoryPath: '/tmp/beta', targetBranch: 'main' });
    store.addProject({ id: 'gamma', repositoryPath: '/tmp/gamma', targetBranch: 'main' });
    const lease = store.acquireLeadershipLease({ projectId: 'alpha', holder: 'claude/opus/acct-1', ttlMs: 3_600_000 });
    assert.ok(lease);
    store.acquireLeadershipLease({ projectId: 'beta', holder: 'codex/sol/acct-2', ttlMs: 3_600_000 });
    store.vacateLeadershipLease('beta', 'codex/sol/acct-2', 1);
    const dash = await handler.dashboardView();
    const byProject = new Map(dash.architects.map((a) => [a.projectId, a]));
    // gamma has no lease row: omitted, never invented.
    assert.deepEqual([...byProject.keys()].sort(), ['alpha', 'beta']);
    const alpha = byProject.get('alpha');
    assert.equal(alpha?.holder, 'claude/opus/acct-1');
    assert.equal(alpha?.epoch, lease.token);
    assert.equal(alpha?.live, true);
    assert.match(alpha?.expiresAt ?? '', /^\d{4}-\d{2}-\d{2}T/);
    assert.match(alpha?.renewedAt ?? '', /^\d{4}-\d{2}-\d{2}T/);
    assert.equal(byProject.get('beta')?.holder, null);
    assert.equal(byProject.get('beta')?.live, false);
  } finally {
    store.close();
    rmSync(home, { recursive: true, force: true });
  }
});

// --- project-files-and-overview D2: shared overview KPIs -------------------

function seedOverview(store: Store): { waitingSince: number } {
  store.addProject({ id: 'alpha', repositoryPath: '/tmp/alpha', targetBranch: 'main' });
  const now = Date.now();
  const waitingSince = now - 3 * 60 * 60 * 1000; // 3 hours ago

  // Review queue: a task currently awaiting review, waiting since 3h ago.
  store.insertTask({ id: 't-waiting', projectId: 'alpha', title: 'Waiting', status: 'awaiting-review', attempt: 1 });
  store.appendEvent({ projectId: 'alpha', taskId: 't-waiting', kind: 'transition', actor: 'controller', payload: { from: 'running', to: 'awaiting-review' } });

  // First-pass: three decided tasks — first verdict pass, pass-then-fail
  // (first decides: counts as passed), fail-first (not first-pass). Plus a
  // queued review (verdict null) that must not count as decided.
  store.insertTask({ id: 't-pass1', projectId: 'alpha', title: 'P1', status: 'reviewed', attempt: 1 });
  store.insertTask({ id: 't-pass2', projectId: 'alpha', title: 'P2', status: 'reviewed', attempt: 2 });
  store.insertTask({ id: 't-fail1', projectId: 'alpha', title: 'F1', status: 'rejected', attempt: 1 });
  store.insertReview({ taskId: 't-pass1', projectId: 'alpha', verdict: 'pass' });
  store.insertReview({ taskId: 't-pass2', projectId: 'alpha', verdict: 'pass' });
  store.insertReview({ taskId: 't-pass2', projectId: 'alpha', verdict: 'fail' });
  store.insertReview({ taskId: 't-fail1', projectId: 'alpha', verdict: 'fail' });
  store.insertReview({ taskId: 't-waiting', projectId: 'alpha', verdict: null });

  // Utilisation: one running + two leased tasks active.
  store.insertTask({ id: 't-run', projectId: 'alpha', title: 'R', status: 'running', attempt: 1 });
  store.insertTask({ id: 't-lease1', projectId: 'alpha', title: 'L1', status: 'leased', attempt: 1 });
  store.insertTask({ id: 't-lease2', projectId: 'alpha', title: 'L2', status: 'leased', attempt: 1 });

  // Catalogue: free (zero cost) + paid (positive cost).
  store.replaceCatalogueSnapshot([
    { provider: 'openai', model: 'gpt-5', entry: { cost: { input: 0, output: 0 } } },
    { provider: 'anthropic', model: 'claude-sonnet', entry: { cost: { input: 3, output: 15 } } },
  ], now);
  store.upsertAccount({ id: 'acct-free', provider: 'openai' });
  store.upsertAccount({ id: 'acct-paid', provider: 'anthropic' });

  // Integrations: one today, two yesterday (via integration-recorded events;
  // store.appendEvent stamps created_at at insert time, so use backdated
  // rows through a direct events write is unnecessary — today's count is
  // the assertion, trend shape asserted by length/zero-fill).
  store.insertTask({ id: 't-merged', projectId: 'alpha', title: 'M', status: 'integrated', attempt: 1 });
  store.appendEvent({ projectId: 'alpha', taskId: 't-merged', kind: 'integration-recorded', actor: 'serve', payload: { mergeSha: 'abc123' } });

  return { waitingSince };
}

test('overview KPIs come from stored controller data (D2)', async () => {
  const { home, store, handler } = freshHome();
  try {
    const { waitingSince } = seedOverview(store);
    const dash = await handler.dashboardView();
    const ov = dash.overview;
    assert.ok(ov, 'overview present');
    assert.equal('taskCounts' in ov, false, 'taskCounts is never duplicated inside overview');

    // Review queue age: the one waiting task, aged from its latest
    // transition into awaiting-review. appendEvent stamps insert time, so
    // the age is small (just-inserted) but non-negative and bounded by the
    // window since seeding — never a fabricated large age.
    assert.ok(ov.reviewQueue);
    assert.equal(ov.reviewQueue?.count, 1);
    const age = ov.reviewQueue?.oldestAgeMs ?? -1;
    assert.ok(age >= 0 && age < 60_000, `age ${age} measured from the transition event`);
    void waitingSince;

    // First-pass: first verdict decides — pass, pass-then-fail => passed;
    // fail-first => not. decided = 3 tasks with a first verdict.
    assert.deepEqual(ov.firstPassRate, { passed: 2, decided: 3 });

    // Utilisation: 3 active; capacity from the probe or null — never a
    // fabricated ratio. The tile (object) is present either way.
    assert.ok(ov.workerUtilisation);
    assert.equal(ov.workerUtilisation?.active, 3);
    const cap = ov.workerUtilisation?.capacity;
    assert.ok(cap === null || (typeof cap === 'number' && cap >= 0));

    // Free-quota headroom: the free provider's account listed with null
    // remaining (no reader wired — honest absence, never a number).
    assert.ok(ov.freeQuotaHeadroom);
    const freeRows = ov.freeQuotaHeadroom ?? [];
    assert.equal(freeRows.length, 1);
    assert.equal(freeRows[0]?.accountId, 'acct-free');
    assert.equal(freeRows[0]?.remaining, null);
    assert.equal(freeRows[0]?.unit, null);

    // Integrations: today counted, 14-day trend zero-filled by day.
    assert.ok(ov.integrations);
    assert.equal(ov.integrations?.today, 1);
    assert.equal(ov.integrations?.trend.length, 14);
    assert.equal(ov.integrations?.trend.reduce((s, t) => s + t.count, 0), 1);
  } finally {
    store.close();
    rmSync(home, { recursive: true, force: true });
  }
});

test('overview honest absence: no data => null KPIs, never fabricated zeros', async () => {
  const { home, store, handler } = freshHome();
  try {
    store.addProject({ id: 'alpha', repositoryPath: '/tmp/alpha', targetBranch: 'main' });
    const dash = await handler.dashboardView();
    const ov = dash.overview;
    assert.ok(ov);
    assert.equal(ov.reviewQueue, null, 'empty queue => null, not a zero age');
    assert.equal(ov.firstPassRate, null, 'no verdicts => null');
    assert.equal(ov.workerUtilisation?.active, 0);
    assert.equal(ov.freeQuotaHeadroom, null, 'no accounts => null headroom');
    // Integrations: no records — a stored zero trend is data (D2); today is
    // a real zero count, never a fabricated series.
    assert.ok(ov.integrations);
    assert.equal(ov.integrations?.today, 0);
    assert.equal(ov.integrations?.trend.length, 14);
    assert.ok(ov.integrations?.trend.every((t) => t.count === 0));
  } finally {
    store.close();
    rmSync(home, { recursive: true, force: true });
  }
});

test('overview scoped to one project shows only that project; absent stays workspace-wide', async () => {
  const { home, store, handler } = freshHome();
  try {
    seedOverview(store);
    store.addProject({ id: 'beta', repositoryPath: '/tmp/beta', targetBranch: 'main' });

    const b = (await handler.dashboardView('beta')).overview;
    assert.equal(b?.projectId, 'beta');
    assert.equal(b?.firstPassRate, null);
    assert.equal(b?.reviewQueue, null);
    assert.equal(b?.workerUtilisation?.active, 0);
    assert.equal(b?.integrations?.today, 0);

    for (const [id, expected] of [['alpha', 'alpha'], [undefined, null]] as const) {
      const ov = (await handler.dashboardView(id)).overview;
      assert.equal(ov?.projectId, expected);
      assert.deepEqual(ov?.firstPassRate, { passed: 2, decided: 3 });
      assert.equal(ov?.reviewQueue?.count, 1);
      assert.equal(ov?.workerUtilisation?.active, 3);
      assert.equal(ov?.integrations?.today, 1);
    }
  } finally {
    store.close();
    rmSync(home, { recursive: true, force: true });
  }
});
