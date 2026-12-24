// R-N01 (f7d3b67e): owner lifecycle commands — cancel/hold/release-hold/
// pause/retry/request-changes/edit/delete (design.md §1-3).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { harness, completeTaskInput } from './harness.ts';
import { classifyEmptyQueue } from './classify.ts';
import { IllegalTransitionError, ValidationError } from './types.ts';
import type { StoredEvent } from '../store/index.ts';

const ACTOR = 'owner-a';

function eventsOf(h: ReturnType<typeof harness>, taskId: string, kind?: string): StoredEvent[] {
  return h.store.listEvents({ taskId }).filter((e) => kind === undefined || e.kind === kind);
}

function payload(e: StoredEvent | undefined): Record<string, unknown> {
  return (e?.payload ?? {}) as Record<string, unknown>;
}

function makeReady(id: string, over: Record<string, unknown> = {}) {
  const h = harness();
  h.controller.createTask(completeTaskInput(id, over));
  return h;
}

function leaseAndRun(h: ReturnType<typeof harness>, id: string) {
  h.controller.tick();
  const lease = h.store.currentLease(id);
  assert.ok(lease, `expected lease for ${id}`);
  h.controller.markRunning(id, lease.owner, lease.token);
  return lease;
}

function driveToFailed(h: ReturnType<typeof harness>, id: string): void {
  // Each lease bumps the persisted attempt counter (leaseTask); crash it.
  // Exit-hold lasts one tick, so: tick (lease) -> run -> crash, repeated;
  // a retryable at maxAttempts fails on the next tick's phase 3.
  for (let round = 0; round < 12 && h.store.getTask(id)?.status !== 'failed'; round++) {
    h.controller.tick();
    if (h.store.getTask(id)?.status === 'failed') break;
    const lease = h.store.currentLease(id);
    if (!lease) continue;
    if (h.store.getTask(id)?.status === 'leased') h.controller.markRunning(id, lease.owner, lease.token);
    // Clean exit without a report -> retryable, never provider-filtered.
    h.controller.applyAttemptExit({ taskId: id, owner: lease.owner, token: lease.token, reason: 'completed' });
  }
  h.controller.tick();
}

test('R-N01: cancelled is classified terminal (all-cancelled project is complete)', () => {
  const h = makeReady('c1');
  try {
    h.controller.cancelTask('c1', ACTOR);
    assert.equal(h.store.getTask('c1')?.status, 'cancelled');
    const row = h.store.getTask('c1')!;
    const v = classifyEmptyQueue([row], { noEligibleReasons: {}, leasedThisTick: false, expiredPending: false, maxAttempts: 3 });
    assert.equal(v?.classification, 'complete');
  } finally { h.cleanup(); }
});

test('R-N01 cancel: draft cascades ready/draft dependents to blocked with exact reason', () => {
  const h = harness();
  try {
    h.controller.createTask(completeTaskInput('base'));
    h.controller.createTask(completeTaskInput('child-ready', { dependencies: ['base'] }));
    h.controller.createTask({ id: 'child-draft', projectId: 'p1', dependencies: ['base'] });
    // base-cancelled dependent-of-dependent stays untouched.
    h.controller.createTask(completeTaskInput('grandchild', { dependencies: ['child-ready'] }));
    h.controller.transition('child-ready', 'ready', { actor: 'scheduler' });
    const before = eventsOf(h, 'base', 'task-command').length;
    h.controller.cancelTask('base', ACTOR, 'no longer needed');
    assert.equal(h.store.getTask('base')?.status, 'cancelled');
    assert.equal(h.store.getTask('child-ready')?.status, 'blocked');
    assert.equal(h.store.getTask('child-draft')?.status, 'blocked');
    const reason = (t: string) => {
      const tr = eventsOf(h, t, 'transition').filter((e) => payload(e).to === 'blocked');
      return payload(tr[tr.length - 1]).reason;
    };
    assert.equal(reason('child-ready'), 'dependency cancelled: base');
    assert.equal(reason('child-draft'), 'dependency cancelled: base');
    const cmds = eventsOf(h, 'base', 'task-command');
    assert.equal(cmds.length, before + 1);
    assert.deepEqual(
      { command: payload(cmds[cmds.length - 1]).command, from: payload(cmds[cmds.length - 1]).from, to: payload(cmds[cmds.length - 1]).to, reason: payload(cmds[cmds.length - 1]).reason },
      { command: 'cancel', from: 'draft', to: 'cancelled', reason: 'no longer needed' },
    );
    // already-cancelled is refused 409 naming the state.
    assert.throws(() => h.controller.cancelTask('base', ACTOR), (e: unknown) => e instanceof IllegalTransitionError && /cancelled/.test((e as Error).message));
  } finally { h.cleanup(); }
});

test('R-N01 cancel: refused from awaiting-review/reviewed with 409 naming state', () => {
  const h = makeReady('ar1');
  try {
    const lease = leaseAndRun(h, 'ar1');
    h.controller.completeTask('ar1', lease.owner, lease.token);
    assert.throws(() => h.controller.cancelTask('ar1', ACTOR), (e: unknown) => e instanceof IllegalTransitionError && /awaiting-review/.test((e as Error).message));
    const refused = eventsOf(h, 'ar1', 'transition-refused');
    assert.equal(refused.length >= 1, true);
  } finally { h.cleanup(); }
});

test('R-N01 hold/release-hold: owner-hold reason gate', () => {
  const h = makeReady('h1');
  try {
    h.controller.transition('h1', 'ready', { actor: 'scheduler' });
    h.controller.holdTask('h1', ACTOR, '  waiting on vendor  ');
    assert.equal(h.store.getTask('h1')?.status, 'blocked');
    const tr = eventsOf(h, 'h1', 'transition').filter((e) => payload(e).to === 'blocked');
    assert.equal(payload(tr[tr.length - 1]).reason, 'owner-hold: waiting on vendor');
    h.controller.releaseHold('h1', ACTOR);
    assert.equal(h.store.getTask('h1')?.status, 'ready');
    // dependency-blocked cannot release-hold.
    h.controller.createTask(completeTaskInput('base2'));
    h.controller.createTask(completeTaskInput('dep1', { dependencies: ['base2'] }));
    h.controller.transition('dep1', 'ready', { actor: 'scheduler' });
    h.controller.blockReady('dep1', 'no-eligible-candidate');
    assert.throws(() => h.controller.releaseHold('dep1', ACTOR), (e: unknown) => e instanceof IllegalTransitionError && /blocked/.test((e as Error).message));
    // hold from draft refused.
    assert.throws(() => h.controller.holdTask('base2', ACTOR), IllegalTransitionError);
  } finally { h.cleanup(); }
});

test('R-N01 pause: running -> checkpointed via applyAttemptExit owner-pause; resume to ready', () => {
  const h = makeReady('p1');
  try {
    const lease = leaseAndRun(h, 'p1');
    h.controller.pauseTask('p1', ACTOR, { owner: lease.owner, token: lease.token });
    assert.equal(h.store.getTask('p1')?.status, 'checkpointed');
    const cmd = eventsOf(h, 'p1', 'task-command');
    assert.equal(payload(cmd[cmd.length - 1]).command, 'pause');
    assert.equal(payload(cmd[cmd.length - 1]).to, 'checkpointed');
    // exit race: a late applyAttemptExit is a no-op (already left running).
    h.controller.applyAttemptExit({ taskId: 'p1', owner: lease.owner, token: lease.token, reason: 'killed', stopReason: 'owner-pause' });
    assert.equal(h.store.getTask('p1')?.status, 'checkpointed');
    h.controller.transition('p1', 'ready', { actor: 'scheduler' });
    assert.equal(h.store.getTask('p1')?.status, 'ready');
    // pause from ready refused.
    assert.throws(() => h.controller.pauseTask('p1', ACTOR), IllegalTransitionError);
  } finally { h.cleanup(); }
});

test('R-N01 pause mapping: killed+owner-pause exit alone lands checkpointed (race order)', () => {
  const h = makeReady('p2');
  try {
    const lease = leaseAndRun(h, 'p2');
    h.controller.applyAttemptExit({ taskId: 'p2', owner: lease.owner, token: lease.token, reason: 'killed', stopReason: 'owner-pause' });
    assert.equal(h.store.getTask('p2')?.status, 'checkpointed');
    const tr = eventsOf(h, 'p2', 'transition').filter((e) => payload(e).to === 'checkpointed');
    assert.equal(payload(tr[tr.length - 1]).reason, 'owner-pause');
  } finally { h.cleanup(); }
});

test('R-N01 retry: failed -> follow-up copies fields, fresh branch, retryOf, deps, ready', () => {
  const h = harness();
  try {
    h.controller.createTask(completeTaskInput('up'));
    h.controller.transition('up', 'ready', { actor: 'scheduler' });
    h.controller.createTask(completeTaskInput('orig', {
      title: 'Original', dependencies: ['up'], selectedSkills: ['s1'], role: 'worker',
    }));
    // drive 'up' to satisfied so follow-up promotes.
    const upLease = leaseAndRun(h, 'up');
    h.controller.completeTask('up', upLease.owner, upLease.token);
    h.controller.recordReview('up', 'pass', 'rev');
    driveToFailed(h, 'orig');
    assert.equal(h.store.getTask('orig')?.status, 'failed');
    const { task } = h.controller.retryTask('orig', ACTOR);
    assert.equal(task.id, 'orig-r1');
    assert.equal(task.retryOf, 'orig');
    assert.equal(task.attempt, 0);
    assert.equal(task.status, 'ready');
    assert.equal(task.branch, 'task/orig-r1-orig-r1');
    assert.equal(task.title, 'Original');
    assert.deepEqual(task.dependencies, ['up']);
    const cmd = eventsOf(h, 'orig', 'task-command');
    assert.equal(payload(cmd[cmd.length - 1]).followUpId, 'orig-r1');
    // second retry picks r2.
    h.controller.cancelTask('orig-r1', ACTOR);
    const again = h.controller.retryTask('orig', ACTOR);
    assert.equal(again.task.id, 'orig-r2');
    // retry from ready refused.
    assert.throws(() => h.controller.retryTask('orig-r2', ACTOR), IllegalTransitionError);
  } finally { h.cleanup(); }
});

test('R-N01 request-changes: note required, appends reviewer line, original rejected', () => {
  const h = makeReady('rc1');
  try {
    const lease = leaseAndRun(h, 'rc1');
    h.store.recordTaskBaseRef('rc1', 'a'.repeat(40));
    h.controller.completeTask('rc1', lease.owner, lease.token);
    assert.throws(
      () => h.controller.requestChanges('rc1', ACTOR, '   '),
      (e: unknown) => e instanceof ValidationError && /note/.test((e as Error).message),
    );
    const { task, followUp } = h.controller.requestChanges('rc1', ACTOR, '  fix the title  ');
    assert.equal(task.status, 'rejected');
    assert.equal(followUp.id, 'rc1-r1');
    assert.equal(followUp.retryOf, 'rc1');
    assert.match(followUp.acceptanceCriteria ?? '', /Reviewer requested: fix the title/);
    assert.equal(followUp.baseRef, null, 'the follow-up starts from the latest ai/integration, not the original base');
    assert.equal(followUp.status, 'ready');
    const cmd = eventsOf(h, 'rc1', 'task-command');
    assert.equal(payload(cmd[cmd.length - 1]).command, 'request-changes');
    assert.equal(payload(cmd[cmd.length - 1]).followUpId, 'rc1-r1');
  } finally { h.cleanup(); }
});

test('R-N01 edit: fields + role validation + same-project/self/cycle rules (3-node)', () => {
  const h = harness();
  try {
    h.controller.createTask({ id: 'a', projectId: 'p1' });
    h.controller.createTask({ id: 'b', projectId: 'p1', dependencies: ['a'] });
    h.controller.createTask({ id: 'c', projectId: 'p1', dependencies: ['b'] });
    // a -> c would close a->...->a? c depends on b depends on a; a dependsOn c => cycle a<-b<-c<-a
    assert.throws(
      () => h.controller.editTask('a', ACTOR, { dependsOn: ['c'] }),
      (e: unknown) => e instanceof ValidationError && /dependency cycle: a -> c -> b -> a/.test((e as Error).message),
    );
    assert.throws(() => h.controller.editTask('a', ACTOR, { dependsOn: ['a'] }), ValidationError);
    assert.throws(
      () => h.controller.editTask('a', ACTOR, { dependsOn: ['ghost'] }),
      (e: unknown) => e instanceof ValidationError && /ghost/.test((e as Error).message),
    );
    assert.throws(() => h.controller.editTask('a', ACTOR, { role: 'planner' }), ValidationError);
    const edited = h.controller.editTask('a', ACTOR, { title: '  New title ', objective: 'obj2', acceptance: 'acc2', role: 'reviewer', dependsOn: [] });
    assert.equal(edited.title, 'New title');
    assert.equal(edited.role, 'reviewer');
    assert.deepEqual(edited.dependencies, []);
    // cross-project dep refused.
    h.store.insertTask({
      id: 'other-proj', projectId: 'p2', title: null, objective: 'o', sourceRequirement: null,
      scopeIn: null, scopeOut: null, acceptanceCriteria: 'x', expectedTests: null,
      dependencies: null, selectedSkills: null, status: 'draft', branch: 'task/other-proj-x',
      baseRef: null, costCeiling: null, attempt: 0,
    });
    assert.throws(() => h.controller.editTask('a', ACTOR, { dependsOn: ['other-proj'] }), ValidationError);
    // edit refused outside draft/ready/blocked (cancelled).
    h.controller.cancelTask('c', ACTOR);
    assert.throws(() => h.controller.editTask('c', ACTOR, { title: 'x' }), IllegalTransitionError);
  } finally { h.cleanup(); }
});

test('rk20 F6 hold-draft/mark-ready: held draft never leased; edit stays available', () => {
  const h = harness();
  try {
    // A complete draft held via hold-draft must NOT promote or lease
    // across scheduler ticks (F6 race fix).
    h.controller.createTask(completeTaskInput('hd1'));
    h.controller.holdDraft('hd1', ACTOR);
    for (let i = 0; i < 5; i += 1) h.controller.tick();
    assert.equal(h.store.getTask('hd1')?.status, 'draft');
    assert.equal(h.store.currentLease('hd1'), null);
    const blockers = eventsOf(h, 'hd1', 'queue-blocker').filter(
      (e) => payload(e).classification === 'owner-only' && payload(e).reason === 'draft-held',
    );
    assert.equal(blockers.length, 1, 'owner-only draft-held blocker recorded exactly once (deduped)');
    // Edit stays available on a held draft (F6 acceptance).
    const edited = h.controller.editTask('hd1', ACTOR, { title: 'Still drafting' });
    assert.equal(edited.title, 'Still drafting');
    assert.equal(edited.status, 'draft');
    // Mark ready clears the marker; the next tick promotes via the
    // unchanged draft->ready edge.
    h.controller.markReady('hd1', ACTOR);
    const t = h.controller.tick();
    assert.equal(t.promoted.includes('hd1'), true);
    assert.equal(h.store.getTask('hd1')?.status === 'draft', false);
    // hold-draft / mark-ready outside draft refuse.
    assert.throws(() => h.controller.holdDraft('hd1', ACTOR), IllegalTransitionError);
    assert.throws(() => h.controller.markReady('hd1', ACTOR), IllegalTransitionError);
    // Incomplete held draft: mark-ready leaves it draft with
    // missing-decomposition (no fake ready).
    h.controller.createTask({ id: 'hd2', projectId: 'p1' });
    h.controller.holdDraft('hd2', ACTOR);
    h.controller.markReady('hd2', ACTOR);
    h.controller.tick();
    assert.equal(h.store.getTask('hd2')?.status, 'draft');
    const missing = eventsOf(h, 'hd2', 'queue-blocker').filter((e) => payload(e).classification === 'missing-decomposition');
    assert.equal(missing.length >= 1, true);
    // Edit availability for ready remains.
    h.controller.createTask(completeTaskInput('hd3'));
    h.controller.transition('hd3', 'ready', { actor: 'scheduler' });
    const editedReady = h.controller.editTask('hd3', ACTOR, { title: 'renamed while ready' });
    assert.equal(editedReady.title, 'renamed while ready');
  } finally { h.cleanup(); }
});

test('R-N01 delete: only draft/cancelled attempt-0; events survive', () => {
  const h = makeReady('d1');
  try {
    h.controller.deleteTask('d1', ACTOR);
    assert.equal(h.store.getTask('d1'), null);
    const evs = eventsOf(h, 'd1', 'task-command');
    assert.equal(payload(evs[evs.length - 1]).command, 'delete');
    assert.equal(payload(evs[evs.length - 1]).deleted, true);
    // ready with attempt 0 draft->ready is not deletable; running refused.
    h.controller.createTask(completeTaskInput('d2'));
    h.controller.transition('d2', 'ready', { actor: 'scheduler' });
    assert.throws(() => h.controller.deleteTask('d2', ACTOR), IllegalTransitionError);
    // cancelled with attempts rows refused.
    h.controller.cancelTask('d2', ACTOR);
    const lease = h.store.acquireLease({ taskId: 'd2', owner: 'w', ttlMs: 60000 });
    assert.ok(lease);
    h.store.recordAttempt({ taskId: 'd2', owner: 'w', token: lease.token, attempt: 1 });
    assert.throws(() => h.controller.deleteTask('d2', ACTOR), (e: unknown) => e instanceof IllegalTransitionError && /attempt/.test((e as Error).message));
  } finally { h.cleanup(); }
});

test('R-N01 delete: refused while a non-terminal dependent exists; allowed once terminal', () => {
  // Architect review: dependency edges are never silently dropped — a
  // dependent must never run without its prerequisite.
  const h = makeReady('base');
  try {
    h.controller.createTask(completeTaskInput('dep-a', { dependencies: ['base'] }));
    h.controller.createTask(completeTaskInput('dep-b', { dependencies: ['base'] }));
    // dep-a / dep-b are draft (non-terminal) and base is draft attempt-0:
    // the delete must refuse, naming both dependents.
    assert.throws(
      () => h.controller.deleteTask('base', ACTOR),
      (e: unknown) => e instanceof IllegalTransitionError
        && /delete refused: tasks dep-a, dep-b depend on base; edit or cancel them first/.test((e as Error).message),
    );
    assert.ok(h.store.getTask('base'), 'target survives the refused delete');
    const evs = eventsOf(h, 'base', 'transition-refused');
    assert.ok(evs.length >= 1, 'refusal is audited');
    // Cancel one dependent (terminal), edit the other to drop the edge:
    // then the delete succeeds and the target's own outgoing edges go too.
    h.controller.cancelTask('dep-a', ACTOR);
    h.controller.editTask('dep-b', ACTOR, { dependsOn: [] });
    h.controller.deleteTask('base', ACTOR);
    assert.equal(h.store.getTask('base'), null);
  } finally { h.cleanup(); }
});

test('R-N01: unknown task refusals are ValidationError (400 path)', () => {
  const h = makeReady('u1');
  try {
    assert.throws(() => h.controller.cancelTask('nope', ACTOR), ValidationError);
    assert.throws(() => h.controller.editTask('nope', ACTOR, { title: 'x' }), ValidationError);
    assert.throws(() => h.controller.deleteTask('nope', ACTOR), ValidationError);
  } finally { h.cleanup(); }
});
