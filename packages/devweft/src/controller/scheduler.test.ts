import { test } from 'node:test';
import assert from 'node:assert/strict';
import { completeTaskInput, harness, freeWorkerCandidate } from './harness.ts';
import { openStore } from '../store/index.ts';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createController } from './index.ts';

test('eligible candidate is leased (scenario: Eligible candidate is leased)', () => {
  const h = harness();
  h.controller.createTask(completeTaskInput('t1'));
  h.controller.tick();
  const lease = h.store.currentLease('t1');
  assert.ok(lease);
  assert.equal(lease.owner, 'acme/tool-1/acct-1');
  assert.equal(lease.token, 1);
  assert.equal(h.store.getTask('t1')?.status, 'leased');
  h.cleanup();
});

test('no eligible candidate leaves task ready with reasons recorded (scenario: No eligible candidate)', () => {
  const paid = {
    provider: 'acme', model: 'paid-1',
    entry: { cost: { input: 3, output: 15 }, tool_call: true, reasoning: true, limit: { context: 128000 } },
    listed: true,
    overlay: { access: 'api-key', trainsOnPrompts: false },
    account: { id: 'a1', signedIn: true },
  };
  const h = harness({ candidates: [paid] });
  h.controller.createTask(completeTaskInput('t1'));
  h.controller.tick();
  assert.equal(h.store.getTask('t1')?.status, 'ready');
  assert.equal(h.store.currentLease('t1'), null);
  const events = h.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'no-eligible-candidate');
  assert.equal(events.length, 1);
  const payload = events[0]?.payload as { reasons?: string[] };
  assert.ok(payload.reasons?.includes('spend-paid'));
  h.cleanup();
});

// M8-05 correction 2 (#79): the dispatcher's exit handler applies exactly
// one fenced lifecycle transition per worker exit. A clean exit with NO
// MCP report (no task_complete, no checkpoint+stop) is worker loss:
// running -> retryable, lease released, one transition event; a stale
// token or an already-moved task is a no-op (attempt-exited stands).
test('clean exit without a completion report is worker loss (scenario: Clean exit without completion report is worker loss)', () => {
  const h = harness();
  h.controller.createTask(completeTaskInput('t1'));
  h.controller.tick();
  const lease = h.store.currentLease('t1');
  assert.ok(lease);
  h.controller.markRunning('t1', lease.owner, lease.token);

  const row = h.controller.applyAttemptExit({ taskId: 't1', owner: lease.owner, token: lease.token, reason: 'completed', reported: false });
  assert.equal(row.status, 'retryable');
  assert.equal(h.store.currentLease('t1'), null, 'lease released at exit so a later tick can re-lease');

  const transitions = h.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'transition' && e.taskId === 't1');
  const loss = transitions.filter((e) => (e.payload as { to?: string }).to === 'retryable');
  assert.equal(loss.length, 1, 'exactly one retryable transition');
  assert.equal((loss[0]?.payload as { reason?: string } | undefined)?.reason, 'exited-without-report');

  // The exit is fenced and idempotent: a second application under the same
  // token (now released) moves nothing, and a stale token never does.
  const again = h.controller.applyAttemptExit({ taskId: 't1', owner: lease.owner, token: lease.token, reason: 'crashed', reported: false });
  assert.equal(again.status, 'retryable');
  const stale = h.controller.applyAttemptExit({ taskId: 't1', owner: lease.owner, token: lease.token + 99, reason: 'crashed', reported: false });
  assert.equal(stale.status, 'retryable');
  assert.equal(
    h.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'transition' && e.taskId === 't1' && (e.payload as { to?: string }).to === 'retryable').length,
    1,
    'no second transition',
  );
  h.cleanup();
});

test('completed exit after an MCP report applies no second transition (scenario: Clean task_complete exit queues review)', () => {
  const h = harness();
  h.controller.createTask(completeTaskInput('t1'));
  h.controller.tick();
  const lease = h.store.currentLease('t1');
  assert.ok(lease);
  h.controller.markRunning('t1', lease.owner, lease.token);
  h.controller.completeTask('t1', lease.owner, lease.token);
  assert.equal(h.store.getTask('t1')?.status, 'awaiting-review');

  const row = h.controller.applyAttemptExit({ taskId: 't1', owner: lease.owner, token: lease.token, reason: 'completed', reported: true });
  assert.equal(row.status, 'awaiting-review', 'MCP-applied state stands; the exit handler adds nothing');
  const transitions = h.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'transition' && e.taskId === 't1' && (e.payload as { to?: string }).to === 'retryable');
  assert.equal(transitions.length, 0, 'no retryable transition after task_complete');
  h.cleanup();
});

test('crashed exit is worker loss even without a report (scenario: Unexpected crash is worker loss)', () => {
  const h = harness();
  h.controller.createTask(completeTaskInput('t1'));
  h.controller.tick();
  const lease = h.store.currentLease('t1');
  assert.ok(lease);
  h.controller.markRunning('t1', lease.owner, lease.token);

  const row = h.controller.applyAttemptExit({ taskId: 't1', owner: lease.owner, token: lease.token, reason: 'crashed', reported: false });
  assert.equal(row.status, 'retryable');
  assert.equal(h.store.currentLease('t1'), null);
  const loss = h.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'transition' && e.taskId === 't1' && (e.payload as { to?: string }).to === 'retryable');
  assert.equal(loss.length, 1);
  assert.equal((loss[0]?.payload as { reason?: string } | undefined)?.reason, 'worker-loss');
  h.cleanup();
});

// M8-05 (item 2, #79): a blocked task must not flood the store with one
// identical `no-eligible-candidate` event per scheduler tick. Emit on
// blocked-state start or reason change only; unblocking then blocking
// again emits a fresh event.
test('repeated ticks with unchanged reasons emit exactly one no-eligible-candidate event (scenario: Repeated ticks with unchanged reasons emit one event)', () => {
  const paid = {
    provider: 'acme', model: 'paid-1',
    entry: { cost: { input: 3, output: 15 }, tool_call: true, reasoning: true, limit: { context: 128000 } },
    listed: true,
    overlay: { access: 'api-key', trainsOnPrompts: false },
    account: { id: 'a1', signedIn: true },
  };
  const h = harness({ candidates: [paid] });
  h.controller.createTask(completeTaskInput('t1'));
  for (let i = 0; i < 20; i++) h.controller.tick();
  assert.equal(h.store.getTask('t1')?.status, 'ready');
  const events = h.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'no-eligible-candidate');
  assert.equal(events.length, 1, `expected 1 blocked event in 20 ticks, got ${events.length}`);
  h.cleanup();
});

test('changed reasons emit a new event; unblocking then blocking again emits a new one (scenario: Changed reasons and re-blocking emit fresh events)', () => {
  // One candidate whose account sign-in flips through the injected object:
  // ticking signed-out gives signed-out; signing in (still paid) changes
  // the reasons to spend-paid only.
  const paid = {
    provider: 'acme', model: 'paid-1',
    entry: { cost: { input: 3, output: 15 }, tool_call: true, reasoning: true, limit: { context: 128000 } },
    listed: true,
    overlay: { access: 'api-key', trainsOnPrompts: false },
    account: { id: 'a1', signedIn: false },
  };
  const h = harness({ candidates: [paid] });
  h.controller.createTask(completeTaskInput('t1'));
  h.controller.tick();
  h.controller.tick();
  let events = h.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'no-eligible-candidate');
  assert.equal(events.length, 1);
  assert.ok((events[0]?.payload as { reasons?: string[] } | undefined)?.reasons?.includes('signed-out'));

  (paid.account as { signedIn: boolean }).signedIn = true;
  h.controller.tick();
  h.controller.tick();
  events = h.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'no-eligible-candidate');
  assert.equal(events.length, 2, 'reason change emits a fresh event');
  assert.ok((events[1]?.payload as { reasons?: string[] } | undefined)?.reasons?.includes('spend-paid'));

  // Unblock: make the candidate eligible so the task leases, then expire
  // the lease back to ready while the candidate is paid again — blocking
  // again must emit a third event.
  paid.entry = { cost: { input: 0, output: 0 }, tool_call: true, reasoning: true, limit: { context: 128000 } };
  h.controller.tick();
  assert.equal(h.store.getTask('t1')?.status, 'leased');
  events = h.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'no-eligible-candidate');
  assert.equal(events.length, 2, 'leasing emits no blocked event');

  paid.entry = { cost: { input: 3, output: 15 }, tool_call: true, reasoning: true, limit: { context: 128000 } };
  h.controller.transition('t1', 'running', { actor: 'scheduler' });
  h.controller.transition('t1', 'blocked', { actor: 'scheduler', reason: 'wait' });
  h.controller.transition('t1', 'ready', { actor: 'scheduler', reason: 'retry' });
  h.controller.tick();
  h.controller.tick();
  events = h.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'no-eligible-candidate');
  assert.equal(events.length, 3, 're-blocking after unblocking emits a fresh event');
  h.cleanup();
});

test('empty candidate list leaves task ready with an event naming no candidates', () => {
  const h = harness({ candidates: [] });
  h.controller.createTask(completeTaskInput('t1'));
  h.controller.tick();
  assert.equal(h.store.getTask('t1')?.status, 'ready');
  const events = h.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'no-eligible-candidate');
  assert.equal(events.length, 1);
  h.cleanup();
});

test('global cap reached in another project blocks leasing (scenario: Global cap reached in another project)', () => {
  const h = harness({
    maxConcurrentGlobal: 1,
    projects: [
      { id: 'p1', trainingConsent: true },
      { id: 'p2', trainingConsent: true },
    ],
  });
  h.controller.createTask(completeTaskInput('a1', { projectId: 'p1' }));
  h.controller.createTask(completeTaskInput('b1', { projectId: 'p2' }));
  h.controller.tick();
  const a = h.store.getTask('a1')?.status;
  const b = h.store.getTask('b1')?.status;
  // Deterministic id order: a1 leased first, b1 waits.
  assert.equal(a, 'leased');
  assert.equal(b, 'ready');
  assert.equal(h.store.currentLease('b1'), null);
  h.cleanup();
});

test('per-project cap limits only its project (scenario: Per-project cap limits only its project)', () => {
  const h = harness({
    maxConcurrentPerProject: 1,
    projects: [
      { id: 'p1', trainingConsent: true },
      { id: 'p2', trainingConsent: true },
    ],
  });
  h.controller.createTask(completeTaskInput('a1', { projectId: 'p1' }));
  h.controller.createTask(completeTaskInput('a2', { projectId: 'p1' }));
  h.controller.createTask(completeTaskInput('b1', { projectId: 'p2' }));
  h.controller.tick();
  assert.equal(h.store.getTask('a1')?.status, 'leased');
  assert.equal(h.store.getTask('a2')?.status, 'ready');
  assert.equal(h.store.getTask('b1')?.status, 'leased');
  h.cleanup();
});

test('draft with an unsatisfied dependency is not promoted; becomes ready when satisfied (scenario: draft to ready)', () => {
  const h = harness();
  h.controller.createTask(completeTaskInput('base'));
  h.controller.createTask(completeTaskInput('child', { dependencies: ['base'] }));
  h.controller.tick();
  assert.equal(h.store.getTask('child')?.status, 'draft');
  // Drive base to reviewed.
  const lease = h.store.currentLease('base');
  assert.ok(lease);
  h.controller.markRunning('base', lease.owner, lease.token);
  h.controller.completeTask('base', lease.owner, lease.token);
  h.controller.recordReview('base', 'pass', 'architect-1');
  h.controller.tick();
  // Child promoted (ready), then leased in the same tick if capacity allows.
  const child = h.store.getTask('child');
  assert.ok(child?.status === 'ready' || child?.status === 'leased');
  h.cleanup();
});

test('leased expiry before start returns to ready and re-leases with a higher token (scenario: Leased expiry before start returns to ready)', () => {
  const h = harness({ leaseTtlMs: 1000 });
  h.controller.createTask(completeTaskInput('t1'));
  h.controller.tick();
  const first = h.store.currentLease('t1');
  assert.ok(first);
  h.setNow(1_700_000_000_000 + 5000);
  h.controller.tick();
  // After expiry sweep the task returns to ready; a later tick re-leases it.
  h.controller.tick();
  const second = h.store.currentLease('t1');
  assert.ok(second);
  assert.ok(second.token > first.token);
  assert.equal(h.store.getTask('t1')?.status, 'leased');
  h.cleanup();
});

test('running expiry becomes retryable, then re-leases with attempt+1 and a higher token (scenario: Running to retryable on lease expiry)', () => {
  const h = harness({ leaseTtlMs: 1000 });
  h.controller.createTask(completeTaskInput('t1'));
  h.controller.tick();
  const first = h.store.currentLease('t1');
  assert.ok(first);
  h.controller.markRunning('t1', first.owner, first.token);
  h.setNow(1_700_000_000_000 + 5000);
  h.controller.tick();
  assert.equal(h.store.getTask('t1')?.status, 'retryable');
  h.controller.tick();
  const second = h.store.currentLease('t1');
  assert.ok(second);
  assert.ok(second.token > first.token);
  assert.equal(h.store.getTask('t1')?.status, 'leased');
  h.cleanup();
});

test('retryable to failed when retries are exhausted (scenario: Retryable to failed when retries are exhausted)', () => {
  const h = harness({ leaseTtlMs: 1000, maxAttempts: 1 });
  h.controller.createTask(completeTaskInput('t1'));
  h.controller.tick();
  const first = h.store.currentLease('t1');
  assert.ok(first);
  h.controller.markRunning('t1', first.owner, first.token);
  h.setNow(1_700_000_000_000 + 5000);
  h.controller.tick(); // running→retryable
  assert.equal(h.store.getTask('t1')?.status, 'retryable');
  h.controller.tick(); // attempt bound reached → failed
  assert.equal(h.store.getTask('t1')?.status, 'failed');
  assert.equal(h.store.currentLease('t1'), null);
  // Row remains readable.
  assert.ok(h.store.getTask('t1'));
  h.cleanup();
});

test('ready task moves to blocked when a decision is needed, and no lease is created (scenario: Ready to blocked)', () => {
  const h = harness({ candidates: [] });
  h.controller.createTask(completeTaskInput('t1'));
  h.controller.tick(); // promotes to ready, no eligible candidate
  assert.equal(h.store.getTask('t1')?.status, 'ready');
  const row = h.controller.blockReady('t1', 'unmet-decision');
  assert.equal(row.status, 'blocked');
  assert.equal(h.store.currentLease('t1'), null);
  h.controller.tick();
  assert.equal(h.store.getTask('t1')?.status, 'blocked');
  h.cleanup();
});

test('blocked task returns to ready when the blocker clears (scenario: Blocked to ready)', () => {
  const h = harness();
  h.controller.createTask(completeTaskInput('t1'));
  h.controller.tick();
  const lease = h.store.currentLease('t1');
  assert.ok(lease);
  h.controller.markRunning('t1', lease.owner, lease.token);
  h.controller.blockTask('t1', lease.owner, lease.token, 'waiting on decision');
  assert.equal(h.store.getTask('t1')?.status, 'blocked');
  h.controller.transition('t1', 'ready', { actor: 'scheduler', reason: 'blocker-cleared' });
  assert.equal(h.store.getTask('t1')?.status, 'ready');
  h.cleanup();
});

test('checkpointed lease release returns to ready for rescheduling (scenario: Checkpointed to ready)', () => {
  const h = harness();
  h.controller.createTask(completeTaskInput('t1'));
  h.controller.tick();
  const lease = h.store.currentLease('t1');
  assert.ok(lease);
  h.controller.markRunning('t1', lease.owner, lease.token);
  h.controller.checkpoint('t1', lease.owner, lease.token, { state: { x: 1 }, stopWork: true });
  assert.equal(h.store.getTask('t1')?.status, 'checkpointed');
  h.controller.tick();
  assert.equal(h.store.getTask('t1')?.status, 'ready');
  h.cleanup();
});

test('ready work continues with no eligible architect (scenario: Ready work continues with no eligible architect)', () => {
  // Only a worker-eligible candidate exists; no architect/reviewer candidate at all.
  const h = harness();
  h.controller.createTask(completeTaskInput('t1'));
  h.controller.tick();
  assert.equal(h.store.getTask('t1')?.status, 'leased');
  h.cleanup();
});

test('review waits with no eligible reviewer and does not block other work (scenario: Review waits with no eligible reviewer)', () => {
  const h = harness();
  h.controller.createTask(completeTaskInput('t1'));
  h.controller.tick();
  const lease = h.store.currentLease('t1');
  assert.ok(lease);
  h.controller.markRunning('t1', lease.owner, lease.token);
  h.controller.completeTask('t1', lease.owner, lease.token);
  assert.equal(h.store.getTask('t1')?.status, 'awaiting-review');
  // A second task still leases on the next tick.
  h.controller.createTask(completeTaskInput('t2'));
  h.controller.tick();
  assert.equal(h.store.getTask('t1')?.status, 'awaiting-review');
  assert.equal(h.store.getTask('t2')?.status, 'leased');
  h.cleanup();
});

test('candidate without tool calls is not leased to a worker task', () => {
  const noTool = {
    provider: 'acme', model: 'no-tool',
    entry: { cost: { input: 0, output: 0 }, tool_call: false, reasoning: true, limit: { context: 128000 } },
    listed: true,
    overlay: { access: 'api-key', trainsOnPrompts: false },
    account: { id: 'a1', signedIn: true },
  };
  const h = harness({ candidates: [noTool] });
  h.controller.createTask(completeTaskInput('t1'));
  h.controller.tick();
  assert.equal(h.store.getTask('t1')?.status, 'ready');
  const events = h.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'no-eligible-candidate');
  const payload = events[0]?.payload as { reasons?: string[] };
  assert.ok(payload.reasons?.includes('no-tool-calls'));
  h.cleanup();
});

test('attempt advances on lease acquisition and is unchanged on running (scenario: Attempt advances on lease acquisition)', () => {
  const h = harness({ leaseTtlMs: 1000 });
  h.controller.createTask(completeTaskInput('t1'));
  assert.equal(h.store.getTask('t1')?.attempt, 0);
  h.controller.tick(); // first lease
  assert.equal(h.store.getTask('t1')?.attempt, 1);
  const first = h.store.currentLease('t1');
  assert.ok(first);
  h.controller.markRunning('t1', first.owner, first.token);
  assert.equal(h.store.getTask('t1')?.attempt, 1); // unchanged on leased→running
  // Expire, sweep to retryable, re-lease: attempt 2.
  h.setNow(1_700_000_000_000 + 5000);
  h.controller.tick();
  assert.equal(h.store.getTask('t1')?.status, 'retryable');
  assert.equal(h.store.getTask('t1')?.attempt, 1);
  h.controller.tick();
  const second = h.store.currentLease('t1');
  assert.ok(second);
  assert.ok(second.token > first.token);
  assert.equal(h.store.getTask('t1')?.attempt, 2);
  h.cleanup();
});

test('restarted controller sweeps expired leases from the store (scenario: Restarted controller sweeps expired leases from the store)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-m104b-restart-'));
  const file = join(dir, 'store.db');
  let now = 1_700_000_000_000;
  const clock = () => now;
  try {
    // First controller leases t1 (running) and t2 (leased, never started).
    const store1 = openStore(file, { now: clock });
    const c1 = createController(store1, {
      now: clock,
      candidates: [freeWorkerCandidate()],
      projects: [{ id: 'p1', trainingConsent: true }],
      leaseTtlMs: 1000,
    });
    c1.createTask(completeTaskInput('t1'));
    c1.createTask(completeTaskInput('t2'));
    c1.tick();
    const l1 = store1.currentLease('t1');
    const l2 = store1.currentLease('t2');
    assert.ok(l1 && l2);
    c1.markRunning('t1', l1.owner, l1.token);
    store1.close();

    // Restart: a brand-new controller (empty in-memory state) over the reopened store.
    now = 1_700_000_000_000 + 5000; // both leases expired
    const store2 = openStore(file, { now: clock });
    const c2 = createController(store2, {
      now: clock,
      candidates: [freeWorkerCandidate()],
      projects: [{ id: 'p1', trainingConsent: true }],
      leaseTtlMs: 1000,
    });
    c2.tick();
    // Established scheduler behaviour: a `leased` task swept to `ready` is
    // re-leased in the same tick; a `running` task swept to `retryable` waits.
    assert.equal(store2.getTask('t1')?.status, 'retryable'); // running expiry
    const reLeased = store2.currentLease('t2');
    assert.ok(reLeased && reLeased.token > l2.token);
    // Persisted attempts survive the restart.
    assert.equal(store2.getTask('t1')?.attempt, 1);
    assert.equal(store2.getTask('t2')?.attempt, 2);
    // Next tick re-leases the retryable task with a higher token and attempt+1.
    c2.tick();
    const n1 = store2.currentLease('t1');
    assert.ok(n1);
    assert.ok(n1.token > l1.token);
    assert.equal(store2.getTask('t1')?.attempt, 2);
    store2.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
