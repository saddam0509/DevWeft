import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import type { Candidate } from '../models/index.ts';
import {
  assertLeadershipFenced,
  reconcileLeadership,
  releaseLeadership,
  renewLeadership,
  storedQueueSnapshot,
} from './index.ts';
import type { LeadershipDeps } from './index.ts';

const NOW0 = 1_700_000_000_000;

function freeEntry(entryOver: Record<string, unknown> = {}) {
  return {
    cost: { input: 0, output: 0 },
    tool_call: true,
    reasoning: true,
    limit: { context: 128000 },
    ...entryOver,
  };
}

function candidate(id: string, over: Partial<Candidate> = {}): Candidate {
  const [provider, model, accountId] = id.split('/');
  return {
    provider: provider as string,
    model: model as string,
    entry: freeEntry(),
    listed: true,
    overlay: { access: 'local', trainsOnPrompts: false },
    account: { id: accountId ?? 'acct-1', signedIn: true },
    ...over,
  };
}

function paused(id: string, until = NOW0 + 3_600_000): Candidate {
  return candidate(id, { account: { id: id.split('/')[2] ?? 'acct-1', signedIn: true, pausedUntil: until } });
}

/** A signed-out candidate: eligible() reports `signed-out`. */
function signedOut(id: string): Candidate {
  return candidate(id, { account: { id: id.split('/')[2] ?? 'acct-1', signedIn: false } });
}

/** The owner id a candidate carries everywhere (config ids, lease holder, events). */
function oid(id: string): string {
  return id.includes('/') && id.split('/').length >= 3 ? id : `${id}/acct-1`;
}

function setup(options: {
  now?: number;
  candidates?: Candidate[];
  named?: string[] | null;
  minHoldMs?: number;
  leaseTtlMs?: number;
} = {}) {
  let now = options.now ?? NOW0;
  const store: Store = openStore(':memory:', { now: () => now });
  const candidates = options.candidates ?? [candidate('acme/a'), candidate('acme/b')];
  const deps: LeadershipDeps = {
    now: () => now,
    candidates,
    leaseTtlMs: options.leaseTtlMs ?? 60_000,
    minHoldMs: options.minHoldMs ?? 300_000,
  };
  if (options.named !== undefined || options.minHoldMs !== undefined || options.leaseTtlMs !== undefined) {
    store.setLeadershipConfig({
      projectId: 'p1',
      candidateIds: options.named ?? null,
      minHoldMs: options.minHoldMs,
      leaseTtlMs: options.leaseTtlMs,
    });
  }
  return {
    store,
    deps,
    setNow: (v: number) => {
      now = v;
    },
    setCandidates: (next: Candidate[]) => {
      deps.candidates = next;
    },
  };
}

function eventsOf(store: Store, kind: string) {
  return store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === kind);
}

test('first acquisition records leadership.acquired (scenario: Acquisition is recorded)', () => {
  const { store, deps } = setup({ named: [oid('acme/a'), oid('acme/b')] });
  const outcome = reconcileLeadership(store, 'p1', deps);
  assert.equal(outcome.action, 'acquired');
  assert.equal(outcome.holder, oid('acme/a'));
  assert.equal(outcome.token, 1);
  const acquired = eventsOf(store, 'leadership.acquired');
  assert.equal(acquired.length, 1);
  const payload = acquired[0]?.payload as { holder?: string; token?: number };
  assert.equal(payload.holder, oid('acme/a'));
  assert.equal(payload.token, 1);
  store.close();
});

test('competing acquisitions leave exactly one holder (scenario: Competing acquisitions leave one holder)', () => {
  const { store, deps } = setup({ named: [oid('acme/a'), oid('acme/b')] });
  reconcileLeadership(store, 'p1', deps);
  const second = reconcileLeadership(store, 'p1', deps);
  assert.equal(second.action, 'kept');
  assert.equal(second.holder, oid('acme/a'));
  assert.equal(eventsOf(store, 'leadership.acquired').length, 1);
  assert.equal(store.currentLeadershipLease('p1')?.token, 1);
  store.close();
});

test('limit pause transfers leadership with a new token (scenario: Limit pause transfers leadership)', () => {
  const s = setup({ named: [oid('acme/a'), oid('acme/b')], candidates: [candidate('acme/a'), candidate('acme/b')] });
  reconcileLeadership(s.store, 'p1', s.deps);
  s.setCandidates([paused('acme/a'), candidate('acme/b')]);
  const outcome = reconcileLeadership(s.store, 'p1', s.deps);
  assert.equal(outcome.action, 'transferred');
  assert.equal(outcome.holder, oid('acme/b'));
  assert.equal(outcome.token, 2);
  const transferred = eventsOf(s.store, 'leadership.transferred');
  assert.equal(transferred.length, 1);
  const payload = transferred[0]?.payload as {
    fromHolder?: string; toHolder?: string; fromToken?: number; toToken?: number; reason?: string[];
  };
  assert.equal(payload.fromHolder, oid('acme/a'));
  assert.equal(payload.toHolder, oid('acme/b'));
  assert.equal(payload.fromToken, 1);
  assert.equal(payload.toToken, 2);
  assert.ok(payload.reason?.includes('limit-paused'));
  s.store.close();
});

test('ineligible successors are skipped (scenario: Ineligible successors are skipped)', () => {
  const s = setup({
    named: [oid('acme/a'), oid('acme/b'), oid('acme/c')],
    candidates: [candidate('acme/a'), signedOut('acme/b'), candidate('acme/c')],
  });
  reconcileLeadership(s.store, 'p1', s.deps);
  s.setCandidates([paused('acme/a'), signedOut('acme/b'), candidate('acme/c')]);
  const outcome = reconcileLeadership(s.store, 'p1', s.deps);
  assert.equal(outcome.action, 'transferred');
  assert.equal(outcome.holder, oid('acme/c'));
  s.store.close();
});

test('automatic succession follows the injected successor order (scenario: Automatic succession follows rank order)', () => {
  const s = setup({
    candidates: [candidate('acme/a'), candidate('acme/b'), candidate('acme/c')],
  });
  // Automatic (no named config): the seam orders eligible candidates; mimic rank #1.
  const deps = s.deps;
  deps.successorOrder = (eligible: Candidate[]) => [...eligible].reverse();
  const first = reconcileLeadership(s.store, 'p1', deps);
  assert.equal(first.holder, oid('acme/c'));
  s.setCandidates([paused('acme/c'), candidate('acme/b'), candidate('acme/a')]);
  const second = reconcileLeadership(s.store, 'p1', deps);
  assert.equal(second.action, 'transferred');
  assert.equal(second.holder, oid('acme/a'));
  assert.ok(![oid('acme/b'), oid('acme/c')].includes(second.holder ?? ''));
  s.store.close();
});

test('vacancy is recorded once with candidate reasons (scenario: Vacancy is recorded with reasons)', () => {
  const s = setup({ named: [oid('acme/a'), oid('acme/b')], candidates: [candidate('acme/a'), candidate('acme/b')] });
  reconcileLeadership(s.store, 'p1', s.deps);
  s.setCandidates([paused('acme/a'), signedOut('acme/b')]);
  const outcome = reconcileLeadership(s.store, 'p1', s.deps);
  assert.equal(outcome.action, 'vacant');
  assert.equal(outcome.holder, null);
  const vacant = eventsOf(s.store, 'leadership.vacant');
  assert.equal(vacant.length, 1);
  const payload = vacant[0]?.payload as {
    formerHolder?: string;
    reasons?: Record<string, string[]>;
  };
  assert.equal(payload.formerHolder, oid('acme/a'));
  assert.ok(payload.reasons?.[oid('acme/a')]?.includes('limit-paused'));
  assert.ok(payload.reasons?.[oid('acme/b')]?.includes('signed-out'));
  // Repeated reconciles record nothing new.
  const again = reconcileLeadership(s.store, 'p1', s.deps);
  assert.equal(again.action, 'vacant');
  assert.equal(eventsOf(s.store, 'leadership.vacant').length, 1);
  assert.equal(s.store.currentLeadershipLease('p1')?.holder, null);
  assert.equal(s.store.currentLeadershipLease('p1')?.token, 1);
  s.store.close();
});

test('no deputy configured: vacancy applies (scenario: No deputy configured)', () => {
  const s = setup({ named: [oid('acme/a')], candidates: [candidate('acme/a')] });
  reconcileLeadership(s.store, 'p1', s.deps);
  s.setCandidates([paused('acme/a')]);
  const outcome = reconcileLeadership(s.store, 'p1', s.deps);
  assert.equal(outcome.action, 'vacant');
  assert.equal(eventsOf(s.store, 'leadership.vacant').length, 1);
  s.store.close();
});

test('recovered former leader waits out the hold (scenario: Recovered former leader waits)', () => {
  const s = setup({ named: [oid('acme/a'), oid('acme/b')], minHoldMs: 300_000 });
  reconcileLeadership(s.store, 'p1', s.deps);
  s.setCandidates([paused('acme/a'), candidate('acme/b')]);
  const transferred = reconcileLeadership(s.store, 'p1', s.deps);
  assert.equal(transferred.holder, oid('acme/b'));
  // A recovers eligibility after 30s; the hold (300s since B acquired) still runs.
  s.setNow(NOW0 + 30_000);
  s.setCandidates([candidate('acme/a'), candidate('acme/b')]);
  const outcome = reconcileLeadership(s.store, 'p1', s.deps);
  assert.equal(outcome.action, 'kept');
  assert.equal(outcome.holder, oid('acme/b'));
  assert.equal(eventsOf(s.store, 'leadership.transferred').length, 1);
  s.store.close();
});

test('recovered candidate may lead again after the hold (scenario: Recovered candidate may lead again after the hold)', () => {
  const s = setup({ named: [oid('acme/a'), oid('acme/b')], minHoldMs: 300_000, leaseTtlMs: 600_000 });
  reconcileLeadership(s.store, 'p1', s.deps);
  s.setCandidates([paused('acme/a'), candidate('acme/b')]);
  reconcileLeadership(s.store, 'p1', s.deps);
  s.setNow(NOW0 + 301_000);
  s.setCandidates([candidate('acme/a'), candidate('acme/b')]);
  const outcome = reconcileLeadership(s.store, 'p1', s.deps);
  assert.equal(outcome.action, 'transferred');
  assert.equal(outcome.holder, oid('acme/a'));
  assert.equal(outcome.token, 3);
  const payload = eventsOf(s.store, 'leadership.transferred').at(-1)?.payload as { reason?: string };
  assert.equal(payload.reason, 'succession');
  s.store.close();
});

test('hold never traps an ineligible leader (scenario: Hold never traps an ineligible leader)', () => {
  const s = setup({ named: [oid('acme/a'), oid('acme/b')], candidates: [candidate('acme/a'), candidate('acme/b')] });
  reconcileLeadership(s.store, 'p1', s.deps);
  s.setNow(NOW0 + 1000); // deep inside the hold
  s.setCandidates([signedOut('acme/a'), candidate('acme/b')]);
  const outcome = reconcileLeadership(s.store, 'p1', s.deps);
  assert.equal(outcome.action, 'transferred');
  assert.equal(outcome.holder, oid('acme/b'));
  s.store.close();
});

test('lease expiry transfers with reason lease-expired (scenario: Lease expiry transfers leadership)', () => {
  const s = setup({ named: [oid('acme/a'), oid('acme/b')], leaseTtlMs: 1000 });
  reconcileLeadership(s.store, 'p1', s.deps);
  s.setNow(NOW0 + 5000); // A never renewed: lease expired
  s.setCandidates([paused('acme/a', NOW0 + 5000 + 3_600_000), candidate('acme/b')]);
  const outcome = reconcileLeadership(s.store, 'p1', s.deps);
  assert.equal(outcome.action, 'transferred');
  assert.equal(outcome.holder, oid('acme/b'));
  assert.equal(outcome.token, 2);
  const payload = eventsOf(s.store, 'leadership.transferred')[0]?.payload as { reason?: string };
  assert.equal(payload.reason, 'lease-expired');
  s.store.close();
});

test('live holder renews in place without churn (scenario: Live holder renews in place without churn (F8))', () => {
  const s = setup({ named: [oid('acme/a'), oid('acme/b')], leaseTtlMs: 1000 });
  const first = reconcileLeadership(s.store, 'p1', s.deps);
  assert.equal(first.action, 'acquired');
  assert.equal(first.token, 1);
  // R-K20 F8: nothing renewed a live lease, so every TTL produced a
  // lease-expired transfer to the same holder with an epoch bump. A live
  // eligible holder must renew in place instead — but only once less than
  // half the TTL remains: at exactly half, remaining == ttl/2, so the tick
  // is 'kept' with no store write (review fix 3).
  s.setNow(NOW0 + 500);
  const atHalf = reconcileLeadership(s.store, 'p1', s.deps);
  assert.equal(atHalf.action, 'kept');
  assert.equal(atHalf.token, 1);
  assert.equal(s.store.currentLeadershipLease('p1')?.renewedAt, NOW0, 'no renewal yet at exactly half the TTL');
  assert.equal(s.store.currentLeadershipLease('p1')?.expiry, NOW0 + 1000);
  s.setNow(NOW0 + 600);
  const kept = reconcileLeadership(s.store, 'p1', s.deps);
  assert.equal(kept.action, 'kept');
  assert.equal(kept.token, 1);
  const lease = s.store.currentLeadershipLease('p1');
  assert.ok(lease);
  assert.equal(lease.token, 1, 'token unchanged on renewal');
  assert.equal(lease.renewedAt, NOW0 + 600, 'renewed_at advances past the half-TTL tick');
  assert.equal(lease.expiry, NOW0 + 1600, 'expiry extended from the renewal tick');
  assert.equal(eventsOf(s.store, 'leadership.transferred').length, 0);
  s.store.close();
});

test('renewals at the interval keep one epoch over many TTLs (scenario: Renewals at the interval keep one epoch over many TTLs (F8))', () => {
  const s = setup({ named: [oid('acme/a'), oid('acme/b')], leaseTtlMs: 1000 });
  reconcileLeadership(s.store, 'p1', s.deps);
  // Ticks every 100ms (a tenth of the TTL, mirroring the 1s serve tick
  // against a much longer TTL) across 10 TTL durations of clock time.
  // Renewal happens only below half remaining, so over 10 TTLs the store
  // sees roughly 2 renewals per TTL — not one per tick (review fix 3).
  let lastRenewedAt = s.store.currentLeadershipLease('p1')?.renewedAt;
  let renewals = 0;
  for (let step = 1; step <= 100; step++) {
    s.setNow(NOW0 + step * 100);
    const outcome = reconcileLeadership(s.store, 'p1', s.deps);
    assert.equal(outcome.action, 'kept', `step ${step}: live holder must be kept`);
    assert.equal(outcome.token, 1, `step ${step}: epoch must not bump`);
    const renewedAt = s.store.currentLeadershipLease('p1')?.renewedAt;
    if (renewedAt !== lastRenewedAt) {
      renewals++;
      lastRenewedAt = renewedAt;
    }
  }
  assert.equal(s.store.currentLeadershipLease('p1')?.token, 1);
  assert.equal(eventsOf(s.store, 'leadership.transferred').length, 0);
  assert.equal(eventsOf(s.store, 'leadership.acquired').length, 1);
  assert.ok(renewals >= 15 && renewals <= 25, `expected ~2 renewals per TTL over 10 TTLs, got ${renewals}`);
  s.store.close();
});

test('expired lease still transfers to the same holder when it alone is eligible (scenario: Lease expiry transfers leadership)', () => {
  const s = setup({ named: [oid('acme/a')], leaseTtlMs: 1000 });
  reconcileLeadership(s.store, 'p1', s.deps);
  // Holder was alive but never renewed (crashed): expiry still transfers.
  s.setNow(NOW0 + 5000);
  const outcome = reconcileLeadership(s.store, 'p1', s.deps);
  assert.equal(outcome.action, 'transferred');
  assert.equal(outcome.holder, oid('acme/a'));
  assert.equal(outcome.token, 2);
  const payload = eventsOf(s.store, 'leadership.transferred')[0]?.payload as { reason?: string };
  assert.equal(payload.reason, 'lease-expired');
  s.store.close();
});

test('renewal extends the lease with the current token', () => {
  const s = setup({ named: [oid('acme/a'), oid('acme/b')], leaseTtlMs: 1000 });
  reconcileLeadership(s.store, 'p1', s.deps);
  s.setNow(NOW0 + 500);
  const renewed = renewLeadership(s.store, 'p1', oid('acme/a'), 1, s.deps);
  assert.equal(renewed?.token, 1);
  assert.equal(renewed?.expiry, NOW0 + 1500);
  assert.equal(renewLeadership(s.store, 'p1', oid('acme/a'), 99, s.deps), null);
  s.store.close();
});

test('stale leader writes are refused after handover (scenario: Stale leader writes are refused)', () => {
  const s = setup({ named: [oid('acme/a'), oid('acme/b')] });
  reconcileLeadership(s.store, 'p1', s.deps);
  s.setCandidates([paused('acme/a'), candidate('acme/b')]);
  reconcileLeadership(s.store, 'p1', s.deps);
  const before = s.store.refusedWriteCount();
  assert.throws(() => assertLeadershipFenced(s.store, 'p1', oid('acme/a'), 1), /stale fencing token/);
  assert.equal(s.store.refusedWriteCount(), before + 1);
  assert.equal(s.store.currentLeadershipLease('p1')?.holder, oid('acme/b'));
  assertLeadershipFenced(s.store, 'p1', oid('acme/b'), 2);
  s.store.close();
});

test('expired token writes are refused (scenario: Expired token writes are refused)', () => {
  const s = setup({ named: [oid('acme/a'), oid('acme/b')], leaseTtlMs: 1000 });
  reconcileLeadership(s.store, 'p1', s.deps);
  s.setNow(NOW0 + 5000);
  assert.throws(() => assertLeadershipFenced(s.store, 'p1', oid('acme/a'), 1), /stale fencing token/);
  s.store.close();
});

test('restart keeps an unexpired eligible lease (scenario: Restart reconciles the leadership lease)', () => {
  const s = setup({ named: [oid('acme/a'), oid('acme/b')] });
  reconcileLeadership(s.store, 'p1', s.deps);
  // Same store, fresh reconcile (a restarted controller): holder kept, no events.
  const outcome = reconcileLeadership(s.store, 'p1', s.deps);
  assert.equal(outcome.action, 'kept');
  assert.equal(outcome.holder, oid('acme/a'));
  assert.equal(outcome.token, 1);
  assert.equal(eventsOf(s.store, 'leadership.acquired').length, 1);
  assert.equal(eventsOf(s.store, 'leadership.transferred').length, 0);
  s.store.close();
});

test('restart hands over when the stored holder is ineligible (scenario: Restart reconciles the leadership lease)', () => {
  const s = setup({ named: [oid('acme/a'), oid('acme/b')] });
  reconcileLeadership(s.store, 'p1', s.deps);
  s.setCandidates([paused('acme/a'), candidate('acme/b')]);
  const outcome = reconcileLeadership(s.store, 'p1', s.deps);
  assert.equal(outcome.action, 'transferred');
  assert.equal(outcome.holder, oid('acme/b'));
  s.store.close();
});

test('new leader resumes from stored state only (scenario: Queued reviews are resumed)', () => {
  const s = setup({ named: [oid('acme/a'), oid('acme/b')] });
  s.store.insertTask({ id: 't1', projectId: 'p1', status: 'awaiting-review' });
  s.store.insertReview({ taskId: 't1', projectId: 'p1' });
  reconcileLeadership(s.store, 'p1', s.deps);
  s.setCandidates([paused('acme/a'), candidate('acme/b')]);
  reconcileLeadership(s.store, 'p1', s.deps);
  const snapshot = storedQueueSnapshot(s.store, 'p1');
  assert.equal(snapshot.tasks.length, 1);
  assert.equal(snapshot.tasks[0]?.id, 't1');
  assert.equal(snapshot.queuedReviews.length, 1);
  assert.equal(snapshot.queuedReviews[0]?.taskId, 't1');
  s.store.close();
});

test('unrecorded decisions are not part of stored state (scenario: Unrecorded decision is not relied on)', () => {
  const s = setup({ named: [oid('acme/a'), oid('acme/b')] });
  s.store.insertTask({ id: 't1', projectId: 'p1', status: 'blocked' });
  reconcileLeadership(s.store, 'p1', s.deps);
  s.setCandidates([paused('acme/a'), candidate('acme/b')]);
  reconcileLeadership(s.store, 'p1', s.deps);
  const snapshot = storedQueueSnapshot(s.store, 'p1');
  assert.equal(snapshot.tasks[0]?.status, 'blocked');
  assert.equal(snapshot.queuedReviews.length, 0);
  s.store.close();
});

test('release records a vacancy and the next reconcile re-acquires with a higher token', () => {
  const s = setup({ named: [oid('acme/a'), oid('acme/b')] });
  reconcileLeadership(s.store, 'p1', s.deps);
  assert.equal(releaseLeadership(s.store, 'p1', oid('acme/b'), 1, s.deps), false);
  assert.equal(releaseLeadership(s.store, 'p1', oid('acme/a'), 1, s.deps), true);
  assert.equal(eventsOf(s.store, 'leadership.vacant').length, 1);
  const outcome = reconcileLeadership(s.store, 'p1', s.deps);
  assert.equal(outcome.action, 'acquired');
  assert.equal(outcome.holder, oid('acme/a'));
  assert.equal(outcome.token, 2);
  s.store.close();
});

test('stored config order drives succession without options (scenario: User-named candidates in order)', () => {
  const s = setup({ candidates: [candidate('acme/b'), candidate('acme/a')] });
  s.store.setLeadershipConfig({
    projectId: 'p1', candidateIds: [oid('acme/a'), oid('acme/b')], minHoldMs: 1000, leaseTtlMs: 5000,
  });
  const outcome = reconcileLeadership(s.store, 'p1', s.deps);
  assert.equal(outcome.holder, oid('acme/a'));
  s.store.close();
});
