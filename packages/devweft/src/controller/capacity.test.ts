import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { createController } from './index.ts';
import type { Controller, ControllerOptions } from './index.ts';
import { completeTaskInput, freeWorkerCandidate } from './harness.ts';

// M6-01 (device-profile ADDED requirement, DW-016/021; ADR-023): the tick
// recomputes capacity from the injected `capacity()` and leases only
// while running attempts are below it. Shrinking never stops a running
// worker. Each change is recorded as `concurrency-changed {from,to,reasons}`.

interface Fixture {
  store: Store;
  controller: Controller;
  setCapacity(workers: number, reasons?: string[]): void;
  cleanup(): void;
}

function setup(initialCap: number, initialReasons: string[] = []): Fixture {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-capacity-'));
  const store = openStore(join(dir, 'store.db'));
  let cap = { workers: initialCap, reasons: initialReasons };
  const options: ControllerOptions = {
    candidates: [freeWorkerCandidate()],
    projects: [{ id: 'p1', trainingConsent: true }],
    capacity: () => cap,
  };
  const controller = createController(store, options);
  return {
    store,
    controller,
    setCapacity(workers: number, reasons: string[] = []) {
      cap = { workers, reasons };
    },
    cleanup() {
      store.close();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

function concurrencyEvents(store: Store): Array<{ payload: { from?: number; to?: number; reasons?: string[] } }> {
  // Controller-wide events carry no projectId (like `listing-failed`).
  return store
    .listEvents({})
    .filter((e) => e.kind === 'concurrency-changed')
    .map((e) => ({ payload: e.payload as { from?: number; to?: number; reasons?: string[] } }));
}

test('free memory allows more workers (scenario: Free memory allows more workers)', () => {
  const f = setup(1);
  for (const id of ['t1', 't2', 't3', 't4', 't5']) {
    f.controller.createTask(completeTaskInput(id));
  }
  f.controller.tick();
  const leasedAfterFirst = ['t1', 't2', 't3', 't4', 't5'].filter(
    (id) => f.store.getTask(id)?.status === 'leased',
  );
  assert.equal(leasedAfterFirst.length, 1);

  // Recommendation rises 1 -> 3: the next tick leases up to two more.
  f.setCapacity(3, ['free RAM (12288 MB free) allows 3 workers']);
  const result = f.controller.tick();
  assert.deepEqual([...result.leased].sort(), ['t2', 't3']);
  const leased = ['t1', 't2', 't3', 't4', 't5'].filter((id) => f.store.getTask(id)?.status === 'leased');
  assert.equal(leased.length, 3);

  const events = concurrencyEvents(f.store);
  assert.equal(events.length, 1);
  assert.equal(events[0]?.payload.from, 1);
  assert.equal(events[0]?.payload.to, 3);
  assert.ok((events[0]?.payload.reasons ?? []).some((r) => /free RAM/.test(r)));
  f.cleanup();
});

test('memory pressure stops new leases without killing workers (scenario: Memory pressure stops new leases without killing workers)', () => {
  const f = setup(3);
  for (const id of ['t1', 't2', 't3', 't4', 't5']) {
    f.controller.createTask(completeTaskInput(id));
  }
  f.controller.tick();
  assert.equal(['t1', 't2', 't3'].every((id) => f.store.getTask(id)?.status === 'leased'), true);

  // Recommendation drops to 1: no new lease, the three running continue.
  f.setCapacity(1, ['free RAM (2048 MB free) allows 1 worker']);
  f.controller.tick();
  for (const id of ['t1', 't2', 't3']) {
    assert.equal(f.store.getTask(id)?.status, 'leased', `${id} must keep running`);
    assert.ok(f.store.currentLease(id), `${id} lease must survive the shrink`);
  }
  assert.equal(f.store.getTask('t4')?.status, 'ready');
  assert.equal(f.store.getTask('t5')?.status, 'ready');

  const events = concurrencyEvents(f.store);
  assert.equal(events.length, 1);
  assert.equal(events[0]?.payload.from, 3);
  assert.equal(events[0]?.payload.to, 1);
  assert.ok((events[0]?.payload.reasons ?? []).some((r) => /free RAM/.test(r)), JSON.stringify(events));
  f.cleanup();
});

test('high CPU load holds the count at running (scenario: High CPU load holds the count)', () => {
  const f = setup(3);
  for (const id of ['t1', 't2', 't3', 't4']) {
    f.controller.createTask(completeTaskInput(id));
  }
  f.controller.tick();
  assert.equal(['t1', 't2', 't3'].every((id) => f.store.getTask(id)?.status === 'leased'), true);

  // load1/cpus >= 0.9: capacity() returns the running count, so no new lease.
  f.setCapacity(3, ['CPU load 7.20 on 8 CPUs (0.90 per CPU) is at or above 0.9; capped at 3 running attempt(s)']);
  f.controller.tick();
  assert.equal(f.store.getTask('t4')?.status, 'ready');
  const events = concurrencyEvents(f.store);
  // Value did not change (3 -> 3): no event. The cap reason is carried
  // by the recommendation itself (asserted in device.test.ts).
  assert.equal(events.length, 0);
  f.cleanup();
});

test('unchanged capacity records no event (design decision 3)', () => {
  const f = setup(2);
  f.controller.createTask(completeTaskInput('t1'));
  f.controller.createTask(completeTaskInput('t2'));
  f.controller.tick();
  f.controller.tick();
  assert.equal(concurrencyEvents(f.store).length, 0);
  f.cleanup();
});

test('capacity zero leases nothing but stops nothing (design decision 3)', () => {
  const f = setup(2);
  f.controller.createTask(completeTaskInput('t1'));
  f.controller.createTask(completeTaskInput('t2'));
  f.controller.createTask(completeTaskInput('t3'));
  f.controller.tick();
  assert.equal(f.store.getTask('t1')?.status, 'leased');

  f.setCapacity(0, ['free RAM unknown; falling back to 0 workers']);
  f.controller.tick();
  assert.equal(f.store.getTask('t1')?.status, 'leased');
  assert.equal(f.store.getTask('t3')?.status, 'ready');
  const events = concurrencyEvents(f.store);
  assert.equal(events.length, 1);
  assert.equal(events[0]?.payload.to, 0);
  f.cleanup();
});
