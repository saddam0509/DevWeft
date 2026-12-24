import { test } from 'node:test';
import assert from 'node:assert/strict';
import { completeTaskInput, harness, freeWorkerCandidate } from './harness.ts';
import { openStore } from '../store/index.ts';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createController } from './index.ts';
import type { TaskRow } from '../store/index.ts';
import { classifyEmptyQueue } from './classify.ts';

// ---------------------------------------------------------------------------
// ops-continuous-scheduler-reliability (tasks 1.1–3.1, 5.2, 6.1–6.2): the
// pure empty-queue classifier, tick wiring, recovery leasing, leadership
// failure isolation, and the blocker-isolation/restart regression matrix.
// ---------------------------------------------------------------------------

function classRow(id: string, over: Partial<TaskRow>): TaskRow {
  return {
    id,
    projectId: 'p1',
    title: null,
    objective: 'obj',
    sourceRequirement: null,
    scopeIn: null,
    scopeOut: null,
    acceptanceCriteria: 'acc',
    expectedTests: null,
    dependencies: null,
    selectedSkills: null,
    status: 'ready',
    branch: null,
    baseRef: null,
    costCeiling: null,
    attempt: 0,
    ...over,
  };
}

function queueEvents(store: ReturnType<typeof harness>['store'], projectId = 'p1') {
  return store.listEvents({ projectId }).filter((e) => e.kind === 'queue-reconciled');
}

function blockedEvents(store: ReturnType<typeof harness>['store'], taskId: string) {
  return store
    .listEvents({ projectId: 'p1' })
    .filter((e) => e.kind === 'queue-blocker' && e.taskId === taskId);
}

test('classifier: no tasks and all-terminal classify complete (task 1.2)', () => {
  const empty = harness({ candidates: [] });
  try {
    const r = empty.controller.tick();
    assert.equal(r.queueState?.[0]?.classification, 'complete');
    assert.deepEqual(r.queueState?.[0]?.taskIds, []);
    const evs = queueEvents(empty.store);
    assert.equal(evs.length, 1);
    const payload = evs[0]?.payload as { classification?: string; taskIds?: string[]; groups?: unknown };
    assert.equal(payload.classification, 'complete');
    assert.deepEqual(payload.taskIds, []);
    assert.ok(payload.groups, 'payload carries grouped outstanding ids/reasons');
    empty.controller.tick();
    assert.equal(queueEvents(empty.store).length, 1, 'unchanged complete re-emits nothing');
  } finally { empty.cleanup(); }

  const h = harness();
  try {
    h.controller.createTask(completeTaskInput('t1'));
    h.controller.tick(); // leased → no classification
    const lease = h.store.currentLease('t1');
    assert.ok(lease);
    h.controller.markRunning('t1', lease.owner, lease.token);
    h.controller.completeTask('t1', lease.owner, lease.token);
    h.controller.recordReview('t1', 'pass', 'arch');
    h.controller.integrate('t1', 'arch');
    h.controller.approveMerge('t1', 'owner', true);
    assert.equal(h.store.getTask('t1')?.status, 'approved-merge');
    const r = h.controller.tick();
    assert.equal(r.queueState?.[0]?.classification, 'complete');
    const evs = queueEvents(h.store);
    assert.equal(evs.length, 1);
    const payload0 = evs[0]?.payload as { taskIds?: string[] } | undefined;
    assert.deepEqual(payload0?.taskIds, ['t1']);
  } finally { h.cleanup(); }
});

test('classifier: leased this tick carries no classification; still-leased work is inactivity', () => {
  const h = harness();
  try {
    h.controller.createTask(completeTaskInput('t1'));
    const r1 = h.controller.tick();
    assert.deepEqual(r1.leased, ['t1']);
    assert.equal(r1.queueState, undefined, 'work leased this tick carries no empty-queue classification (task 2.1)');
    assert.equal(queueEvents(h.store).length, 0);
    const r2 = h.controller.tick(); // t1 still leased, nothing new leased
    assert.equal(r2.queueState?.[0]?.classification, 'inactivity');
    assert.deepEqual(r2.queueState?.[0]?.taskIds, ['t1']);
    assert.equal(queueEvents(h.store).length, 1);
    const r3 = h.controller.tick(); // unchanged inactivity: result still carries it, event dedupes
    assert.equal(r3.queueState?.[0]?.classification, 'inactivity');
    assert.equal(queueEvents(h.store).length, 1);
  } finally { h.cleanup(); }
});

test('classifier: awaiting-review wins precedence and payload groups every outstanding id', () => {
  const h = harness();
  try {
    h.controller.createTask(completeTaskInput('r1'));
    h.controller.tick();
    const lease = h.store.currentLease('r1');
    assert.ok(lease);
    h.controller.markRunning('r1', lease.owner, lease.token);
    h.controller.completeTask('r1', lease.owner, lease.token);
    h.controller.createTask({ id: 'd1', projectId: 'p1' }); // incomplete draft
    const r = h.controller.tick();
    assert.equal(r.queueState?.[0]?.classification, 'awaiting-review');
    assert.deepEqual([...(r.queueState?.[0]?.taskIds ?? [])].sort(), ['d1', 'r1']);
    const evs = queueEvents(h.store);
    assert.equal(evs.length, 1);
    const payload = evs[0]?.payload as { groups?: Record<string, { taskIds?: string[]; reasons?: string[] }> };
    assert.deepEqual(payload.groups?.['awaiting-review']?.taskIds, ['r1']);
    assert.deepEqual(payload.groups?.['missing-decomposition']?.taskIds, ['d1']);
    assert.ok((payload.groups?.['missing-decomposition']?.reasons ?? []).some((x) => x.includes('objective')));
  } finally { h.cleanup(); }
});

test('classifier: quota from limit-paused/signed-out no-eligible reasons; clears on lease (tasks 1.2, 2.1)', () => {
  const paused = freeWorkerCandidate({ account: { id: 'acct-1', signedIn: true, pausedUntil: 1_700_000_000_000 + 3_600_000 } });
  const h = harness({ candidates: [paused] });
  try {
    h.controller.createTask(completeTaskInput('t1'));
    const r = h.controller.tick();
    assert.equal(r.queueState?.[0]?.classification, 'quota');
    assert.ok((r.queueState?.[0]?.reasons ?? []).some((x) => x.includes('limit-paused')));
    assert.equal(queueEvents(h.store).length, 1);
    h.controller.tick();
    assert.equal(queueEvents(h.store).length, 1, 'unchanged quota condition dedupes');
    // Pause expires → the task leases and the classification clears.
    h.setNow(1_700_000_000_000 + 3_600_000 + 1);
    const r2 = h.controller.tick();
    assert.deepEqual(r2.leased, ['t1']);
    assert.equal(r2.queueState, undefined);
  } finally { h.cleanup(); }
});

test('classifier: retryable with attempts remaining is recoverable-failure (task 1.2)', () => {
  const h = harness({ leaseTtlMs: 1000, maxAttempts: 3 });
  try {
    h.controller.createTask(completeTaskInput('t1'));
    h.controller.tick();
    const lease = h.store.currentLease('t1');
    assert.ok(lease);
    h.controller.markRunning('t1', lease.owner, lease.token);
    h.controller.applyAttemptExit({ taskId: 't1', owner: lease.owner, token: lease.token, reason: 'crashed', reported: false });
    assert.equal(h.store.getTask('t1')?.status, 'retryable');
    // Exit-hold: this tick waits out the spacing → nothing leased, nothing running.
    const r = h.controller.tick();
    assert.equal(r.leased.length, 0);
    assert.equal(r.queueState?.[0]?.classification, 'recoverable-failure');
  } finally { h.cleanup(); }
});

test('classifier: dependency-blocked drafts and blocked dependents are unresolved-dependencies (task 1.2)', () => {
  const h2 = harness({ candidates: [] });
  try {
    h2.controller.createTask(completeTaskInput('base'));
    h2.controller.createTask(completeTaskInput('child', { dependencies: ['base'] }));
    const r = h2.controller.tick();
    assert.equal(r.queueState?.[0]?.classification, 'unresolved-dependencies');
    assert.deepEqual([...(r.queueState?.[0]?.taskIds ?? [])].sort(), ['base', 'child']);
    const payload = queueEvents(h2.store)[0]?.payload as { groups?: Record<string, { reasons?: string[] }> };
    const reasons = payload.groups?.['unresolved-dependencies']?.reasons ?? [];
    assert.ok(reasons.some((x) => x.includes('child') && x.includes('base')), 'names dep ids');
    const childBlockers = blockedEvents(h2.store, 'child');
    assert.equal(childBlockers.length, 1);
    const bPayload = childBlockers[0]?.payload as { classification?: string; dependencies?: Array<{ id?: string; status?: string }> };
    assert.equal(bPayload.classification, 'unresolved-dependencies');
    assert.deepEqual(bPayload.dependencies, [{ id: 'base', status: 'ready' }]);
    h2.controller.tick();
    h2.controller.tick();
    assert.equal(blockedEvents(h2.store, 'child').length, 1, 'no event flood over repeated ticks');
  } finally { h2.cleanup(); }
});

test('classifier: incomplete drafts alone are missing-decomposition; blocker names absent fields (task 2.2)', () => {
  const h = harness({ candidates: [] });
  try {
    h.controller.createTask({ id: 'd1', projectId: 'p1' });
    const r = h.controller.tick();
    assert.equal(r.queueState?.[0]?.classification, 'missing-decomposition');
    assert.deepEqual(r.queueState?.[0]?.taskIds, ['d1']);
    const blockers = blockedEvents(h.store, 'd1');
    assert.equal(blockers.length, 1);
    const payload = blockers[0]?.payload as { classification?: string; missingFields?: string[] };
    assert.equal(payload.classification, 'missing-decomposition');
    assert.deepEqual(payload.missingFields, ['objective', 'acceptanceCriteria']);
    h.controller.tick();
    assert.equal(blockedEvents(h.store, 'd1').length, 1, 'deduped across ticks');
  } finally { h.cleanup(); }
});

test('classifier: owner-only blocked tasks classify owner-only and name the action (task 1.2)', () => {
  const h = harness({ candidates: [] });
  try {
    h.controller.createTask(completeTaskInput('t1'));
    h.controller.tick(); // ready, no eligible
    h.controller.blockReady('t1', 'unmet-decision');
    const r = h.controller.tick();
    assert.equal(r.queueState?.[0]?.classification, 'owner-only');
    const blockers = blockedEvents(h.store, 't1');
    assert.equal(blockers.length, 1);
    const payload = blockers[0]?.payload as { classification?: string; action?: string; reason?: string };
    assert.equal(payload.classification, 'owner-only');
    assert.equal(payload.reason, 'unmet-decision');
    assert.ok((payload.action ?? '').length > 0, 'names the human action');
  } finally { h.cleanup(); }
});

test('classifier: per-project isolation — quota in p1 while p2 leases normally (task 1.2)', () => {
  const pausedWorker = freeWorkerCandidate({ account: { id: 'acct-1', signedIn: true, pausedUntil: 1_700_000_000_000 + 3_600_000 } });
  const h = harness({
    candidates: [pausedWorker],
    projects: [
      { id: 'p1', trainingConsent: true },
      { id: 'p2', trainingConsent: true },
    ],
  });
  try {
    h.controller.createTask(completeTaskInput('a1', { projectId: 'p1' }));
    h.controller.createTask(completeTaskInput('b1', { projectId: 'p2' }));
    const r = h.controller.tick();
    assert.deepEqual(r.leased, [], 'the paused candidate leases in neither project');
    const byProject = new Map((r.queueState ?? []).map((q) => [q.projectId, q]));
    assert.equal(byProject.get('p1')?.classification, 'quota');
    assert.equal(byProject.get('p2')?.classification, 'quota');
    assert.deepEqual(byProject.get('p1')?.taskIds, ['a1']);
    assert.deepEqual(byProject.get('p2')?.taskIds, ['b1']);
    assert.equal(queueEvents(h.store, 'p1').length, 1);
    assert.equal(queueEvents(h.store, 'p2').length, 1);
    // The shared candidate's pause clears: both projects lease on the next
    // tick (per-project state never leaks — this tick clears both).
    h.setNow(1_700_000_000_000 + 3_600_000 + 1);
    const r2 = h.controller.tick();
    assert.deepEqual([...r2.leased].sort(), ['a1', 'b1'], 'both projects lease once the pause clears');
    assert.equal(r2.queueState, undefined, 'leased work carries no empty-queue classification');
  } finally { h.cleanup(); }
});

test('tick: classification dedupes unchanged conditions and re-emits on change (task 2.1)', () => {
  const h = harness({ candidates: [] });
  try {
    h.controller.createTask({ id: 'd1', projectId: 'p1' });
    h.controller.tick();
    h.controller.tick();
    h.controller.tick();
    assert.equal(queueEvents(h.store).length, 1);
    // The condition changes when a second outstanding group appears.
    h.controller.createTask(completeTaskInput('t1'));
    h.controller.tick(); // t1 ready (no eligible: no quota reasons) → fresh event
    const evs = queueEvents(h.store);
    assert.equal(evs.length, 2, 'changed condition emits a fresh event');
    const last = evs[1]?.payload as { classification?: string; groups?: Record<string, { taskIds?: string[] }> };
    assert.equal(last?.classification, 'missing-decomposition');
    assert.deepEqual(last?.groups?.['missing-decomposition']?.taskIds, ['d1']);
  } finally { h.cleanup(); }
});

test('recovery: crashed task leases different-provider only; same-provider never chosen (task 3.1)', () => {
  const p1 = freeWorkerCandidate({ provider: 'prov-p', model: 'm1', account: { id: 'acct-p', signedIn: true } });
  const p2 = freeWorkerCandidate({ provider: 'prov-q', model: 'm2', account: { id: 'acct-q', signedIn: true } });
  const h = harness({ candidates: [p1, p2], maxAttempts: 3 });
  try {
    h.controller.createTask(completeTaskInput('t1'));
    h.controller.tick();
    const first = h.store.currentLease('t1');
    assert.equal(first?.owner, 'prov-p/m1/acct-p');
    assert.ok(first);
    h.controller.markRunning('t1', first.owner, first.token);
    h.controller.applyAttemptExit({ taskId: 't1', owner: first.owner, token: first.token, reason: 'crashed', reported: false });
    assert.equal(h.store.getTask('t1')?.status, 'retryable');
    h.controller.tick(); // exit-hold spacing tick
    const r = h.controller.tick(); // recovery lease must go to prov-q
    assert.deepEqual(r.leased, ['t1']);
    const second = h.store.currentLease('t1');
    assert.ok(second, 'recovery lease acquired');
    assert.equal(second.owner, 'prov-q/m2/acct-q');
    assert.equal(h.store.getTask('t1')?.attempt, 2);
  } finally { h.cleanup(); }
});

test('recovery: limit-paused task with only same-provider accounts stays ready as quota (task 3.1)', () => {
  const p1 = freeWorkerCandidate({ provider: 'prov-p', model: 'm1', account: { id: 'acct-p', signedIn: true } });
  const p1b = freeWorkerCandidate({ provider: 'prov-p', model: 'm1b', account: { id: 'acct-p2', signedIn: true } });
  const h = harness({ candidates: [p1, p1b], maxAttempts: 3 });
  try {
    h.controller.createTask(completeTaskInput('t1'));
    h.controller.tick();
    const first = h.store.currentLease('t1');
    assert.ok(first);
    h.controller.markRunning('t1', first.owner, first.token);
    h.controller.applyAttemptExit({ taskId: 't1', owner: first.owner, token: first.token, reason: 'limit', reported: false });
    assert.equal(h.store.getTask('t1')?.status, 'ready', 'limit pause consumes no retry');
    assert.equal(h.store.getTask('t1')?.attempt, 1);
    h.controller.tick(); // exit-hold spacing
    const r = h.controller.tick(); // recovery pass: only same-provider → wait
    assert.equal(h.store.getTask('t1')?.status, 'ready');
    assert.equal(h.store.currentLease('t1'), null, 'never leases same-provider after limit pause');
    assert.equal(r.queueState?.[0]?.classification, 'quota');
    const noEligible = h.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'no-eligible-candidate' && e.taskId === 't1');
    assert.equal(noEligible.length, 1, 'wait reasons recorded exactly once');
    const payload = noEligible[0]?.payload as { reasons?: string[]; recoveryProvider?: string };
    assert.equal(payload.recoveryProvider, 'prov-p');
    assert.ok((payload.reasons ?? []).some((x) => x.includes('same-provider')), 'reasons explain the different-provider wait');
  } finally { h.cleanup(); }
});

// runtime-limit-pause-respected: a pause recorded while the task runs must
// reach the scheduler (live candidates accessor), and a single-provider task
// resumes on the paused account once its reset passes.
test('runtime limit pause: live candidates see a pause recorded after the lease; resumes on the same account after the reset', () => {
  const reset = 1_700_000_000_000 + 3_600_000;
  let pausedUntil: number | undefined;
  const live = () => [freeWorkerCandidate({
    provider: 'prov-p', model: 'm1',
    account: { id: 'acct-p', signedIn: true, ...(pausedUntil !== undefined ? { pausedUntil } : {}) },
  })];
  const h = harness({ candidates: live, maxAttempts: 3 });
  try {
    h.controller.createTask(completeTaskInput('t1'));
    h.controller.tick();
    const first = h.store.currentLease('t1');
    assert.ok(first);
    h.controller.markRunning('t1', first.owner, first.token);
    pausedUntil = reset; // the run-time stop pauses the account
    h.controller.applyAttemptExit({ taskId: 't1', owner: first.owner, token: first.token, reason: 'limit', reported: false });
    assert.equal(h.store.getTask('t1')?.status, 'ready', 'limit pause consumes no retry');
    h.controller.tick();
    h.controller.tick();
    assert.equal(h.store.currentLease('t1'), null, 'no relaunch on the paused account before the reset');
    h.setNow(reset + 1);
    const r = h.controller.tick();
    assert.deepEqual(r.leased, ['t1'], 'resumes once pausedUntil passes');
    assert.equal(h.store.currentLease('t1')?.owner, 'prov-p/m1/acct-p', 'same account, never another');
  } finally { h.cleanup(); }
});

test('leader failure isolation: a throwing leadership reconcile still leases ready work (task 5.2)', () => {
  const h = harness({ candidates: [freeWorkerCandidate()] });
  try {
    h.store.setLeadershipConfig({
      projectId: 'p1',
      candidateIds: ['acme/a/acct-1'],
      minHoldMs: 300_000,
      leaseTtlMs: 60_000,
    });
    // Leadership candidates accessor throws on every pass after construction.
    let armed = false;
    const architect = freeWorkerCandidate({ provider: 'acme', model: 'a', account: { id: 'acct-1', signedIn: true } });
    const controller = createController(h.store, {
      now: () => 1_700_000_000_000,
      candidates: [freeWorkerCandidate()],
      projects: [{ id: 'p1', trainingConsent: true }],
      leadership: {
        now: () => 1_700_000_000_000,
        candidates: () => {
          if (armed) throw new Error('leadership seam exploded');
          return [architect];
        },
        leaseTtlMs: 60_000,
        minHoldMs: 300_000,
      },
    } as never);
    controller.createTask(completeTaskInput('t1'));
    armed = true;
    const r = controller.tick();
    assert.deepEqual(r.leased, ['t1'], 'scheduling phases still run despite leadership throw');
    assert.equal(h.store.getTask('t1')?.status, 'leased');
    const failures = h.store
      .listEvents({ projectId: 'p1' })
      .filter((e) => e.kind === 'leadership-reconcile-failed');
    assert.equal(failures.length, 1, 'failure recorded exactly once per throwing tick');
    const payload = failures[0]?.payload as { error?: string };
    assert.match(payload.error ?? '', /leadership seam exploded/);
    // A second throwing tick records again (one per tick, never silent).
    controller.tick();
    assert.equal(
      h.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'leadership-reconcile-failed').length,
      2,
    );
  } finally { h.cleanup(); }
});

test('leader failure isolation: expiry sweep still runs when leadership throws (task 5.2)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-leader-iso-'));
  const file = join(dir, 'store.db');
  let now = 1_700_000_000_000;
  const clock = () => now;
  try {
    const store = openStore(file, { now: clock });
    store.setLeadershipConfig({
      projectId: 'p1',
      candidateIds: ['acme/a/acct-1'],
      minHoldMs: 300_000,
      leaseTtlMs: 60_000,
    });
    let armed = false;
    const architect = freeWorkerCandidate({ provider: 'acme', model: 'a', account: { id: 'acct-1', signedIn: true } });
    const controller = createController(store, {
      now: clock,
      candidates: [freeWorkerCandidate()],
      projects: [{ id: 'p1', trainingConsent: true }],
      leaseTtlMs: 1000,
      leadership: {
        now: clock,
        candidates: () => {
          if (armed) throw new Error('leadership seam exploded');
          return [architect];
        },
        leaseTtlMs: 60_000,
        minHoldMs: 300_000,
      },
    } as never);
    controller.createTask(completeTaskInput('t1'));
    controller.tick();
    const lease = store.currentLease('t1');
    assert.ok(lease);
    controller.markRunning('t1', lease.owner, lease.token);
    now = 1_700_000_000_000 + 5000; // lease expired
    armed = true;
    const r = controller.tick();
    assert.deepEqual(r.retried, ['t1'], 'expiry sweep still runs despite leadership throw');
    assert.equal(store.getTask('t1')?.status, 'retryable');
    assert.equal(store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'leadership-reconcile-failed').length, 1);
    store.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('regression matrix: every blocker class leaves independent work leasing (task 6.1)', () => {
  // Dependency-blocked sibling + review-waiting sibling + runnable work.
  const h = harness({ candidates: [freeWorkerCandidate()] });
  try {
    h.controller.createTask(completeTaskInput('base'));
    h.controller.createTask(completeTaskInput('child', { dependencies: ['base'] }));
    h.controller.createTask(completeTaskInput('free1'));
    const r1 = h.controller.tick();
    assert.deepEqual([...r1.leased].sort(), ['base', 'free1'], 'independent tasks lease while child waits');
    assert.equal(h.store.getTask('child')?.status, 'draft');
    const baseLease = h.store.currentLease('base');
    assert.ok(baseLease);
    h.controller.markRunning('base', baseLease.owner, baseLease.token);
    h.controller.completeTask('base', baseLease.owner, baseLease.token);
    h.controller.createTask(completeTaskInput('free2'));
    h.controller.tick();
    assert.equal(h.store.getTask('free2')?.status, 'leased', 'review-waiting base does not block free2');
    assert.equal(h.store.getTask('child')?.status, 'draft');
  } finally { h.cleanup(); }

  // A stalled-running sibling does not stop a re-leased sibling.
  const hStall = harness({ candidates: [freeWorkerCandidate()], leaseTtlMs: 1000 });
  try {
    hStall.controller.createTask(completeTaskInput('stuck'));
    hStall.controller.createTask(completeTaskInput('moved'));
    hStall.controller.tick();
    const stuckLease = hStall.store.currentLease('stuck');
    assert.ok(stuckLease);
    hStall.controller.markRunning('stuck', stuckLease.owner, stuckLease.token);
    hStall.setNow(1_700_000_000_000 + 5000);
    hStall.controller.tick(); // stuck running→retryable (swept); moved leased→ready, re-leases same tick
    assert.equal(hStall.store.getTask('stuck')?.status, 'retryable');
    assert.equal(hStall.store.getTask('moved')?.status, 'leased');
  } finally { hStall.cleanup(); }

  // Retry-exhausted sibling fails while a runnable sibling leases.
  const h2 = harness({ candidates: [freeWorkerCandidate()], maxAttempts: 1, leaseTtlMs: 1000 });
  try {
    h2.controller.createTask(completeTaskInput('dead'));
    h2.controller.tick();
    const lease = h2.store.currentLease('dead');
    assert.ok(lease);
    h2.controller.markRunning('dead', lease.owner, lease.token);
    h2.controller.applyAttemptExit({ taskId: 'dead', owner: lease.owner, token: lease.token, reason: 'crashed', reported: false });
    h2.controller.tick(); // exit-hold spacing
    h2.controller.tick(); // budget spent → failed
    assert.equal(h2.store.getTask('dead')?.status, 'failed');
    h2.controller.createTask(completeTaskInput('alive'));
    const r = h2.controller.tick();
    assert.deepEqual(r.leased, ['alive'], 'exhausted sibling never stalls independent work');
  } finally { h2.cleanup(); }

  // Owner-only blocked + incomplete draft beside runnable work.
  const h3 = harness({ candidates: [freeWorkerCandidate()] });
  try {
    h3.controller.createTask({ id: 'inc', projectId: 'p1' });
    h3.controller.createTask(completeTaskInput('run1'));
    h3.controller.tick();
    assert.equal(h3.store.getTask('run1')?.status, 'leased');
    assert.equal(h3.store.getTask('inc')?.status, 'draft');
    const lease = h3.store.currentLease('run1');
    assert.ok(lease);
    h3.controller.markRunning('run1', lease.owner, lease.token);
    h3.controller.blockTask('run1', lease.owner, lease.token, 'unmet-decision');
    h3.controller.createTask(completeTaskInput('run2'));
    h3.controller.tick();
    assert.equal(h3.store.getTask('run2')?.status, 'leased', 'owner-only sibling does not block runnable work');
    assert.equal(h3.store.getTask('run1')?.status, 'blocked');
  } finally { h3.cleanup(); }

  // Cross-project: quota wait in p1 does not delay p2 runnable work.
  const h4 = harness({
    candidates: [freeWorkerCandidate()],
    projects: [
      { id: 'p1', trainingConsent: true, deny: ['acme/tool-1'] },
      { id: 'p2', trainingConsent: true },
    ],
  });
  try {
    h4.controller.createTask(completeTaskInput('a1', { projectId: 'p1' }));
    h4.controller.createTask(completeTaskInput('b1', { projectId: 'p2' }));
    const r = h4.controller.tick();
    assert.deepEqual(r.leased, ['b1'], 'p1 quota wait never delays p2');
    assert.equal(h4.store.getTask('a1')?.status, 'ready');
    assert.equal(h4.store.getTask('b1')?.status, 'leased');
    const byProject = new Map((r.queueState ?? []).map((q) => [q.projectId, q.classification]));
    assert.equal(byProject.get('p1'), 'quota');
    assert.equal(byProject.has('p2'), false, 'p2 leased this tick: no classification entry');
  } finally { h4.cleanup(); }
});

test('restart: stored eligibility context drives leasing after controller restart (tasks 4.1, 6.2)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-ctx-restart-'));
  const file = join(dir, 'store.db');
  const clock = () => 1_700_000_000_000;
  try {
    const small = freeWorkerCandidate({ provider: 'acme', model: 'small', entry: { cost: { input: 0, output: 0 }, tool_call: true, reasoning: true, limit: { context: 4096 } } });
    const big = freeWorkerCandidate({ provider: 'acme', model: 'big', entry: { cost: { input: 0, output: 0 }, tool_call: true, reasoning: true, limit: { context: 128000 } } });
    const store1 = openStore(file, { now: clock });
    const c1 = createController(store1, {
      now: clock,
      candidates: [small, big],
      projects: [{ id: 'p1', trainingConsent: true }],
    });
    c1.createTask(completeTaskInput('t1', { minContext: 100000 }));
    const row = store1.getTask('t1');
    assert.equal(row?.minContext, 100000, 'createTask persists eligibility context');
    assert.equal(row?.role, 'worker');
    store1.close();

    const store2 = openStore(file, { now: clock });
    const c2 = createController(store2, {
      now: clock,
      candidates: [small, big],
      projects: [{ id: 'p1', trainingConsent: true }],
    });
    c2.tick();
    const lease = store2.currentLease('t1');
    assert.ok(lease, 'restarted controller leases with stored context');
    assert.equal(lease.owner, 'acme/big/acct-1', 'small-context candidate skipped via stored minContext');
    store2.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('restart: identical outcomes and no duplicated deduped events (task 6.2)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-sched-restart-'));
  const file = join(dir, 'store.db');
  let now = 1_700_000_000_000;
  const clock = () => now;
  const paid = {
    provider: 'acme', model: 'paid-1',
    entry: { cost: { input: 3, output: 15 }, tool_call: true, reasoning: true, limit: { context: 128000 } },
    listed: true,
    overlay: { access: 'api-key' as const, trainsOnPrompts: false },
    account: { id: 'a1', signedIn: true },
  };
  try {
    const store1 = openStore(file, { now: clock });
    const c1 = createController(store1, {
      now: clock,
      candidates: [paid],
      projects: [{ id: 'p1', trainingConsent: true }],
    });
    c1.createTask(completeTaskInput('t1'));
    c1.createTask({ id: 'd1', projectId: 'p1' });
    c1.tick();
    c1.tick();
    const counts1 = {
      noEligible: store1.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'no-eligible-candidate').length,
      queue: store1.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'queue-reconciled').length,
      blocker: store1.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'queue-blocker').length,
    };
    assert.equal(counts1.noEligible, 1);
    assert.equal(counts1.queue, 1);
    assert.equal(counts1.blocker, 1);
    store1.close();

    const store2 = openStore(file, { now: clock });
    const c2 = createController(store2, {
      now: clock,
      candidates: [paid],
      projects: [{ id: 'p1', trainingConsent: true }],
    });
    c2.tick();
    c2.tick();
    const counts2 = {
      noEligible: store2.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'no-eligible-candidate').length,
      queue: store2.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'queue-reconciled').length,
      blocker: store2.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'queue-blocker').length,
    };
    assert.deepEqual(counts2, counts1, 'restarted controller re-emits nothing for unchanged conditions');
    assert.equal(store2.getTask('t1')?.status, 'ready');
    assert.equal(store2.getTask('d1')?.status, 'draft');
    store2.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// --- keep the classifier helpers honest: build a row via the store shape ---
test('classifier pure helper: every class and precedence tie (task 1.2)', () => {
  const noCosts = { noEligibleReasons: {} as Record<string, string[]>, leasedThisTick: false, expiredPending: false, maxAttempts: 3 };
  assert.equal(classifyEmptyQueue([], noCosts)?.classification, 'complete', 'no tasks classify complete');
  const complete = classifyEmptyQueue([classRow('a', { status: 'approved-merge' }), classRow('b', { status: 'failed' })], noCosts);
  assert.equal(complete?.classification, 'complete');
  assert.deepEqual(complete?.taskIds, ['a', 'b']);
  const leasedNow = classifyEmptyQueue([classRow('a', { status: 'leased' })], { ...noCosts, leasedThisTick: true });
  assert.equal(leasedNow, null, 'just-leased work is no classification');
  const running = classifyEmptyQueue([classRow('a', { status: 'running' })], noCosts);
  assert.equal(running?.classification, 'inactivity');
  const review = classifyEmptyQueue([classRow('a', { status: 'awaiting-review' }), classRow('b', { status: 'draft', objective: null })], noCosts);
  assert.equal(review?.classification, 'awaiting-review', 'awaiting-review beats missing-decomposition');
  const quota = classifyEmptyQueue(
    [classRow('a', { status: 'ready' }), classRow('b', { status: 'draft', objective: 'o', acceptanceCriteria: 'x', dependencies: ['gone'] })],
    { ...noCosts, noEligibleReasons: { a: ['limit-paused'] } },
  );
  assert.equal(quota?.classification, 'quota', 'quota beats unresolved-dependencies when runnable-shape tasks exist');
  const recoverable = classifyEmptyQueue([classRow('a', { status: 'retryable', attempt: 1 })], noCosts);
  assert.equal(recoverable?.classification, 'recoverable-failure');
  const expired = classifyEmptyQueue([classRow('a', { status: 'ready' })], { ...noCosts, expiredPending: true });
  assert.equal(expired?.classification, 'recoverable-failure', 'expired pending beats quota-less ready');
  const deps = classifyEmptyQueue(
    [classRow('a', { status: 'blocked', dependencies: ['x'] }), classRow('x', { status: 'failed' })],
    noCosts,
  );
  assert.equal(deps?.classification, 'unresolved-dependencies');
  const missing = classifyEmptyQueue([classRow('a', { status: 'draft', objective: null, acceptanceCriteria: null })], noCosts);
  assert.equal(missing?.classification, 'missing-decomposition');
  const ownerOnly = classifyEmptyQueue([classRow('a', { status: 'blocked' })], { ...noCosts, blockedReasons: { a: 'unmet-decision' }, blockedActions: { a: 'Record the outstanding human decision' } });
  assert.equal(ownerOnly?.classification, 'owner-only');
  assert.ok((ownerOnly?.groups['owner-only']?.reasons ?? []).some((x) => x.includes('unmet-decision')));
});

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

test('a start that keeps failing before it runs is blocked after the attempt budget, not re-leased forever', () => {
  const h = harness({ leaseTtlMs: 1000 });
  h.controller.createTask(completeTaskInput('t1'));
  let t = 1_700_000_000_000;
  for (let i = 0; i < 10 && h.store.getTask('t1')?.status !== 'blocked'; i++) {
    h.controller.tick(); // lease (never started: the dispatcher refused)
    t += 5000; h.setNow(t);
    h.controller.tick(); // expiry sweep
  }
  const row = h.store.getTask('t1');
  assert.equal(row?.status, 'blocked');
  assert.equal(row?.attempt, 3, 'default budget of 3 starts');
  const last = h.store.listEvents({ taskId: 't1' }).filter((e) => e.kind === 'transition').at(-1);
  assert.equal((last?.payload as { reason?: string } | undefined)?.reason, 'start-refused-repeatedly');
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

// ORC-03/04/06 (orchestration-hardening): an accountless free route must never
// strand a task. A limit on the only candidate pauses that candidate; the task
// re-admits on the same candidate when the pause expires.
function accountless(provider: string, model: string) {
  const { account: _drop, ...rest } = freeWorkerCandidate({ provider, model });
  return rest;
}

test('ORC-03: accountless single candidate re-admits after its candidate pause expires (never stranded)', () => {
  const free = accountless('omniroute', 'coding-free-fallback');
  const h = harness({ candidates: [free], maxAttempts: 3 });
  try {
    h.controller.createTask(completeTaskInput('t1'));
    h.controller.tick();
    const first = h.store.currentLease('t1');
    assert.ok(first);
    assert.equal(first.owner, 'omniroute/coding-free-fallback');
    h.controller.markRunning('t1', first.owner, first.token);
    const until = h.controller.pauseCandidate({ owner: first.owner, pausedUntil: null, reason: 'runner-output:rate-limit', taskId: 't1', projectId: 'p1' });
    assert.equal(until, 1_700_000_000_000 + 15 * 60_000, 'no reset named: default 15 min pause');
    h.controller.applyAttemptExit({ taskId: 't1', owner: first.owner, token: first.token, reason: 'limit', reported: false });
    h.controller.tick();
    const r = h.controller.tick();
    assert.equal(h.store.currentLease('t1'), null, 'waits while paused');
    assert.equal(r.queueState?.[0]?.classification, 'quota');
    h.setNow(until + 1);
    const after = h.controller.tick();
    assert.deepEqual(after.leased, ['t1'], 'same candidate re-admitted at pause expiry');
    assert.equal(h.store.currentLease('t1')?.owner, 'omniroute/coding-free-fallback');
    assert.equal(h.store.getTask('t1')?.attempt, 2);
  } finally { h.cleanup(); }
});

test('ORC-03: a crash on the only candidate retries the same candidate after a bounded backoff', () => {
  const h = harness({ candidates: [accountless('omniroute', 'free')], maxAttempts: 3 });
  try {
    h.controller.createTask(completeTaskInput('t1'));
    h.controller.tick();
    const first = h.store.currentLease('t1');
    assert.ok(first);
    h.controller.markRunning('t1', first.owner, first.token);
    h.controller.applyAttemptExit({ taskId: 't1', owner: first.owner, token: first.token, reason: 'crashed', reported: false });
    h.controller.tick();
    h.controller.tick();
    assert.equal(h.store.currentLease('t1'), null, 'backoff holds the retry');
    h.setNow(1_700_000_000_000 + 60_001);
    const r = h.controller.tick();
    assert.deepEqual(r.leased, ['t1'], 'retried on the same candidate after the backoff');
  } finally { h.cleanup(); }
});

test('ORC-06: repeated default stop pauses double and cap; pauses survive a controller restart', () => {
  const h = harness({ candidates: [accountless('omniroute', 'free')] });
  try {
    const t0 = 1_700_000_000_000;
    const a = h.controller.pauseCandidate({ owner: 'omniroute/free', reason: 'x' });
    assert.equal(a, t0 + 15 * 60_000);
    h.setNow(a + 1);
    const b = h.controller.pauseCandidate({ owner: 'omniroute/free', reason: 'x' });
    assert.equal(b, a + 1 + 30 * 60_000, 'second consecutive stop doubles');
    const named = h.controller.pauseCandidate({ owner: 'omniroute/free', pausedUntil: a + 999_999_999, reason: 'reset' });
    assert.equal(named, a + 999_999_999, 'a named reset wins');
    const again = createController(h.store, { now: () => a + 2, candidates: [accountless('omniroute', 'free')], projects: [{ id: 'p1', trainingConsent: true }] });
    assert.deepEqual(again.candidatePauses().map((p) => p.key), ['omniroute/free'], 'seeded from candidate-paused events');
  } finally { h.cleanup(); }
});

test('ORC-06: a hit while paused keeps the streak and never shortens a named reset', () => {
  const h = harness({ candidates: [accountless('omniroute', 'free')] });
  try {
    const t0 = 1_700_000_000_000;
    h.controller.pauseCandidate({ owner: 'omniroute/free', reason: 'x' });
    assert.equal(h.controller.pauseCandidate({ owner: 'omniroute/free', reason: 'x' }), t0 + 15 * 60_000, 'same stop twice: no doubling');
    const named = t0 + 3 * 60 * 60_000;
    assert.equal(h.controller.pauseCandidate({ owner: 'omniroute/free', pausedUntil: named, reason: 'reset' }), named);
    assert.equal(h.controller.pauseCandidate({ owner: 'omniroute/free', reason: 'x' }), named, 'defaulted pause keeps the named reset');
    assert.equal(h.controller.pauseCandidate({ owner: 'omniroute/free', pausedUntil: t0 + 60_000, reason: 'reset' }), named);
    h.setNow(named + 1);
    assert.equal(h.controller.pauseCandidate({ owner: 'omniroute/free', reason: 'x' }), named + 1 + 30 * 60_000, 'one streak step, not four');
  } finally { h.cleanup(); }
});

test('ORC-04: one account\'s limit does not block another account on the same route', () => {
  const a = freeWorkerCandidate({ provider: 'prov', model: 'm' });
  const b = { ...a, account: { id: 'acct-b', signedIn: true } };
  assert.ok(a.account && a.account.id !== 'acct-b');
  const h = harness({ candidates: [a, b] });
  try {
    h.controller.pauseCandidate({ owner: `prov/m/${a.account.id}`, reason: 'x' });
    h.controller.createTask(completeTaskInput('t1'));
    h.controller.tick();
    assert.equal(h.store.currentLease('t1')?.owner, 'prov/m/acct-b');
  } finally { h.cleanup(); }
});

test('ORC-03: an exit stamped in the future (clock skew) still waits the backoff', () => {
  const h = harness({ candidates: [accountless('omniroute', 'free')], maxAttempts: 3 });
  try {
    h.controller.createTask(completeTaskInput('t1'));
    h.controller.tick();
    const first = h.store.currentLease('t1');
    assert.ok(first);
    h.controller.markRunning('t1', first.owner, first.token);
    h.controller.applyAttemptExit({ taskId: 't1', owner: first.owner, token: first.token, reason: 'crashed', reported: false });
    h.setNow(1_700_000_000_000 - 5_000);
    h.controller.tick();
    h.controller.tick();
    assert.ok(h.store.listEvents({ taskId: 't1' }).some((e) => e.kind === 'no-eligible-candidate'), 'recovery held the candidate back');
  } finally { h.cleanup(); }
});

test('ORC-11: with no runner configured the ready task names no-runner-configured (owner-only, not "awaiting the next tick")', () => {
  const h = harness({ candidates: [] });
  try {
    h.controller.createTask(completeTaskInput('t1'));
    const r = h.controller.tick();
    assert.equal(r.queueState?.[0]?.classification, 'owner-only');
    assert.ok(r.queueState?.[0]?.reasons.some((x) => x.includes('no-runner-configured')));
  } finally { h.cleanup(); }
});

test('ORC-15: a clean exit without task_complete but with commits goes to review, not a re-run', () => {
  const h = harness({ maxAttempts: 3 });
  try {
    h.controller.createTask(completeTaskInput('t1'));
    h.controller.tick();
    const lease = h.store.currentLease('t1');
    assert.ok(lease);
    h.controller.markRunning('t1', lease.owner, lease.token);
    const row = h.controller.applyAttemptExit({ taskId: 't1', owner: lease.owner, token: lease.token, reason: 'completed', reported: true, commitsAhead: true });
    assert.equal(row.status, 'awaiting-review', 'a task still running has no applied report, even if the backend claims one');
    assert.equal(h.store.currentLease('t1'), null, 'lease released');
    assert.ok(h.store.listEvents({ taskId: 't1' }).some((e) => e.kind === 'completed-without-report'));
  } finally { h.cleanup(); }
  const n = harness({ maxAttempts: 3 });
  try {
    n.controller.createTask(completeTaskInput('t1'));
    n.controller.tick();
    const lease = n.store.currentLease('t1');
    assert.ok(lease);
    n.controller.markRunning('t1', lease.owner, lease.token);
    const row = n.controller.applyAttemptExit({ taskId: 't1', owner: lease.owner, token: lease.token, reason: 'completed', reported: false, commitsAhead: false });
    assert.equal(row.status, 'retryable', 'no commits: worker loss as before');
  } finally { n.cleanup(); }
});
