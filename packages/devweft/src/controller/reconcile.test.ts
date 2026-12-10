import { test } from 'node:test';
import assert from 'node:assert/strict';
import { harness, completeTaskInput } from './harness.ts';
import { reconcileStartup } from './index.ts';
import type { ProcessIdentityProbe } from './index.ts';

// M1-12 restart reconciliation: gone / verified-live / ambiguous / legacy /
// repeated cases, driven by an injected probe (design "Restart identity").

function boot(running: boolean, id = 't1') {
  const h = harness();
  h.controller.createTask(completeTaskInput(id));
  h.controller.tick();
  const lease = h.store.currentLease(id);
  assert.ok(lease, 'task leased after tick');
  if (running) h.controller.markRunning(id, lease.owner, lease.token);
  return { h, lease: lease! };
}

function probe(verdict: 'gone' | 'live' | 'ambiguous', calls?: number[]): ProcessIdentityProbe {
  return {
    check: (_pid, _startTicks, _bootId) => {
      if (calls) calls.push(1);
      return verdict;
    },
  };
}

test('gone worker: lease released, task ready, one interruption event, checkpoint kept', async () => {
  const { h, lease } = boot(true);
  h.store.recordAttempt({ taskId: 't1', owner: lease.owner, token: lease.token, attempt: 1, pid: 4242, startTicks: 99n, bootId: 'boot-a' });
  h.controller.checkpoint('t1', lease.owner, lease.token, { state: { step: 7 } });

  const outcome = await reconcileStartup(h.store, h.controller, { probe: probe('gone') });
  assert.equal(outcome.interrupted.length, 1);
  assert.equal(outcome.interrupted[0]?.taskId, 't1');
  assert.equal(h.store.getTask('t1')?.status, 'ready');
  assert.equal(h.store.currentLease('t1'), null);
  assert.deepEqual(h.store.latestCheckpoint('t1')?.state, { step: 7 });
  assert.equal(h.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'attempt-interrupted').length, 1);
  h.cleanup();
});

test('verified live worker: tree stopped via injected stopper, then interrupted like gone', async () => {
  const { h, lease } = boot(true);
  h.store.recordAttempt({ taskId: 't1', owner: lease.owner, token: lease.token, attempt: 1, pid: 4242, startTicks: 99n, bootId: 'boot-a' });
  let stoppedPid: number | undefined;
  const outcome = await reconcileStartup(h.store, h.controller, {
    probe: probe('live'),
    stopProcessTree: async (pid) => { stoppedPid = pid; },
  });
  assert.equal(stoppedPid, 4242, 'the verified live tree is stopped before interruption');
  assert.equal(outcome.interrupted.length, 1);
  assert.equal(h.store.getTask('t1')?.status, 'ready');
  assert.equal(h.store.currentLease('t1'), null);
  const ev = h.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'attempt-interrupted');
  assert.equal(ev.length, 1);
  assert.equal((ev[0]?.payload as { outcome?: string })?.outcome, 'live-stopped');
  h.cleanup();
});

test('ambiguous identity: lease and task stay blocked, ambiguous event recorded, no second lease', async () => {
  const { h, lease } = boot(true);
  h.store.recordAttempt({ taskId: 't1', owner: lease.owner, token: lease.token, attempt: 1, pid: 4242, startTicks: 99n, bootId: 'boot-a' });

  const outcome = await reconcileStartup(h.store, h.controller, { probe: probe('ambiguous') });
  assert.equal(outcome.interrupted.length, 0);
  assert.equal(outcome.ambiguous.length, 1);
  assert.equal(outcome.ambiguous[0]?.taskId, 't1');
  // Lease stays live and the task is not returned to ready: no parallel worker.
  assert.equal(h.store.currentLease('t1')?.token, lease.token);
  assert.equal(h.store.getTask('t1')?.status, 'running');
  assert.equal(h.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'attempt-ambiguous').length, 1);
  // A scheduler tick must not lease a second worker into the same checkout.
  h.controller.tick();
  assert.equal(h.store.currentLease('t1')?.token, lease.token);
  h.cleanup();
});

test('legacy attempt with no identity is ambiguous (probe never confirms gone)', async () => {
  const { h, lease } = boot(true);
  // No recordAttempt: identity columns are NULL (pre-migration-3 row).
  const calls: number[] = [];
  const outcome = await reconcileStartup(h.store, h.controller, { probe: probe('gone', calls) });
  assert.equal(calls.length, 0, 'probe is not consulted for a row with no identity');
  assert.equal(outcome.ambiguous.length, 1);
  assert.equal(outcome.interrupted.length, 0);
  assert.ok(h.store.currentLease('t1'), 'legacy lease stays blocked');
  assert.equal(h.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'attempt-ambiguous').length, 1);
  h.cleanup();
});

test('repeated restart does not repeat the interruption (one event, at most one lease)', async () => {
  const { h, lease } = boot(true);
  h.store.recordAttempt({ taskId: 't1', owner: lease.owner, token: lease.token, attempt: 1, pid: 4242, startTicks: 99n, bootId: 'boot-a' });

  const first = await reconcileStartup(h.store, h.controller, { probe: probe('gone') });
  const second = await reconcileStartup(h.store, h.controller, { probe: probe('gone') });
  assert.equal(first.interrupted.length, 1);
  assert.equal(second.interrupted.length, 0, 'second restart reconciles nothing new');
  assert.equal(h.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'attempt-interrupted').length, 1);
  // The next lease comes only from a scheduler acquisition, with a new token.
  h.controller.tick();
  const next = h.store.currentLease('t1');
  assert.ok(next);
  assert.equal(next.token, lease.token + 1);
  h.cleanup();
});

test('a leased (not yet running) task with a gone worker also reconciles to ready', async () => {
  const { h, lease } = boot(false);
  h.store.recordAttempt({ taskId: 't1', owner: lease.owner, token: lease.token, attempt: 1, pid: 4242, startTicks: 99n, bootId: 'boot-a' });
  const outcome = await reconcileStartup(h.store, h.controller, { probe: probe('gone') });
  assert.equal(outcome.interrupted.length, 1);
  assert.equal(h.store.getTask('t1')?.status, 'ready');
  h.cleanup();
});
