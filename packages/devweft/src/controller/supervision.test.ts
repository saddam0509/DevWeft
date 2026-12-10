import { test } from 'node:test';
import assert from 'node:assert/strict';
import { harness, completeTaskInput } from './harness.ts';

// M3-09 task 1.3: when a task becomes `failed` after its attempt budget, the
// controller records exactly one `supervision.escalated` event listing the
// reasons of its last attempts ("once per failure" because the
// retryable -> failed transition happens once).

function escalations(store: ReturnType<typeof harness>['store'], taskId: string) {
  return store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'supervision.escalated' && e.taskId === taskId);
}

test('repeated crashes escalate once (scenario: Repeated crashes escalate once)', () => {
  const h = harness({ leaseTtlMs: 1000, maxAttempts: 1 });
  try {
    h.controller.createTask(completeTaskInput('t1'));
    // Record the final attempt's crash evidence like the dispatcher does on
    // a worker exit (M1-12 `attempt-exited` shape).
    const crash = (attempt: number, reason: string) => {
      h.store.appendEvent({
        projectId: 'p1',
        taskId: 't1',
        kind: 'attempt-exited',
        actor: 'scheduler',
        payload: { token: 1, attempt, exitCode: 1, reason },
      });
    };
    h.controller.tick(); // promote + lease (attempt 1)
    const lease = h.store.currentLease('t1');
    assert.ok(lease);
    h.controller.markRunning('t1', lease.owner, lease.token);
    crash(1, 'crashed');
    h.setNow(1_700_000_000_000 + 5000); // lease expiry sweeps running -> retryable
    h.controller.tick();
    h.controller.tick(); // retryable + budget used -> failed (+ escalation)
    assert.equal(h.store.getTask('t1')?.status, 'failed');

    const evs = escalations(h.store, 't1');
    assert.equal(evs.length, 1, 'exactly one escalation for the failure');
    const reasons = (evs[0]?.payload as { reasons?: Array<{ attempt: number; kind: string; reason: string }> } | undefined)?.reasons ?? [];
    assert.ok(reasons.some((r) => r.reason === 'crashed'), 'escalation lists the crash reason');

    // A further tick must not emit a second escalation: the task is failed,
    // the retryable -> failed transition has already happened once.
    h.controller.tick();
    assert.equal(escalations(h.store, 't1').length, 1);
  } finally { h.cleanup(); }
});

test('a task that succeeds never escalates', () => {
  const h = harness({ maxAttempts: 1 });
  try {
    h.controller.createTask(completeTaskInput('t1'));
    h.controller.tick();
    const lease = h.store.currentLease('t1');
    assert.ok(lease);
    h.controller.markRunning('t1', lease.owner, lease.token);
    h.controller.completeTask('t1', lease.owner, lease.token);
    h.controller.recordReview('t1', 'pass', 'architect');
    h.controller.tick();
    assert.equal(escalations(h.store, 't1').length, 0);
  } finally { h.cleanup(); }
});
