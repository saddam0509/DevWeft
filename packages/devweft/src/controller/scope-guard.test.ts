// Parallel-worker guard (continuous-scheduling): a ready task whose declared
// file scope overlaps a task already leased or running in the same project
// waits; a task with no declared scope is never blocked. The wait is recorded
// once with the holder, so the architect can re-sequence the work.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { openStore } from '../store/index.ts';
import { createController } from './index.ts';
import { completeTaskInput, freeWorkerCandidate } from './harness.ts';

function setup() {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-scope-guard-'));
  const store = openStore(join(dir, 'store.db'));
  const controller = createController(store, {
    candidates: [freeWorkerCandidate()],
    projects: [{ id: 'p1', trainingConsent: true }],
    capacity: () => ({ workers: 2, reasons: ['test capacity 2'] }),
  });
  return {
    store,
    controller,
    cleanup() {
      store.close();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

test('an overlapping ready task waits for the running holder, then leases', () => {
  const f = setup();
  try {
    f.controller.createTask(completeTaskInput('t1', { scopeIn: 'Files: src/store/portable.ts' }));
    f.controller.createTask(completeTaskInput('t2', { scopeIn: 'Files: src/store/*.ts' }));
    f.controller.createTask(completeTaskInput('t3', { scopeIn: 'Files: packages/web/src/main.tsx' }));

    const first = f.controller.tick();
    assert.deepEqual([...first.leased].sort(), ['t1', 't3']);
    assert.equal(f.store.getTask('t2')?.status, 'ready');

    const conflicts = f.store.listEvents({ taskId: 't2' }).filter((event) => event.kind === 'scope-conflict');
    assert.equal(conflicts.length, 1);
    const payload = conflicts[0]?.payload as { holderTaskId?: string; path?: string } | undefined;
    assert.ok(payload, 'the conflict event carries a payload');
    assert.equal(payload.holderTaskId, 't1');
    assert.equal(payload.path, 'src/store/*.ts');

    // The same wait on the next tick records nothing more.
    f.controller.tick();
    assert.equal(
      f.store.listEvents({ taskId: 't2' }).filter((event) => event.kind === 'scope-conflict').length,
      1,
    );

    // Once the holder finishes, the waiting task leases.
    const lease = f.store.currentLease('t1');
    assert.ok(lease);
    f.controller.markRunning('t1', lease.owner, lease.token);
    f.controller.completeTask('t1', lease.owner, lease.token);
    const next = f.controller.tick();
    assert.ok(next.leased.includes('t2'), `expected t2 to lease, got ${next.leased.join(',')}`);
    assert.equal(f.store.getTask('t2')?.status, 'leased');
  } finally {
    f.cleanup();
  }
});

test('tasks with no declared scope still run in parallel', () => {
  const f = setup();
  try {
    f.controller.createTask(completeTaskInput('t1'));
    f.controller.createTask(completeTaskInput('t2'));
    const result = f.controller.tick();
    assert.deepEqual([...result.leased].sort(), ['t1', 't2']);
    assert.equal(f.store.listEvents().filter((event) => event.kind === 'scope-conflict').length, 0);
  } finally {
    f.cleanup();
  }
});
