import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import { createController } from '../controller/index.ts';
import { createLogger } from '../log/index.ts';
import type { Checkout, CheckoutProvider } from '../checkout/index.ts';
import type { ExecutionBackend, ExecutionHandle, StopReason } from '../execution/index.ts';
import type { Candidate } from '../models/index.ts';
import { createServeDispatcher } from './serve.ts';

// M3-09 tasks 1.2/1.4 dispatcher half: fake backend + injected clock.
// A silent worker is stopped through the backend's whole-tree stop and its
// task becomes retryable with an `attempt-stalled` event; a worker that
// keeps producing output is left alone. No real processes, no network.

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

function freeCandidate(): Candidate {
  return {
    provider: 'acme', model: 'tool-1',
    entry: { cost: { input: 0, output: 0 }, tool_call: true, reasoning: true, limit: { context: 128000 } },
    listed: true,
    overlay: { access: 'api-key', trainsOnPrompts: false },
    account: { id: 'acct-1', signedIn: true },
  };
}

interface FakeHandle extends ExecutionHandle {
  emit(stream: 'stdout' | 'stderr', line: string): void;
  finish(code: number | null, reason: 'completed' | 'crashed' | 'killed'): void;
  completeViaMcp(): void;
}

function fakeHandle(taskId: string, attempt: number): FakeHandle {
  const listeners: Array<(stream: 'stdout' | 'stderr', line: string) => void> = [];
  let resolveExit: ((v: { code: number | null; signal: string | null; reason: 'completed' | 'crashed' | 'killed'; stopReason?: StopReason; level: 'L0' }) => void) | undefined;
  const exit = new Promise<{ code: number | null; signal: string | null; reason: 'completed' | 'crashed' | 'killed'; stopReason?: StopReason; level: 'L0' }>((res) => { resolveExit = res; });
  let resolveTaskComplete: ((v: boolean) => void) | undefined;
  const taskComplete = new Promise<boolean>((r) => { resolveTaskComplete = r; });
  let resolveCheckpoints: ((v: number) => void) | undefined;
  const checkpoints = new Promise<number>((r) => { resolveCheckpoints = r; });
  return {
    pid: 4242,
    level: 'L0',
    label: `fake/${taskId}`,
    taskId,
    attempt,
    exit,
    onOutput(cb) { listeners.push(cb); },
    taskComplete,
    checkpoints,
    emit(stream, line) { for (const cb of listeners) cb(stream, line); },
    finish(code, reason) {
      resolveTaskComplete?.(false);
      resolveCheckpoints?.(0);
      resolveExit?.({ code, signal: null, reason, level: 'L0' });
    },
    // Mirror the process adapter: the worker invoked MCP `task_complete`,
    // the controller already applied running -> awaiting-review, and the
    // adapter then observed it. The dispatcher must not move the task again.
    completeViaMcp() { resolveTaskComplete?.(true); },
  };
}

const startPrompts: Array<string | undefined> = [];

function fakeBackend(controller: ReturnType<typeof createController>, handles: FakeHandle[], stops: Array<{ taskId: string; reason: StopReason }>): ExecutionBackend {
  return {
    start(input) {
      startPrompts.push(input.prompt);
      // Mirror the real adapter: the fenced lease gate marks the task
      // running before the worker starts (execution/index.ts step 3).
      controller.markRunning(input.taskId, input.lease.owner, input.lease.token);
      const h = fakeHandle(input.taskId, controller.getTask(input.taskId)?.attempt ?? 1);
      handles.push(h);
      return Promise.resolve(h);
    },
    stop(handle, reason) {
      stops.push({ taskId: handle.taskId, reason });
      const h = handles.find((x) => x === handle);
      h?.finish(null, 'killed');
      return Promise.resolve();
    },
    versionCheck() {
      return Promise.resolve({ definitionId: 'opencode', foundVersion: '2.4.4', inRange: true, available: true, detail: '' });
    },
    definitions() {
      return [{
        id: 'opencode', command: 'opencode',
        buildArgs: ({ model, title, prompt }) => ['run', '--model', model, '--title', title, prompt],
        versionArgs: ['--version'], versionOutput: (o) => (/(\d+\.\d+\.\d+)/.exec(o)?.[1] ?? null),
        testedRange: '>=2.4.0 <2.5.0',
      }];
    },
  };
}

function setup(opts: { stallMinutes?: number; maxAttempts?: number; leaseTtlMs?: number } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'dw-m309-'));
  dirs.push(dir);
  let now = 1_700_000_000_000;
  const store = openStore(join(dir, 'store.db'), { now: () => now });
  const controller = createController(store, {
    now: () => now,
    candidates: [freeCandidate()],
    projects: [{ id: 'p1', trainingConsent: true }],
    maxAttempts: opts.maxAttempts ?? 3,
    leaseTtlMs: opts.leaseTtlMs ?? 60 * 60_000, // keep lease expiry out of the stall window
  });
  const handles: FakeHandle[] = [];
  const stops: Array<{ taskId: string; reason: StopReason }> = [];
  const checkoutProvider: CheckoutProvider = {
    create(input) {
      const co: Checkout = {
        path: join(dir, 'checkouts', input.projectId, input.taskId),
        branch: `task/${input.taskId}`,
        repositoryPath: input.repositoryPath,
        objectsPath: join(dir, 'repo', '.git', 'objects'),
        writablePaths: [],
        readOnlyPaths: [],
      };
      return Promise.resolve(co);
    },
    remove() { return Promise.resolve(); },
  };
  const logger = createLogger({ filePath: join(dir, 'logs', 'controller.jsonl'), tasksRoot: join(dir, 'logs', 'tasks') });
  const dispatcher = createServeDispatcher({
    store, controller, logger,
    checkoutsRoot: join(dir, 'checkouts'),
    runtimeRoot: join(dir, 'runtime'),
    candidates: [freeCandidate()],
    repositories: { p1: join(dir, 'repo') },
    checkoutProvider,
    backend: fakeBackend(controller, handles, stops),
    now: () => now,
    stallMinutes: opts.stallMinutes ?? 1,
    parentEnv: {},
  });
  return {
    dir, store, controller, dispatcher, handles, stops,
    advance(ms: number) { now += ms; },
    now: () => now,
  };
}

test('silent worker is stopped (scenario: Silent worker is stopped)', async () => {
  const s = setup({ stallMinutes: 1 });
  try {
    s.controller.createTask({ id: 't1', projectId: 'p1', objective: 'Build', acceptanceCriteria: 'Pass' });
    s.controller.tick(); // promote + lease
    // dispatchLeased waits for attempt exits; the fake worker stays silent
    // and running, so drive it in the background and tick the stall check
    // via reconcileAndTick.
    const pending = s.dispatcher.dispatchLeased();
    pending.catch(() => {});
    // Let the launch settle (checkout + start are microtasks/short IO).
    await new Promise((r) => setImmediate(r));
    await new Promise((r) => setImmediate(r));
    const lease = s.store.currentLease('t1');
    assert.ok(lease, 'task leased');
    assert.equal(s.store.getTask('t1')?.status, 'running', 'worker started and marked running');

    s.advance(61_000); // beyond the 1-minute stall threshold, no output
    await s.dispatcher.reconcileAndTick();

    assert.equal(s.stops.length, 1, 'backend whole-tree stop issued once');
    assert.equal(s.stops[0]?.reason, 'operator-stop');
    const stalled = s.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'attempt-stalled');
    assert.equal(stalled.length, 1, 'attempt-stalled recorded');
    const payload = stalled[0]?.payload as { idleMs?: number; attempt?: number };
    assert.ok(typeof payload.idleMs === 'number' && payload.idleMs > 60_000, `idleMs recorded (${payload.idleMs})`);
    assert.equal(payload.attempt, 1);
    assert.equal(s.store.getTask('t1')?.status, 'retryable', 'stalled task is retryable, attempt consumed');

    // The supervision view lists the stalled attempt with task/idle/reason.
    const view = s.dispatcher.supervisionView();
    const recent = view.recent.find((r) => r.kind === 'attempt-stalled');
    assert.ok(recent, 'view lists the stalled attempt');
    assert.equal(recent.taskId, 't1');
    assert.equal(recent.reason, 'stalled');

    await pending.catch(() => {});
    await s.dispatcher.shutdown();
  } finally { s.store.close(); }
});

test('active worker is left alone (scenario: Active worker is left alone)', async () => {
  const s = setup({ stallMinutes: 1 });
  try {
    s.controller.createTask({ id: 't1', projectId: 'p1', objective: 'Build', acceptanceCriteria: 'Pass' });
    s.controller.tick();
    const pending = s.dispatcher.dispatchLeased();
    pending.catch(() => {});
    await new Promise((r) => setImmediate(r));
    await new Promise((r) => setImmediate(r));
    assert.equal(s.store.getTask('t1')?.status, 'running');
    const handle = s.handles[0];
    assert.ok(handle, 'fake worker launched');

    // Worker keeps producing output well past the threshold in wall-clock
    // terms: each chunk refreshes lastActivityAt, so it is never idle
    // longer than stallMinutes at a check.
    s.advance(50_000);
    handle.emit('stdout', 'working…');
    await s.dispatcher.reconcileAndTick();
    assert.equal(s.stops.length, 0, 'active worker not stopped');

    s.advance(50_000);
    handle.emit('stderr', 'still working…');
    await s.dispatcher.reconcileAndTick();
    assert.equal(s.stops.length, 0, 'worker with recent output is left alone');
    assert.equal(s.store.getTask('t1')?.status, 'running');
    assert.equal(s.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'attempt-stalled').length, 0);

    handle.finish(0, 'completed');
    await pending.catch(() => {});
    await s.dispatcher.shutdown();
  } finally { s.store.close(); }
});

test('checkpoint activity refreshes lastActivityAt so the worker is not stalled', async () => {
  const s = setup({ stallMinutes: 1 });
  try {
    s.controller.createTask({ id: 't1', projectId: 'p1', objective: 'Build', acceptanceCriteria: 'Pass' });
    s.controller.tick();
    const pending = s.dispatcher.dispatchLeased();
    pending.catch(() => {});
    await new Promise((r) => setImmediate(r));
    await new Promise((r) => setImmediate(r));
    const lease = s.store.currentLease('t1');
    assert.ok(lease);
    assert.equal(s.store.getTask('t1')?.status, 'running');

    s.advance(50_000);
    s.dispatcher.noteActivity('t1', lease.token);
    s.advance(50_000);
    await s.dispatcher.reconcileAndTick();
    assert.equal(s.stops.length, 0, 'checkpoint/MCP activity counts: not stalled');

    const handle = s.handles[0];
    handle?.finish(0, 'completed');
    await pending.catch(() => {});
    await s.dispatcher.shutdown();
  } finally { s.store.close(); }
});

// M8-05 correction 2 (#79): a worker that exits 0 without calling
// task_complete must give exactly one launch per attempt: the exit moves
// running -> retryable and releases the lease, so the next launch is a NEW
// lease (attempt 2, new token) — never a same-token relaunch loop. When
// the retry budget is spent the task fails terminally (one escalation).
test('clean exit without a completion report is worker loss: one launch per attempt, new token next attempt (scenario: Clean exit without completion report is worker loss)', async () => {
  const s = setup({ maxAttempts: 2 });
  try {
    s.controller.createTask({ id: 't1', projectId: 'p1', objective: 'Build', acceptanceCriteria: 'Pass' });
    s.controller.tick();
    const firstLease = s.store.currentLease('t1');
    assert.ok(firstLease, 'attempt 1 leased');

    // Attempt 1: launches, exits cleanly with NO MCP report.
    const p1 = s.dispatcher.dispatchLeased();
    p1.catch(() => {});
    await new Promise((r) => setImmediate(r));
    await new Promise((r) => setImmediate(r));
    const h1 = s.handles[0];
    assert.ok(h1, 'attempt 1 worker launched');
    assert.equal(s.store.getTask('t1')?.status, 'running');
    h1.finish(0, 'completed');
    await p1.catch(() => {});
    // The exit handler applies the fenced transition synchronously enough
    // that a following tick reads retryable, never a live dead attempt.
    assert.equal(s.store.getTask('t1')?.status, 'retryable', 'silent clean exit is worker loss, not a relaunch');
    assert.equal(s.store.currentLease('t1'), null, 'lease released at exit');
    const loss = s.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'transition' && e.taskId === 't1' && (e.payload as { to?: string }).to === 'retryable');
    assert.equal(loss.length, 1);
    assert.equal((loss[0]?.payload as { reason?: string } | undefined)?.reason, 'exited-without-report');

    // Next ticks: the exit hold gives one tick of spacing (the existing
    // backoff, same as the expiry sweep), then a NEW lease (attempt 2,
    // strictly higher token) and exactly one more launch — bounded by
    // the retry budget, never a loop.
    s.controller.tick();
    assert.equal(s.store.getTask('t1')?.status, 'retryable', 'one tick of spacing before re-lease (existing backoff)');
    s.controller.tick();
    assert.equal(s.store.getTask('t1')?.status, 'leased');
    const secondLease = s.store.currentLease('t1');
    assert.ok(secondLease, 'attempt 2 leased');
    assert.ok(secondLease.token > firstLease.token, `new attempt carries a new token (${secondLease.token} > ${firstLease.token})`);
    assert.equal(s.store.getTask('t1')?.attempt, 2);

    const p2 = s.dispatcher.dispatchLeased();
    p2.catch(() => {});
    await new Promise((r) => setImmediate(r));
    await new Promise((r) => setImmediate(r));
    const h2 = s.handles[1];
    assert.ok(h2, 'attempt 2 worker launched');
    assert.equal(s.handles.length, 2, 'exactly one launch per attempt');
    h2.finish(0, 'completed');
    await p2.catch(() => {});
    assert.equal(s.store.getTask('t1')?.status, 'retryable');

    // Budget spent: the next tick fails the task terminally, once.
    s.controller.tick();
    assert.equal(s.store.getTask('t1')?.status, 'failed', 'retryable -> failed when retries are exhausted');
    s.controller.tick();
    s.controller.tick();
    assert.equal(s.handles.length, 2, 'no further launches after the budget is spent (no loop)');
    const launched = s.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'attempt-launched' && e.taskId === 't1');
    assert.equal(launched.length, 2, 'exactly one attempt-launched per attempt');
    const escalated = s.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'supervision.escalated' && e.taskId === 't1');
    assert.equal(escalated.length, 1, 'one escalation for the exhausted task');
    await s.dispatcher.shutdown();
  } finally { s.store.close(); }
});

test('completed exit after an MCP task_complete reaches awaiting-review with no relaunch (scenario: Clean task_complete exit queues review)', async () => {
  const s = setup({});
  try {
    s.controller.createTask({ id: 't1', projectId: 'p1', objective: 'Build', acceptanceCriteria: 'Pass' });
    s.controller.tick();
    const lease = s.store.currentLease('t1');
    assert.ok(lease);

    const pending = s.dispatcher.dispatchLeased();
    pending.catch(() => {});
    await new Promise((r) => setImmediate(r));
    await new Promise((r) => setImmediate(r));
    const handle = s.handles[0];
    assert.ok(handle, 'worker launched');
    // The worker invoked MCP task_complete: the controller applied the
    // transition at call time; the adapter observed it (taskComplete true).
    s.controller.completeTask('t1', lease.owner, lease.token);
    handle.completeViaMcp();
    handle.finish(0, 'completed');
    await pending.catch(() => {});

    assert.equal(s.store.getTask('t1')?.status, 'awaiting-review', 'task_complete state stands');
    const retryableMoves = s.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'transition' && e.taskId === 't1' && (e.payload as { to?: string }).to === 'retryable');
    assert.equal(retryableMoves.length, 0, 'exit handler adds no second transition');
    // No relaunch: subsequent ticks dispatch nothing for this task.
    s.controller.tick();
    const again = await s.dispatcher.dispatchLeased();
    assert.equal(again.length, 0, 'nothing re-dispatched');
    assert.equal(s.handles.length, 1, 'exactly one launch');
    await s.dispatcher.shutdown();
  } finally { s.store.close(); }
});

test('crashed exit moves running to retryable and releases the lease (scenario: Unexpected crash is worker loss)', async () => {
  const s = setup({});
  try {
    s.controller.createTask({ id: 't1', projectId: 'p1', objective: 'Build', acceptanceCriteria: 'Pass' });
    s.controller.tick();

    const pending = s.dispatcher.dispatchLeased();
    pending.catch(() => {});
    await new Promise((r) => setImmediate(r));
    await new Promise((r) => setImmediate(r));
    const handle = s.handles[0];
    assert.ok(handle, 'worker launched');
    handle.finish(1, 'crashed');
    await pending.catch(() => {});

    assert.equal(s.store.getTask('t1')?.status, 'retryable');
    assert.equal(s.store.currentLease('t1'), null, 'lease released at exit');
    const exited = s.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'attempt-exited' && e.taskId === 't1');
    assert.equal(exited.length, 1, 'existing attempt-exited evidence kept');
    assert.equal((exited[0]?.payload as { reason?: string } | undefined)?.reason, 'crashed');
    const loss = s.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'transition' && e.taskId === 't1' && (e.payload as { to?: string }).to === 'retryable');
    assert.equal(loss.length, 1);
    assert.equal((loss[0]?.payload as { reason?: string } | undefined)?.reason, 'worker-loss');
    await s.dispatcher.shutdown();
  } finally { s.store.close(); }
});

test('stalled final attempt escalates once (scenario: Repeated crashes escalate once, stall path)', async () => {
  const s = setup({ stallMinutes: 1, maxAttempts: 1 });
  try {
    s.controller.createTask({ id: 't1', projectId: 'p1', objective: 'Build', acceptanceCriteria: 'Pass' });
    s.controller.tick();
    const pending = s.dispatcher.dispatchLeased();
    pending.catch(() => {});
    await new Promise((r) => setImmediate(r));
    await new Promise((r) => setImmediate(r));
    assert.equal(s.store.getTask('t1')?.status, 'running');

    s.advance(61_000);
    await s.dispatcher.reconcileAndTick(); // stall -> retryable
    await s.dispatcher.reconcileAndTick(); // tick phase 3: budget used -> failed + escalation

    assert.equal(s.store.getTask('t1')?.status, 'failed');
    const escalated = s.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'supervision.escalated' && e.taskId === 't1');
    assert.equal(escalated.length, 1, 'one escalation for the stall-exhausted failure');

    await pending.catch(() => {});
    await s.dispatcher.shutdown();
  } finally { s.store.close(); }
});

test('a live worker keeps its lease past the lease lifetime (scenario: Live attempt renews its lease)', async () => {
  const s = setup({ stallMinutes: 15, leaseTtlMs: 60_000 });
  try {
    s.controller.createTask({ id: 't1', projectId: 'p1', objective: 'Build', acceptanceCriteria: 'Pass' });
    s.controller.tick();
    const pending = s.dispatcher.dispatchLeased();
    pending.catch(() => {});
    await new Promise((r) => setImmediate(r));
    await new Promise((r) => setImmediate(r));
    assert.equal(s.store.getTask('t1')?.status, 'running');
    const handle = s.handles[0];
    assert.ok(handle, 'fake worker launched');
    // Three ticks 40 s apart: 120 s in total, twice the 60 s lease lifetime.
    for (let i = 0; i < 3; i++) {
      s.advance(40_000);
      handle.emit('stdout', 'working…');
      await s.dispatcher.reconcileAndTick();
    }
    const status = s.store.getTask('t1')?.status;
    const expiries = s.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'transition' && (e.payload as { reason?: string }).reason === 'lease-expiry').length;
    const launches = s.handles.length;
    for (const h of s.handles) h.finish(0, 'completed');
    await pending.catch(() => {});
    await s.dispatcher.shutdown();
    assert.equal(status, 'running', 'still running under the first lease');
    assert.equal(expiries, 0, 'no lease-expiry while the worker is live');
    assert.equal(launches, 1, 'no second agent launched');
  } finally { s.store.close(); }
});

test('the real serve tick loop supervises live attempts before each scheduler tick (scenario: Live attempt renews its lease)', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('./serve.ts', import.meta.url), 'utf8');
  const loop = src.slice(src.indexOf('const timer = setInterval('), src.indexOf('}, tickMs);'));
  const supervise = loop.indexOf('dispatcher.supervise()');
  assert.ok(supervise > 0, 'tick loop calls dispatcher.supervise()');
  assert.ok(supervise < loop.indexOf('activeHandler.tick()'), 'supervise runs before the expiry sweep');
});

test('the worker prompt carries the task contract (R-C02)', async () => {
  const s = setup();
  try {
    startPrompts.length = 0;
    s.controller.createTask({ id: 't1', projectId: 'p1', objective: 'Create divide.js exporting divide(a, b)', acceptanceCriteria: 'npm test passes with a divide test', scopeOut: 'Do not touch math.js' });
    s.controller.tick();
    const pending = s.dispatcher.dispatchLeased();
    pending.catch(() => {});
    await new Promise((r) => setImmediate(r));
    await new Promise((r) => setImmediate(r));
    for (const h of s.handles) h.finish(0, 'completed');
    await pending.catch(() => {});
    await s.dispatcher.shutdown();
    const prompt = startPrompts[0] ?? '';
    assert.match(prompt, /Create divide\.js exporting divide\(a, b\)/, prompt);
    assert.match(prompt, /npm test passes with a divide test/, prompt);
    assert.match(prompt, /Do not touch math\.js/, prompt);
    assert.match(prompt, /task_complete/, prompt);
  } finally { s.store.close(); }
});
