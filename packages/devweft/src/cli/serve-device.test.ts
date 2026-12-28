import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { loadConfig } from '../config/index.ts';
import { Platform } from '../platform/index.ts';
import type { DataRoots } from '../platform/index.ts';
import type { Candidate } from '../models/index.ts';
import { ServeHandler } from './serve.ts';
import { createLiveProbe, recommendWorkers } from '../device/index.ts';

// Minimal free worker (same shape as the controller test harness's
// freeWorkerCandidate; cli tests must not import past another module's
// index.ts, ADR-029).
function freeWorker(): Candidate {
  return {
    provider: 'acme',
    model: 'tool-1',
    entry: { cost: { input: 0, output: 0 }, tool_call: true, reasoning: true, limit: { context: 128000 } },
    listed: true,
    overlay: { access: 'api-key', trainsOnPrompts: false },
    account: { id: 'acct-1', signedIn: true },
  };
}

// M6-01 task 2.2 (serve wiring): `serve` passes a live probe to the
// controller's `capacity()`. The handler reads the effective `maxWorkers`
// cap from config; the machine readings come from the injected probe
// seam (the live `createLiveProbe` on the data root in production).

interface Fixture {
  home: string;
  roots: DataRoots;
  store: Store;
  handler: ServeHandler;
  setFreeRamMb(mb: number): void;
  setLoad1(load1: number): void;
  advanceClock(ms: number): void;
  cleanup(): void;
}

function setup(maxWorkers: number, freeRamMb: number, loadCap?: { windowMs: number }): Fixture {
  const home = mkdtempSync(join(tmpdir(), 'devweft-serve-device-'));
  const roots = Platform.paths({ home, env: {}, cwd: home });
  Platform.ensureRoots(roots);
  writeFileSync(
    join(roots.config, 'config.json'),
    JSON.stringify({ $schema: 'urn:devweft:schema:config:v1', maxWorkers }) + '\n',
    'utf8',
  );
  const store = openStore(join(roots.data, 'devweft.db'));
  const config = loadConfig({ userFile: join(roots.config, 'config.json') });
  let ram = freeRamMb;
  let load1 = 0.2;
  let clockMs = 0;
  const handler = new ServeHandler(store, config, 'cli', roots.data, roots.config, {
    deviceProbe: () => {
      const live = createLiveProbe(roots.data);
      return { ...live, freeRamMb: ram, cpus: 8, load1 };
    },
    // M9-07: fake clock + short window so sustained-load scenarios run in
    // milliseconds; without loadCap the production defaults apply.
    ...(loadCap ? { loadCap: { windowMs: loadCap.windowMs, now: () => clockMs } } : {}),
  }).withCandidates([freeWorker()]);
  handler.registerProject('p1');
  return {
    home,
    roots,
    store,
    handler,
    setFreeRamMb(mb: number) { ram = mb; },
    setLoad1(v: number) { load1 = v; },
    advanceClock(ms: number) { clockMs += ms; },
    cleanup() { store.close(); rmSync(home, { recursive: true, force: true }); },
  };
}

function concurrencyEvents(store: Store): Array<{ from?: number; to?: number; reasons?: string[] }> {
  return store
    .listEvents({})
    .filter((e) => e.kind === 'concurrency-changed')
    .map((e) => e.payload as { from?: number; to?: number; reasons?: string[] });
}

function taskInput(id: string) {
  return {
    id,
    projectId: 'p1',
    objective: 'Build the thing',
    acceptanceCriteria: 'Tests pass',
  };
}

test('serve capacity honours the maxWorkers config cap (design decision 3)', () => {
  // 16384 MB free, cap 1: exactly one lease despite ample RAM.
  const f = setup(1, 16384);
  try {
    f.handler.controllerForDispatch().createTask(taskInput('t1'));
    f.handler.controllerForDispatch().createTask(taskInput('t2'));
    f.handler.tick();
    assert.equal(f.store.getTask('t1')?.status, 'leased');
    assert.equal(f.store.getTask('t2')?.status, 'ready');
    assert.equal(f.store.currentLease('t2'), null);
  } finally { f.cleanup(); }
});

test('serve capacity follows live free RAM and records the change (scenario: Memory pressure stops new leases without killing workers)', () => {
  // Cap 4, 16384 MB free: recommendation 4 (cpus-1 bound applies too).
  const f = setup(4, 16384);
  try {
    const c = f.handler.controllerForDispatch();
    for (const id of ['t1', 't2', 't3', 't4']) c.createTask(taskInput(id));
    f.handler.tick();
    const leased1 = ['t1', 't2', 't3', 't4'].filter((id) => f.store.getTask(id)?.status === 'leased');
    assert.ok(leased1.length >= 2, `expected leases under ample RAM, got ${leased1.length}`);
    const running = leased1.length;

    // RAM collapses to 0 MB free: the shortfall below the reserve lowers the
    // recommendation below what runs. No new lease, the running workers keep
    // their leases, and the change event names RAM.
    f.setFreeRamMb(0);
    c.createTask(taskInput('t5'));
    f.handler.tick();
    for (const id of leased1) {
      assert.ok(f.store.currentLease(id), `${id} must keep its lease`);
    }
    assert.equal(f.store.getTask('t5')?.status, 'ready');
    const events = f.store.listEvents({}).filter((e) => e.kind === 'concurrency-changed');
    assert.equal(events.length, 1);
    const payload = events[0]?.payload as { from?: number; to?: number; reasons?: string[] };
    assert.ok((payload.to ?? Infinity) < running, JSON.stringify(payload));
    assert.ok((payload.reasons ?? []).some((r) => /free RAM/.test(r)), JSON.stringify(payload));
  } finally { f.cleanup(); }
});

test('recommendWorkers under the serve probe keeps the config cap (scenario: Ample RAM recommends the capped maximum)', () => {
  const rec = recommendWorkers({ maxWorkers: 4, freeRamMb: 16384, cpus: 8, load1: 0.5, running: 0 });
  assert.equal(rec.workers, 4);
  assert.ok(rec.reasons.some((r) => /cap/i.test(r)));
});

// M9-07 (#89): the serve capacity path feeds the hysteresis tracker, so a
// flapping probe load produces no events and never withholds the first
// slot; sustained high load engages the cap exactly once.
test('oscillating probe load produces no concurrency events and leasing proceeds (scenario: Oscillating load inside the window produces no cap change)', () => {
  const f = setup(2, 16384, { windowMs: 30_000 });
  try {
    const c = f.handler.controllerForDispatch();
    c.createTask(taskInput('t1'));
    c.createTask(taskInput('t2'));
    // Alternate 0.95 / 0.20 per CPU every tick — the pre-fix flap pattern.
    for (let i = 0; i < 8; i++) {
      f.setLoad1(i % 2 === 0 ? 7.6 : 1.6);
      f.advanceClock(2000);
      f.handler.tick();
    }
    assert.equal(concurrencyEvents(f.store).length, 0);
    assert.equal(f.store.getTask('t1')?.status, 'leased');
    assert.equal(f.store.getTask('t2')?.status, 'leased');
  } finally { f.cleanup(); }
});

test('sustained high load engages the cap once and still leases the first slot (scenarios: Sustained high load lowers the cap once; The cap never falls below one running attempt)', () => {
  const f = setup(2, 16384, { windowMs: 5_000 });
  try {
    const c = f.handler.controllerForDispatch();
    // 0.95 per CPU sustained with nothing running: below the window
    // nothing changes; at the window the tracker engages and exactly one
    // event records 2 -> 1 (the floored cap).
    f.setLoad1(7.6);
    f.handler.tick(); // window starts; baseline cap 2 recorded silently
    f.advanceClock(4_000);
    f.handler.tick();
    assert.equal(concurrencyEvents(f.store).length, 0);
    f.advanceClock(1_000);
    f.handler.tick();
    const events = concurrencyEvents(f.store);
    assert.equal(events.length, 1);
    assert.equal(events[0]?.from, 2);
    assert.equal(events[0]?.to, 1);
    assert.ok((events[0]?.reasons ?? []).some((r) => /load/i.test(r)), JSON.stringify(events[0]));

    // Dispatch never starved: the first slot still leases under the cap,
    // further parallel attempts wait, and no second event fires.
    for (const id of ['t1', 't2', 't3']) c.createTask(taskInput(id));
    f.handler.tick();
    assert.equal(f.store.getTask('t1')?.status, 'leased');
    assert.equal(f.store.getTask('t2')?.status, 'ready');
    assert.equal(concurrencyEvents(f.store).length, 1);
  } finally { f.cleanup(); }
});
