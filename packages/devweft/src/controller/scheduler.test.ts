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
