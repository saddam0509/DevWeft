import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { candidatesFromConfig, createServeDispatcher, mergeOverlayCandidates, removeOwnedDiscoveryFiles } from './serve.ts';
import type { ServeDispatcherOptions } from './serve.ts';
import { loadConfig, setConfigValue } from '../config/index.ts';
import { eligible, priceClass } from '../models/index.ts';
import type { Candidate, EligibilityContext } from '../models/index.ts';
import { Platform } from '../platform/index.ts';
import { openStore } from '../store/index.ts';
import { createController } from '../controller/index.ts';
import { createLogger } from '../log/index.ts';
import type { ExecutionBackend, ExecutionHandle, StartInput } from '../execution/index.ts';
import { defaultRolesConfig } from '../roles/index.ts';
import type { RolesConfig } from '../roles/index.ts';

const REPO_ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)), '../../../..');
const MAIN = join(REPO_ROOT, 'packages/devweft/src/main.ts');

function tempHome(): string {
  return mkdtempSync(join(tmpdir(), 'devweft-serve-'));
}

// Fix A (ADR-021/038): an `allowedRunners` identifier alone must not be
// assigned invented free/local prices, listing or capabilities.
test('Fix A: configured runner identifiers get no invented price, listing or capabilities', () => {
  const home = tempHome();
  try {
    const roots = Platform.paths({ home });
    mkdirSync(roots.config, { recursive: true });
    const userFile = join(roots.config, 'config.json');
    setConfigValue(userFile, 'allowedRunners', ['acme/reasoning-model', 'local/llama', 'not-a-runner']);
    const config = loadConfig({ userFile });

    const candidates = candidatesFromConfig(config);
    assert.equal(candidates.length, 2, 'only well-formed provider/model keys become candidates');
    assert.deepEqual(
      candidates.map((c) => `${c.provider}/${c.model}`),
      ['acme/reasoning-model', 'local/llama'],
    );
    for (const candidate of candidates) {
      assert.deepEqual(candidate.entry, {}, 'no invented catalogue entry');
      assert.equal(candidate.listed, false, 'an identifier alone is not a listing');
      assert.equal(candidate.overlay, undefined, 'no invented access overlay');
      assert.equal(priceClass(candidate.entry, undefined), 'unknown', 'no invented free/local price');
    }

    const ctx: EligibilityContext = {
      role: 'worker',
      minContext: 0,
      now: 0,
      policy: { spend: 'free-only', approvedUnknown: new Set<string>() },
      project: { trainingConsent: false },
    };
    for (const candidate of candidates) {
      const result = eligible(candidate, ctx);
      assert.equal(result.eligible, false, 'unknown configured runner is not leased (ADR-021)');
      assert.ok(result.reasons.includes('access-unverified'), 'unverified: no invented access');
      assert.ok(result.reasons.includes('not-listed'), 'unlisted: no invented listing');
      assert.ok(result.reasons.includes('spend-unknown'), 'price unknown, never invented free');
    }
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

// Fix B (ADR-017): old shutdown must preserve both replacement discovery
// files; the owning-instance (pid) check in livedata.json is reused.
test('Fix B: old shutdown preserves replacement discovery files; owned files are removed', () => {
  const home = tempHome();
  try {
    const roots = Platform.paths({ home });
    mkdirSync(roots.data, { recursive: true });
    const livePath = join(roots.data, 'livedata.json');
    const uiPath = join(roots.data, 'ui-url.txt');
    const replacementPid = 424242;

    // Replacement instance wrote discovery after a fast restart.
    writeFileSync(livePath, JSON.stringify({ port: 9999, pid: replacementPid }) + '\n');
    writeFileSync(uiPath, 'http://127.0.0.1:9999/ui?t=replacement\n');

    // The old instance (different pid) shuts down: both files preserved.
    removeOwnedDiscoveryFiles(roots.data, replacementPid + 1);
    assert.equal(existsSync(livePath), true, 'livedata.json preserved for the replacement');
    assert.equal(existsSync(uiPath), true, 'ui-url.txt preserved for the replacement');
    assert.equal(JSON.parse(readFileSync(livePath, 'utf8')).pid, replacementPid);

    // The owning instance shuts down: both files removed.
    removeOwnedDiscoveryFiles(roots.data, replacementPid);
    assert.equal(existsSync(livePath), false, 'owned livedata.json removed');
    assert.equal(existsSync(uiPath), false, 'owned ui-url.txt removed');

    // Missing live data: nothing to remove, no throw.
    removeOwnedDiscoveryFiles(roots.data, replacementPid);
    assert.equal(existsSync(uiPath), false);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

// Fix A end-to-end (ADR-021/038): with only an unknown configured runner, a
// planned task promotes to `ready` under the serve tick but is never leased.
test('Fix A end-to-end: unknown configured runner stays ready without a lease', async () => {
  const home = tempHome();
  const roots = Platform.paths({ home });
  mkdirSync(roots.config, { recursive: true });
  setConfigValue(join(roots.config, 'config.json'), 'allowedRunners', ['acme/reasoning-model']);

  // R-U03b review #4: a linked `--change` create refuses without a
  // registered repository path — seed `p1` against a scratch repo in the
  // home before serve opens the store (serve seeds its registry from
  // stored rows at startup).
  {
    const repo = join(home, 'p1-repo');
    mkdirSync(repo, { recursive: true });
    const init = spawnSync('git', ['-C', repo, 'init', '-q', '-b', 'main'], { encoding: 'utf8' });
    assert.equal(init.status, 0, init.stderr);
    writeFileSync(join(repo, 'README.md'), 'test project\n');
    assert.equal(spawnSync('git', ['-C', repo, 'add', '.'], { encoding: 'utf8' }).status, 0);
    const commit = spawnSync('git', ['-C', repo, 'commit', '-q', '-m', 'init', '--author=Test <test@localhost>'], { encoding: 'utf8' });
    assert.equal(commit.status, 0, commit.stderr);
    mkdirSync(roots.data, { recursive: true });
    const seeded = openStore(join(roots.data, 'devweft.db'));
    try {
      seeded.addProject({ id: 'p1', repositoryPath: repo, targetBranch: 'main' });
    } finally {
      seeded.close();
    }
  }

  const child: ChildProcess = spawn(process.execPath, [MAIN, 'serve'], {
    cwd: REPO_ROOT,
    env: { ...process.env, DEVWEFT_HOME: home },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let out = '';
  child.stdout?.on('data', (c: Buffer) => { out += c.toString('utf8'); });
  try {
    const livePath = join(roots.data, 'livedata.json');
    const deadline = Date.now() + 15000;
    let port = 0;
    while (Date.now() < deadline) {
      if (existsSync(livePath)) {
        try {
          port = (JSON.parse(readFileSync(livePath, 'utf8')) as { port: number }).port;
        } catch { /* serve still writing */ }
      }
      if (port > 0) break;
      await new Promise((r) => setTimeout(r, 50));
    }
    assert.ok(port > 0, `serve did not publish livedata.json: ${out}`);

    const plan = spawn(process.execPath, [MAIN, 'task', 'plan', '--project', 'p1', '--id', 't1', '--change', 'openspec-sync', '--objective', 'Do the thing', '--acceptance', 'It works'], {
      cwd: REPO_ROOT,
      env: { ...process.env, DEVWEFT_HOME: home },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const planCode = await new Promise<number>((resolvePromise) => {
      plan.on('close', (code) => resolvePromise(code ?? -1));
    });
    assert.equal(planCode, 0, 'task plan succeeds');

    // The scheduler tick promotes draft -> ready but must not lease: the
    // configured runner is unverified, so the task stays ready.
    const deadline2 = Date.now() + 10000;
    let status = '';
    while (Date.now() < deadline2) {
      const got = spawn(process.execPath, [MAIN, 'task', 'status', 't1'], {
        cwd: REPO_ROOT,
        env: { ...process.env, DEVWEFT_HOME: home },
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      let statusOut = '';
      got.stdout?.on('data', (c: Buffer) => { statusOut += c.toString('utf8'); });
      await new Promise<void>((resolvePromise) => got.on('close', () => resolvePromise()));
      status = statusOut;
      if (status.includes('ready') && !status.includes('leased')) break;
      await new Promise((r) => setTimeout(r, 200));
    }
    assert.match(status, /ready/, 'task promotes to ready under config-only candidates');
    assert.doesNotMatch(status, /leased/, 'unknown runner is never leased (ADR-021)');

    // Protected-merge approval is unavailable in M1 (ADR-028): any body —
    // including {"human":true} — gets 501, the task is unchanged, and a
    // `transition-refused` event records the refusal.
    const token = readFileSync(join(roots.config, 'api-token'), 'utf8').trim();
    for (const body of [{}, { human: true }, { human: false }]) {
      const res = await fetch(`http://127.0.0.1:${port}/v1/tasks/t1/approve-merge`, {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', host: `127.0.0.1:${port}` },
        body: JSON.stringify(body),
      });
      assert.equal(res.status, 501, `body ${JSON.stringify(body)}`);
      const envelope = await res.json() as { error?: { code?: string; message?: string } };
      assert.equal(envelope.error?.code, 'protected-approval-unavailable');
      assert.match(envelope.error?.message ?? '', /Protected-branch merges are approved and performed by the owner with git \(ADR-028\)/);
    }

    const afterApprove = spawn(process.execPath, [MAIN, 'task', 'status', 't1'], {
      cwd: REPO_ROOT,
      env: { ...process.env, DEVWEFT_HOME: home },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let afterOut = '';
    afterApprove.stdout?.on('data', (c: Buffer) => { afterOut += c.toString('utf8'); });
    await new Promise<void>((resolvePromise) => afterApprove.on('close', () => resolvePromise()));
    assert.match(afterOut, /ready/, 'task unchanged after refused approve-merge');
    assert.doesNotMatch(afterOut, /approved-merge/, 'no approval was recorded');

    // `/v1/events` is a live SSE stream: read bounded chunks, then abort —
    // never await the full body (it only ends when the client disconnects).
    const controller = new AbortController();
    const eventsRes = await fetch(`http://127.0.0.1:${port}/v1/events`, {
      headers: { authorization: `Bearer ${token}`, host: `127.0.0.1:${port}` },
      signal: controller.signal,
    });
    assert.equal(eventsRes.status, 200);
    const reader = eventsRes.body?.getReader();
    assert.ok(reader, 'events stream has a reader');
    let eventsText = '';
    const readDeadline = Date.now() + 10000;
    while (Date.now() < readDeadline && !/protected-approval-unavailable/.test(eventsText)) {
      const { done, value } = await reader.read();
      if (done) break;
      eventsText += new TextDecoder().decode(value);
    }
    controller.abort();
    assert.match(eventsText, /transition-refused/, 'refusal recorded as an event');
    assert.match(eventsText, /protected-approval-unavailable/);
    // R-B07: the refusal event carries the attempted transition's from/to
    // (current status → approved-merge) like every controller refusal, so
    // renderers never have to fabricate `? → ?`.
    assert.match(eventsText, /"from"\s*:\s*"ready"/, 'refusal carries the current status as from');
    assert.match(eventsText, /"to"\s*:\s*"approved-merge"/, 'refusal carries the attempted approved-merge as to');
  } finally {
    child.kill('SIGTERM');
    await new Promise<void>((resolvePromise) => {
      const timer = setTimeout(() => { child.kill('SIGKILL'); resolvePromise(); }, 5000);
      child.on('close', () => { clearTimeout(timer); resolvePromise(); });
    });
    rmSync(home, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// ops-continuous-scheduler-reliability task 5.1: per-task dispatch isolation.
// A throwing launch records `attempt-refused` for that task and the loop
// continues; a `running` task with no live attempt is refused the same way;
// a blocked coder chain refuses only its launches naming the role.
// ---------------------------------------------------------------------------

function fakeCandidate(model: string, over: Partial<Candidate> = {}): Candidate {
  return {
    provider: 'fakeprov',
    model,
    entry: { cost: { input: 0, output: 0 }, tool_call: true, reasoning: true, limit: { context: 128000 } },
    listed: true,
    overlay: { access: 'api-key', trainsOnPrompts: false },
    account: { id: 'acct-a', signedIn: true },
    ...over,
  };
}

type TestExecutionHandle = ExecutionHandle & { __complete: () => void };

function handleFor(input: StartInput): TestExecutionHandle {
  let exitResolve!: (exit: { code: number | null; signal: string | null; reason: 'completed'; level: 'L0' }) => void;
  const exit = new Promise<{ code: number | null; signal: string | null; reason: 'completed'; level: 'L0' }>((res) => { exitResolve = res; });
  return {
    pid: process.pid,
    level: 'L0',
    label: `fake-${input.taskId}`,
    taskId: input.taskId,
    attempt: 1,
    exit,
    onOutput: () => undefined,
    taskComplete: Promise.resolve(false),
    checkpoints: Promise.resolve(0),
    // Test-only hook: resolve the exit promise once the dispatcher has
    // recorded launch evidence (dispatchLeased awaits the exit).
    __complete: () => exitResolve({ code: 0, signal: null, reason: 'completed', level: 'L0' }),
  };
}

test('serve dispatch isolation: throwing launch refuses per-task and siblings still launch (task 5.1)', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'dw-dispatch-iso-'));
  const store = openStore(join(dir, 'store.db'));
  const candidates = [fakeCandidate('m1'), fakeCandidate('m2')];
  const controller = createController(store, {
    candidates,
    projects: [{ id: 'p1', trainingConsent: true }],
  });
  const logger = createLogger({ filePath: join(dir, 'logs', 'controller.jsonl'), tasksRoot: join(dir, 'logs', 'tasks') });
  const started: string[] = [];
  const handles = new Map<string, TestExecutionHandle>();
  const backend: ExecutionBackend = {
    async start(input) {
      started.push(input.taskId);
      if (input.taskId === 'bad') throw new Error('sandbox exploded for bad');
      const handle = handleFor(input);
      handles.set(input.taskId, handle);
      // Resolve the exit after the dispatcher's launch bookkeeping lands.
      setTimeout(() => handle.__complete(), 10);
      return handle;
    },
    async stop() { /* already exited */ },
    async versionCheck() {
      return { definitionId: 'opencode', foundVersion: '2.4.4', inRange: true, available: true, detail: '' };
    },
    definitions() {
      return [{ id: 'opencode', command: 'fake', buildArgs: () => [], versionArgs: ['--version'], versionOutput: (o) => (/(\d+\.\d+\.\d+)/.exec(o)?.[1] ?? null), testedRange: '>=2.4.0 <2.5.0' }];
    },
  };
  const opts: ServeDispatcherOptions = {
    store, controller, logger,
    checkoutsRoot: join(dir, 'checkouts'),
    runtimeRoot: join(dir, 'runtime'),
    candidates,
    repositories: { p1: join(dir, 'repo') },
    backend,
    checkoutProvider: {
      async create(input) {
        return {
          path: join(input.checkoutsRoot, input.projectId, input.taskId),
          branch: `task/${input.taskId}-x`,
          repositoryPath: input.repositoryPath,
          objectsPath: join(input.repositoryPath, '.git', 'objects'),
          writablePaths: [],
          readOnlyPaths: [],
        };
      },
      async remove() { /* no-op */ },
    },
  };
  const dispatcher = createServeDispatcher(opts);
  try {
    controller.createTask({ id: 'bad', projectId: 'p1', objective: 'o', acceptanceCriteria: 'a' });
    controller.createTask({ id: 'good', projectId: 'p1', objective: 'o', acceptanceCriteria: 'a' });
    controller.tick(); // leases both (id order: bad, good)
    assert.ok(store.currentLease('bad'));
    assert.ok(store.currentLease('good'));
    // A third task is running with a live lease but no dispatcher attempt:
    // the running-without-live-attempt refusal must also be per-task.
    controller.createTask({ id: 'stuck', projectId: 'p1', objective: 'o', acceptanceCriteria: 'a' });
    controller.tick();
    const stuckLease = store.currentLease('stuck');
    assert.ok(stuckLease);
    controller.markRunning('stuck', stuckLease.owner, stuckLease.token);

    const results = await dispatcher.dispatchLeased();
    const byTask = new Map(results.map((r) => [r.taskId, r]));
    assert.equal(byTask.get('bad')?.outcome, 'refused');
    assert.match(byTask.get('bad')?.reason ?? '', /sandbox exploded for bad/);
    assert.equal(byTask.get('good')?.outcome, 'launched', 'sibling still launches after the throw');
    assert.ok(started.includes('good'));
    // stuck: refused under its lease and recorded (never relaunched under
    // the same token) — the delta spec requires the refusal to be recorded.
    assert.equal(byTask.get('stuck')?.outcome, 'refused');
    assert.equal(byTask.get('stuck')?.reason, 'running-without-live-attempt');
    assert.equal(started.includes('stuck'), false, 'running task is never relaunched');
    const stuckRefused = store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'attempt-refused' && e.taskId === 'stuck');
    assert.equal(stuckRefused.length, 1, 'running refusal recorded exactly once per token/attempt');

    const refused = store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'attempt-refused' && e.taskId === 'bad');
    assert.equal(refused.length, 1, 'throwing launch records exactly one attempt-refused');
    const payload = refused[0]?.payload as { reason?: string; token?: number; attempt?: number };
    assert.match(payload.reason ?? '', /sandbox exploded for bad/);
    assert.equal(payload.token, store.currentLease('bad')?.token);
    assert.equal(payload.attempt, 1);

    const launched = store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'attempt-launched' && e.taskId === 'good');
    assert.equal(launched.length, 1, 'good sibling launch evidence recorded');
  } finally {
    await dispatcher.shutdown().catch(() => undefined);
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('serve dispatch isolation: blocked coder chain refuses per-task naming the role (task 5.1)', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'dw-dispatch-coder-'));
  const store = openStore(join(dir, 'store.db'));
  const candidates = [fakeCandidate('m1')];
  const controller = createController(store, {
    candidates,
    projects: [{ id: 'p1', trainingConsent: true }],
  });
  const logger = createLogger({ filePath: join(dir, 'logs', 'controller.jsonl'), tasksRoot: join(dir, 'logs', 'tasks') });
  const blockedRoles: RolesConfig = {
    version: 1,
    assignments: defaultRolesConfig().assignments.map((a) => (a.role === 'coder' ? { ...a, enabled: true, chain: ['fakeprov/missing-0'] } : a)),
  };
  const backend: ExecutionBackend = {
    async start() { throw new Error('must not be called for a blocked coder chain'); },
    async stop() { /* no-op */ },
    async versionCheck() { return { definitionId: 'opencode', foundVersion: '2.4.4', inRange: true, available: true, detail: '' }; },
    definitions() {
      return [{ id: 'opencode', command: 'fake', buildArgs: () => [], versionArgs: ['--version'], versionOutput: (o) => (/(\d+\.\d+\.\d+)/.exec(o)?.[1] ?? null), testedRange: '>=2.4.0 <2.5.0' }];
    },
  };
  const dispatcher = createServeDispatcher({
    store, controller, logger,
    checkoutsRoot: join(dir, 'checkouts'),
    runtimeRoot: join(dir, 'runtime'),
    candidates,
    repositories: { p1: join(dir, 'repo') },
    backend,
    roles: () => blockedRoles,
    checkoutProvider: {
      async create(input) {
        return { path: join(input.checkoutsRoot, input.projectId, input.taskId), branch: `task/${input.taskId}-x`, repositoryPath: input.repositoryPath, objectsPath: '', writablePaths: [], readOnlyPaths: [] };
      },
      async remove() { /* no-op */ },
    },
  });
  try {
    controller.createTask({ id: 't1', projectId: 'p1', objective: 'o', acceptanceCriteria: 'a' });
    controller.createTask({ id: 't2', projectId: 'p1', objective: 'o', acceptanceCriteria: 'a' });
    controller.tick();
    assert.ok(store.currentLease('t1'));
    assert.ok(store.currentLease('t2'));
    const results = await dispatcher.dispatchLeased();
    assert.equal(results.length, 2, 'every leased id is attempted in one pass');
    for (const r of results) {
      assert.equal(r.outcome, 'refused');
      assert.equal(r.reason, 'no-eligible-candidate');
    }
    const refused = store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'attempt-refused');
    assert.equal(refused.length, 2);
    for (const e of refused) {
      const payload = e.payload as { reason?: string; role?: string };
      assert.equal(payload.role, 'coder');
    }
  } finally {
    await dispatcher.shutdown().catch(() => undefined);
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('serve dispatch isolation: missing repository refuses per-task while sibling launches (task 5.1, delta scenario)', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'dw-dispatch-missingrepo-'));
  const store = openStore(join(dir, 'store.db'));
  const candidates = [fakeCandidate('m1')];
  const controller = createController(store, {
    candidates,
    projects: [
      { id: 'p1', trainingConsent: true },
      { id: 'orphan', trainingConsent: true },
    ],
  });
  const logger = createLogger({ filePath: join(dir, 'logs', 'controller.jsonl'), tasksRoot: join(dir, 'logs', 'tasks') });
  const handles = new Map<string, TestExecutionHandle>();
  const backend: ExecutionBackend = {
    async start(input) {
      const handle = handleFor(input);
      handles.set(input.taskId, handle);
      setTimeout(() => handle.__complete(), 10);
      return handle;
    },
    async stop() { /* already exited */ },
    async versionCheck() { return { definitionId: 'opencode', foundVersion: '2.4.4', inRange: true, available: true, detail: '' }; },
    definitions() {
      return [{ id: 'opencode', command: 'fake', buildArgs: () => [], versionArgs: ['--version'], versionOutput: (o) => (/(\d+\.\d+\.\d+)/.exec(o)?.[1] ?? null), testedRange: '>=2.4.0 <2.5.0' }];
    },
  };
  const dispatcher = createServeDispatcher({
    store, controller, logger,
    checkoutsRoot: join(dir, 'checkouts'),
    runtimeRoot: join(dir, 'runtime'),
    candidates,
    // `orphan` deliberately has no repository configured.
    repositories: { p1: join(dir, 'repo') },
    backend,
    checkoutProvider: {
      async create(input) {
        return { path: join(input.checkoutsRoot, input.projectId, input.taskId), branch: `task/${input.taskId}-x`, repositoryPath: input.repositoryPath, objectsPath: '', writablePaths: [], readOnlyPaths: [] };
      },
      async remove() { /* no-op */ },
    },
  });
  try {
    controller.createTask({ id: 'a-orphan', projectId: 'orphan', objective: 'o', acceptanceCriteria: 'a' });
    controller.createTask({ id: 'b-good', projectId: 'p1', objective: 'o', acceptanceCriteria: 'a' });
    controller.tick();
    assert.ok(store.currentLease('a-orphan'));
    assert.ok(store.currentLease('b-good'));
    const results = await dispatcher.dispatchLeased();
    const byTask = new Map(results.map((r) => [r.taskId, r]));
    assert.equal(byTask.get('a-orphan')?.outcome, 'refused');
    assert.equal(byTask.get('a-orphan')?.reason, 'no-repository-configured');
    assert.equal(byTask.get('b-good')?.outcome, 'launched', 'launchable sibling still launches');
    assert.equal(handles.has('b-good'), true);
    const refused = store.listEvents({ projectId: 'orphan' }).filter((e) => e.kind === 'attempt-refused' && e.taskId === 'a-orphan');
    assert.equal(refused.length, 1);
    assert.equal(
      store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'attempt-launched' && e.taskId === 'b-good').length,
      1,
    );
    // The serve loop dispatches every second. The same refusal under the same
    // lease must not add an event per pass (it flooded the store and made
    // every event-stream client repaint once per second).
    for (let pass = 0; pass < 5; pass += 1) await dispatcher.dispatchLeased();
    assert.equal(
      store.listEvents({ projectId: 'orphan' }).filter((e) => e.kind === 'attempt-refused' && e.taskId === 'a-orphan').length,
      1,
      'repeated passes record the refusal once',
    );
  } finally {
    await dispatcher.shutdown().catch(() => undefined);
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

// M1-14 (#31, tasks 1.3): overlay candidate replaces matching bare candidate.
test('M1-14: merged overlay candidate is eligible for a fake runner under free-only', () => {
  const home = tempHome();
  try {
    const roots = Platform.paths({ home });
    mkdirSync(roots.config, { recursive: true });
    setConfigValue(join(roots.config, 'config.json'), 'allowedRunners', ['local/fake-runner']);
    const entries: Array<import('../models/index.ts').ReviewedOverlayEntry> = [{
      provider: 'local',
      model: 'fake-runner',
      access: 'local',
      cost: { input: 0, output: 0 },
      limit: { context: 32000 },
      toolCall: true,
      trainsOnPrompts: false,
      reviewedBy: 'owner',
      reviewedAt: '2026-12-09',
      evidence: 'Local fake CLI used for release scenario 8; no network.',
    }];
    const bare = candidatesFromConfig(loadConfig({ userFile: join(roots.config, 'config.json') }));
    const merged = mergeOverlayCandidates(bare, entries, ['local/fake-runner']);
    const ctx: EligibilityContext = {
      role: 'worker',
      minContext: 32000,
      now: Date.now(),
      policy: { spend: 'free-only', approvedUnknown: new Set<string>() },
      project: { trainingConsent: false },
    };
    assert.deepEqual(eligible(merged[0] as never, ctx), { eligible: true, reasons: [] });
    // Without the overlay the bare candidate stays unverified.
    assert.equal(eligible(bare[0] as never, ctx).eligible, false);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

// R-V05 security review: an overlay entry the owner has not put in
// allowedRunners is shown as a candidate but is never eligible.
test('overlay entry outside allowedRunners is listed as a candidate but not eligible (not-listed)', () => {
  const entries: Array<import('../models/index.ts').ReviewedOverlayEntry> = [{
    provider: 'local', model: 'unlisted-runner', access: 'local', cost: { input: 0, output: 0 },
    limit: { context: 32000 }, toolCall: true, trainsOnPrompts: false,
    reviewedBy: 'owner', reviewedAt: '2026-12-22', evidence: 'Local fake CLI; no network.',
  }];
  const merged = mergeOverlayCandidates([], entries, []);
  assert.equal(merged.length, 1);
  const ctx: EligibilityContext = {
    role: 'worker', minContext: 32000, now: Date.now(),
    policy: { spend: 'free-only', approvedUnknown: new Set<string>() },
    project: { trainingConsent: false },
  };
  assert.deepEqual(eligible(merged[0] as never, ctx), { eligible: false, reasons: ['not-listed'] });
  assert.equal(eligible(mergeOverlayCandidates([], entries, ['local/unlisted-runner'])[0] as never, ctx).eligible, true);
});

// A refused launch keeps its lease and is retried by every 1 s serve-loop
// pass. Each refusal path must record one `attempt-refused` event per lease,
// attempt and reason, not one per pass (each event repaints every
// event-stream client). Real store + controller + dispatcher; fake backend.
function repeatWorld(prefix: string, overrides: Partial<ServeDispatcherOptions> = {}, backendStart?: () => Promise<ExecutionHandle>) {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  const store = openStore(join(dir, 'store.db'));
  const fixed = [fakeCandidate('m1')];
  const state = { starts: 0, broken: false };
  const candidates = fixed;
  const controller = createController(store, { candidates, projects: [{ id: 'p1', trainingConsent: true }] });
  const logger = createLogger({ filePath: join(dir, 'logs', 'controller.jsonl'), tasksRoot: join(dir, 'logs', 'tasks') });
  const backend: ExecutionBackend = {
    async start() {
      state.starts += 1;
      if (backendStart) return backendStart();
      throw new Error('sandbox exploded');
    },
    async stop() { /* nothing started */ },
    async versionCheck() { return { definitionId: 'opencode', foundVersion: '2.4.4', inRange: true, available: true, detail: '' }; },
    definitions() {
      return [{ id: 'opencode', command: 'fake', buildArgs: () => [], versionArgs: ['--version'], versionOutput: (o: string) => (/(\d+\.\d+\.\d+)/.exec(o)?.[1] ?? null), testedRange: '>=2.4.0 <2.5.0' }];
    },
  };
  const dispatcher = createServeDispatcher({
    store, controller, logger,
    checkoutsRoot: join(dir, 'checkouts'),
    runtimeRoot: join(dir, 'runtime'),
    candidates: () => {
      if (state.broken) throw new Error('candidate source exploded');
      return fixed;
    },
    repositories: { p1: join(dir, 'repo') },
    backend,
    checkoutProvider: {
      async create(input) {
        return { path: join(input.checkoutsRoot, input.projectId, input.taskId), branch: `task/${input.taskId}-x`, repositoryPath: input.repositoryPath, objectsPath: '', writablePaths: [], readOnlyPaths: [] };
      },
      async remove() { /* no-op */ },
    },
    ...overrides,
  });
  const refusals = () => store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'attempt-refused' && e.taskId === 't1');
  const lease = () => {
    controller.createTask({ id: 't1', projectId: 'p1', objective: 'o', acceptanceCriteria: 'a' });
    controller.tick();
    assert.ok(store.currentLease('t1'), 'task leased');
  };
  const close = async () => {
    await dispatcher.shutdown().catch(() => undefined);
    store.close();
    rmSync(dir, { recursive: true, force: true });
  };
  return { dir, store, dispatcher, state, refusals, lease, close };
}

test('serve dispatch: a launch that keeps throwing records one refusal across repeated passes', async () => {
  const w = repeatWorld('dw-dispatch-repeat-');
  try {
    w.lease();
    for (let pass = 0; pass < 5; pass += 1) await w.dispatcher.dispatchLeased();
    assert.ok(w.state.starts >= 1, 'the launch was tried');
    assert.equal(w.refusals().length, 1, `one refusal for the same lease, attempt and reason (starts=${w.state.starts})`);
  } finally {
    await w.close();
  }
});

test('serve dispatch: a failing socket bind records one refusal across repeated passes', async () => {
  const w = repeatWorld('dw-dispatch-bind-');
  try {
    w.lease();
    // `runtime/attempts` is a file, so creating the socket directory fails.
    mkdirSync(join(w.dir, 'runtime'), { recursive: true });
    writeFileSync(join(w.dir, 'runtime', 'attempts'), 'not a directory', 'utf8');
    for (let pass = 0; pass < 5; pass += 1) await w.dispatcher.dispatchLeased();
    assert.equal(w.state.starts, 0, 'the bind failed before any launch');
    const refused = w.refusals();
    assert.equal(refused.length, 1, `one socket-bind refusal across 5 passes, got ${refused.length}`);
    assert.match(String((refused[0]?.payload as { reason?: unknown } | null)?.reason), /^socket-bind-failed:/);
  } finally {
    await w.close();
  }
});

test('serve dispatch: a failing checkout records one refusal across repeated passes', async () => {
  let creates = 0;
  const w = repeatWorld('dw-dispatch-checkout-', {
    checkoutProvider: {
      async create() { creates += 1; throw new Error('disk full'); },
      async remove() { /* no-op */ },
    },
  });
  try {
    w.lease();
    for (let pass = 0; pass < 5; pass += 1) await w.dispatcher.dispatchLeased();
    assert.ok(creates >= 2, `the checkout was retried on later passes (creates=${creates})`);
    const refused = w.refusals();
    assert.equal(refused.length, 1, `one checkout refusal across 5 passes, got ${refused.length}`);
    assert.equal((refused[0]?.payload as { reason?: unknown } | null)?.reason, 'checkout-failed: disk full');
  } finally {
    await w.close();
  }
});

test('serve dispatch: a throwing dispatch path records one refusal across repeated passes', async () => {
  const w = repeatWorld('dw-dispatch-outer-');
  try {
    w.lease();
    w.state.broken = true; // dispatchOne now throws outside its launch try/catch
    for (let pass = 0; pass < 5; pass += 1) {
      const results = await w.dispatcher.dispatchLeased();
      assert.equal(results[0]?.outcome, 'refused', 'the pass reports the refusal');
    }
    assert.equal(w.state.starts, 0, 'dispatch threw before any launch');
    const refused = w.refusals();
    assert.equal(refused.length, 1, `one refusal across 5 passes, got ${refused.length}`);
    assert.equal((refused[0]?.payload as { reason?: unknown } | null)?.reason, 'candidate source exploded');
  } finally {
    await w.close();
  }
});
