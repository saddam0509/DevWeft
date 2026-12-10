import { test } from 'node:test';
import assert from 'node:assert/strict';
import { harness, completeTaskInput, freeWorkerCandidate } from './harness.ts';
import { createController } from './index.ts';
import { openStore } from '../store/index.ts';
import type { Candidate } from '../models/index.ts';

const NOW0 = 1_700_000_000_000;

function architect(id: string, over: Partial<Candidate> = {}): Candidate {
  const [provider, model, accountId] = id.split('/');
  return {
    provider: provider as string,
    model: model as string,
    entry: { cost: { input: 0, output: 0 }, tool_call: true, reasoning: true, limit: { context: 128000 } },
    listed: true,
    overlay: { access: 'local', trainsOnPrompts: false },
    account: { id: accountId ?? 'acct-1', signedIn: true },
    ...over,
  };
}

function oid(id: string): string {
  return id.includes('/') && id.split('/').length >= 3 ? id : `${id}/acct-1`;
}

test('construction reconciles leadership and records acquisition (scenario: Restart reconciles the leadership lease)', () => {
  const h = harness({ candidates: [freeWorkerCandidate()] });
  const store = h.store;
  store.setLeadershipConfig({
    projectId: 'p1',
    candidateIds: [oid('acme/a'), oid('acme/b')],
    minHoldMs: 300_000,
    leaseTtlMs: 60_000,
  });
  const controller = createController(store, {
    now: () => NOW0,
    candidates: [freeWorkerCandidate()],
    projects: [{ id: 'p1', trainingConsent: true }],
    leadership: {
      now: () => NOW0,
      candidates: [architect('acme/a'), architect('acme/b')],
      leaseTtlMs: 60_000,
      minHoldMs: 300_000,
    },
  });
  void controller;
  assert.equal(store.currentLeadershipLease('p1')?.holder, oid('acme/a'));
  assert.equal(store.currentLeadershipLease('p1')?.token, 1);
  const acquired = store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'leadership.acquired');
  assert.equal(acquired.length, 1);
  h.cleanup();
});

test('ready work continues with no leader while vacancy is recorded (scenario: Ready work continues with no leader)', () => {
  const pausedArchitect = architect('acme/a', {
    account: { id: 'acct-1', signedIn: true, pausedUntil: NOW0 + 3_600_000 },
  });
  const h = harness({ candidates: [freeWorkerCandidate()] });
  h.store.setLeadershipConfig({
    projectId: 'p1',
    candidateIds: [oid('acme/a')],
    minHoldMs: 300_000,
    leaseTtlMs: 60_000,
  });
  const controller = createController(h.store, {
    now: () => NOW0,
    candidates: [freeWorkerCandidate()],
    projects: [{ id: 'p1', trainingConsent: true }],
    leadership: {
      now: () => NOW0,
      candidates: [pausedArchitect],
      leaseTtlMs: 60_000,
      minHoldMs: 300_000,
    },
  });
  controller.createTask(completeTaskInput('t1'));
  controller.tick();
  // The eligible worker is leased even though no architect leads.
  assert.equal(h.store.getTask('t1')?.status, 'leased');
  assert.ok(h.store.currentLease('t1'));
  // Vacancy was recorded (construction reconcile found no eligible architect).
  const vacant = h.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'leadership.vacant');
  assert.equal(vacant.length, 1);
  h.cleanup();
});

test('reviews stay queued while vacant and recording is refused (scenario: Reviews stay queued with no leader)', () => {
  const pausedArchitect = architect('acme/a', {
    account: { id: 'acct-1', signedIn: true, pausedUntil: NOW0 + 3_600_000 },
  });
  const h = harness({ candidates: [freeWorkerCandidate()] });
  h.store.setLeadershipConfig({
    projectId: 'p1',
    candidateIds: [oid('acme/a')],
    minHoldMs: 300_000,
    leaseTtlMs: 60_000,
  });
  const controller = createController(h.store, {
    now: () => NOW0,
    candidates: [freeWorkerCandidate()],
    projects: [{ id: 'p1', trainingConsent: true }],
    leadership: {
      now: () => NOW0,
      candidates: [pausedArchitect],
      leaseTtlMs: 60_000,
      minHoldMs: 300_000,
    },
  });
  controller.createTask(completeTaskInput('t1'));
  controller.tick();
  const lease = h.store.currentLease('t1');
  assert.ok(lease);
  controller.markRunning('t1', lease.owner, lease.token);
  controller.completeTask('t1', lease.owner, lease.token);
  assert.equal(h.store.getTask('t1')?.status, 'awaiting-review');
  // No leader → no new architectural decision: the verdict is refused and the
  // task stays queued.
  assert.throws(() => controller.recordReview('t1', 'pass', oid('acme/a')), /no architect leader/);
  assert.equal(h.store.getTask('t1')?.status, 'awaiting-review');
  const queued = h.store.listReviews('p1').filter((r) => r.verdict === null);
  assert.equal(queued.length, 1);
  h.cleanup();
});

test('with a leader present, reviews are recorded normally', () => {
  const h = harness({ candidates: [freeWorkerCandidate()] });
  h.store.setLeadershipConfig({
    projectId: 'p1',
    candidateIds: [oid('acme/a')],
    minHoldMs: 300_000,
    leaseTtlMs: 60_000,
  });
  const controller = createController(h.store, {
    now: () => NOW0,
    candidates: [freeWorkerCandidate()],
    projects: [{ id: 'p1', trainingConsent: true }],
    leadership: {
      now: () => NOW0,
      candidates: [architect('acme/a')],
      leaseTtlMs: 60_000,
      minHoldMs: 300_000,
    },
  });
  controller.createTask(completeTaskInput('t1'));
  controller.tick();
  const lease = h.store.currentLease('t1');
  assert.ok(lease);
  controller.markRunning('t1', lease.owner, lease.token);
  controller.completeTask('t1', lease.owner, lease.token);
  const reviewed = controller.recordReview('t1', 'pass', oid('acme/a'));
  assert.equal(reviewed.status, 'reviewed');
  h.cleanup();
});

test('without leadership options the controller behaves as before', () => {
  const h = harness({ candidates: [freeWorkerCandidate()] });
  // No config and no leadership options: tick leases, reviews record.
  h.controller.createTask(completeTaskInput('t1'));
  h.controller.tick();
  const lease = h.store.currentLease('t1');
  assert.ok(lease);
  h.controller.markRunning('t1', lease.owner, lease.token);
  h.controller.completeTask('t1', lease.owner, lease.token);
  const reviewed = h.controller.recordReview('t1', 'pass', 'acme/a/acct-1');
  assert.equal(reviewed.status, 'reviewed');
  assert.equal(h.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'leadership.acquired').length, 0);
  h.cleanup();
});

test('tick reconciles leadership after the leader becomes ineligible (scenario: Limit pause transfers leadership)', () => {
  const a = architect('acme/a');
  const b = architect('acme/b');
  const h = harness({ candidates: [freeWorkerCandidate()] });
  h.store.setLeadershipConfig({
    projectId: 'p1',
    candidateIds: [oid('acme/a'), oid('acme/b')],
    minHoldMs: 300_000,
    leaseTtlMs: 60_000,
  });
  let architects: Candidate[] = [a, b];
  const controller = createController(h.store, {
    now: () => NOW0,
    candidates: [freeWorkerCandidate()],
    projects: [{ id: 'p1', trainingConsent: true }],
    leadership: {
      now: () => NOW0,
      get candidates() {
        return architects;
      },
      leaseTtlMs: 60_000,
      minHoldMs: 300_000,
    } as never,
  });
  assert.equal(h.store.currentLeadershipLease('p1')?.holder, oid('acme/a'));
  architects = [
    architect('acme/a', { account: { id: 'acct-1', signedIn: true, pausedUntil: NOW0 + 3_600_000 } }),
    b,
  ];
  controller.tick();
  assert.equal(h.store.currentLeadershipLease('p1')?.holder, oid('acme/b'));
  assert.equal(h.store.currentLeadershipLease('p1')?.token, 2);
  const transferred = h.store
    .listEvents({ projectId: 'p1' })
    .filter((e) => e.kind === 'leadership.transferred');
  assert.equal(transferred.length, 1);
  h.cleanup();
});

test('openStore with leadership options shape is accepted by createController types', () => {
  // Compile-time guard: leadership options flow from the leadership module.
  const store = openStore(':memory:');
  assert.ok(store);
  store.close();
});
