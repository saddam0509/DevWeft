import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../../store/index.ts';
import type { Store } from '../../store/index.ts';
import { createController } from '../../controller/index.ts';
import type { Controller } from '../../controller/index.ts';
import { createLogger } from '../../log/index.ts';
import type { Logger } from '../../log/index.ts';
import type { Checkout } from '../../checkout/index.ts';
import type { Candidate } from '../../models/index.ts';
import type { ExecutionBackend } from '../index.ts';
import {
  AM_TESTED_RANGE,
  RUNNER_NATIVE_LABEL,
  agentManagerDefinition,
  createAgentManagerExecutionBackend,
} from './index.ts';
import type { AgentManagerCliResult, AgentManagerCliRunner } from './index.ts';

// M2-07 agent-manager adapter (ADR-038). SAFETY: tests NEVER call the real
// `agent-manager` CLI and never touch existing sessions — a fake runner is
// injected and records every call. The only real-CLI contact is the separate
// DEVWEFT_AM_CONTRACT=1-gated contract test below, which kills+archives only
// the session it created.

const SECRET_A = 'sk-test-acct-a-0123456789abcdef';

function freeCandidate(over: Partial<Candidate> = {}): Candidate {
  return {
    provider: 'fakeprov',
    model: 'fake-1',
    entry: { cost: { input: 0, output: 0 }, tool_call: true, reasoning: true, limit: { context: 128000 } },
    listed: true,
    overlay: { access: 'api-key', trainsOnPrompts: false },
    account: { id: 'acct-a', signedIn: true },
    ...over,
  };
}

interface FakeAmState {
  version: string;
  versionCode: number;
  spawnCode: number;
  sessionStatus: string; // value reported by `sessions --json` for our session
  includeSession: boolean;
  calls: string[][];
}

function makeFakeRunner(state: FakeAmState): AgentManagerCliRunner {
  return async (args: string[]): Promise<AgentManagerCliResult> => {
    state.calls.push([...args]);
    if (args[0] === '--version') {
      return { code: state.versionCode, stdout: `agent-manager ${state.version}\n`, stderr: '' };
    }
    if (args[0] === 'spawn') {
      if (state.spawnCode !== 0) return { code: state.spawnCode, stdout: '', stderr: 'spawn refused by fake' };
      return {
        code: 0,
        stdout: JSON.stringify({ id: 'sess-fake-1', name: 'devweft-t1-1', tool: 'opencode', status: 'running', running: true }) + '\n',
        stderr: '',
      };
    }
    if (args[0] === 'sessions') {
      const rows = state.includeSession
        ? [{ id: 'sess-fake-1', name: 'devweft-t1-1', tool: 'opencode', status: state.sessionStatus, running: state.sessionStatus === 'running' }]
        : [];
      return { code: 0, stdout: JSON.stringify(rows) + '\n', stderr: '' };
    }
    if (args[0] === 'kill' || args[0] === 'archive') {
      return { code: 0, stdout: JSON.stringify({ id: args[1] }) + '\n', stderr: '' };
    }
    return { code: 1, stdout: '', stderr: `unexpected fake call: ${args.join(' ')}` };
  };
}

interface World {
  dir: string;
  store: Store;
  controller: Controller;
  checkout: Checkout;
  logger: Logger;
  backend: ExecutionBackend;
  state: FakeAmState;
  close(): void;
}

function makeWorld(over: Partial<FakeAmState> = {}, candidateOver: Partial<Candidate> = {}): World {
  const dir = mkdtempSync(join(tmpdir(), 'dw-m207-am-'));
  const store = openStore(join(dir, 'store.db'));
  const controller = createController(store, {
    candidates: [freeCandidate()],
    projects: [{ id: 'p1', trainingConsent: true }],
  });
  controller.createTask({ id: 't1', projectId: 'p1', objective: 'Build the thing', acceptanceCriteria: 'Tests pass' });
  controller.tick(); // draft -> ready -> leased
  const checkoutPath = join(dir, 'checkout');
  const repoPath = join(dir, 'repo');
  mkdirSync(checkoutPath, { recursive: true });
  mkdirSync(repoPath, { recursive: true });
  const checkout: Checkout = {
    path: checkoutPath,
    branch: 'task/t1-t1',
    repositoryPath: repoPath,
    objectsPath: join(repoPath, '.git', 'objects'),
    writablePaths: [checkoutPath],
    readOnlyPaths: [join(repoPath, '.git', 'objects')],
  };
  const logger = createLogger({
    filePath: join(dir, 'logs', 'controller.jsonl'),
    tasksRoot: join(dir, 'logs', 'tasks'),
  });
  const state: FakeAmState = {
    version: '0.50.0',
    versionCode: 0,
    spawnCode: 0,
    sessionStatus: 'running',
    includeSession: true,
    calls: [],
    ...over,
  };
  const backend = createAgentManagerExecutionBackend({
    controller,
    logger,
    runner: makeFakeRunner(state),
    pollMs: 10,
    secretEnv: { 'acct-a': { DW_ACCT_SECRET: SECRET_A } },
  });
  void candidateOver;
  return {
    dir, store, controller, checkout, logger, backend, state,
    close() {
      store.close();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

async function leasedStart(w: World, over: Partial<Parameters<ExecutionBackend['start']>[0]> = {}) {
  const lease = w.store.currentLease('t1');
  assert.ok(lease, 'lease missing');
  return w.backend.start({
    taskId: 't1',
    lease: { owner: lease.owner, token: lease.token },
    candidate: freeCandidate(),
    checkout: w.checkout,
    skills: [],
    level: 'L0',
    prompt: 'Do the task',
    ...over,
  });
}

function spawnCalls(w: World): string[][] {
  return w.state.calls.filter((c) => c[0] === 'spawn');
}

// ---------------------------------------------------------------------------
// Definitions + version gate
// ---------------------------------------------------------------------------

test('agentManagerDefinition is version-gated for 0.50.x', () => {
  const def = agentManagerDefinition();
  assert.equal(def.id, 'agent-manager');
  assert.equal(def.command, 'agent-manager');
  assert.equal(def.versionOutput('agent-manager 0.50.0'), '0.50.0');
  assert.equal(def.testedRange, AM_TESTED_RANGE);
});

test('versionCheck reports in-range for the installed 0.50.0', async () => {
  const w = makeWorld();
  try {
    const check = await w.backend.versionCheck();
    assert.equal(check.definitionId, 'agent-manager');
    assert.equal(check.foundVersion, '0.50.0');
    assert.equal(check.inRange, true);
    assert.equal(check.available, true);
  } finally { w.close(); }
});

test('versionCheck reports unavailable outside the tested range', async () => {
  const w = makeWorld({ version: '9.9.9' });
  try {
    const check = await w.backend.versionCheck();
    assert.equal(check.foundVersion, '9.9.9');
    assert.equal(check.available, false);
    assert.match(check.detail, /outside tested range/);
  } finally { w.close(); }
});

test('absent CLI is a clear unavailable reason, never a crash', async () => {
  const w = makeWorld({ versionCode: 127, version: '' });
  try {
    const check = await w.backend.versionCheck();
    assert.equal(check.available, false);
    assert.match(check.detail, /not found/i);
    await assert.rejects(() => leasedStart(w), /agent-manager unavailable/);
    assert.equal(spawnCalls(w).length, 0, 'no session spawns without the CLI');
  } finally { w.close(); }
});

// ---------------------------------------------------------------------------
// Start gates
// ---------------------------------------------------------------------------

test('L1/L2 starts are refused as runner-native before any CLI call', async () => {
  const w = makeWorld();
  try {
    await assert.rejects(() => leasedStart(w, { level: 'L1' }), /runner-native/);
    await assert.rejects(() => leasedStart(w, { level: 'L2' }), /runner-native/);
    assert.equal(w.state.calls.length, 0, 'policy refusal happens before any CLI call');
  } finally { w.close(); }
});

test('ineligible candidate is refused before any spawn', async () => {
  const w = makeWorld();
  try {
    const bad = freeCandidate({ entry: {}, listed: false });
    await assert.rejects(() => leasedStart(w, { candidate: bad }), /ineligible/);
    assert.equal(spawnCalls(w).length, 0);
  } finally { w.close(); }
});

test('stale fencing token starts nothing and spawns nothing', async () => {
  const w = makeWorld();
  try {
    const lease = w.store.currentLease('t1');
    assert.ok(lease);
    await assert.rejects(
      () => w.backend.start({
        taskId: 't1',
        lease: { owner: lease.owner, token: lease.token + 99 },
        candidate: freeCandidate(),
        checkout: w.checkout,
        skills: [],
        level: 'L0',
      }),
      /stale|fencing/i,
    );
    assert.equal(spawnCalls(w).length, 0);
  } finally { w.close(); }
});

test('out-of-range CLI version refuses the start with the found version', async () => {
  const w = makeWorld({ version: '0.49.0' });
  try {
    await assert.rejects(() => leasedStart(w), /outside tested range|unavailable/);
    assert.equal(spawnCalls(w).length, 0);
  } finally { w.close(); }
});

// ---------------------------------------------------------------------------
// Start: visible session, label, MCP wiring, uncleared environment
// ---------------------------------------------------------------------------

test('leased task starts as a visible runner-native session', async () => {
  const w = makeWorld();
  try {
    const handle = await leasedStart(w);
    assert.equal(handle.label, RUNNER_NATIVE_LABEL);
    assert.equal(handle.taskId, 't1');
    assert.equal(handle.attempt, 1);
    assert.equal(handle.pid, undefined, 'Agent Manager owns the pane process');
    assert.match(handle.label, /^runner-native$/, 'never labelled L0/L1');

    const spawns = spawnCalls(w);
    assert.equal(spawns.length, 1);
    const args = spawns[0] as string[];
    assert.deepEqual(args.slice(0, 7), [
      'spawn', '--tool', 'opencode', '--model', 'fakeprov/fake-1',
      '--directory', w.checkout.path,
    ]);
    assert.ok(args.includes('--name'));
    assert.ok(args.includes('devweft-t1-1'), `session name carries task+attempt, got ${args.join(' ')}`);
    assert.ok(args.includes('--json'));
    assert.ok(!args.includes('--worktree'), 'DevWeft owns the checkout (ADR-038)');
    await w.backend.stop(handle, 'operator-stop');
  } finally { w.close(); }
});

test('process adapter MCP registration is written into the checkout before spawn', async () => {
  const w = makeWorld();
  try {
    const handle = await leasedStart(w, { mcpServerPath: ['/fake/devweft-mcp'] });
    const cfg = join(w.checkout.path, 'opencode.json');
    assert.ok(existsSync(cfg), 'opencode.json written into the checkout');
    const parsed = JSON.parse(readFileSync(cfg, 'utf8')) as { mcp: { devweft: { command: string[]; environment: Record<string, string> } } };
    assert.deepEqual(parsed.mcp.devweft.command, ['/fake/devweft-mcp']);
    assert.equal(parsed.mcp.devweft.environment.DEVWEFT_TASK_ID, 't1');
    assert.ok(!JSON.stringify(parsed).includes('DEVWEFT_ATTEMPT_CAPABILITY'), 'capability never enters the checkout file');
    await w.backend.stop(handle, 'operator-stop');
  } finally { w.close(); }
});

test('agent-manager worker environment is reported uncleared', async () => {
  const w = makeWorld();
  try {
    const handle = await leasedStart(w);
    // The handle detail records the uncleared environment (design D4) and the
    // exit carries the same statement for the task record/event trail.
    w.state.sessionStatus = 'finished';
    const exit = await handle.exit;
    assert.equal(exit.reason, 'completed');
    assert.match(exit.detail ?? '', /not cleared by DevWeft/);
    assert.match(exit.detail ?? '', /runner-native/);
  } finally { w.close(); }
});

// ---------------------------------------------------------------------------
// Exit mapping + stop
// ---------------------------------------------------------------------------

test('finished session maps to completed and keeps the checkout', async () => {
  const w = makeWorld();
  try {
    const handle = await leasedStart(w);
    w.state.sessionStatus = 'finished';
    const exit = await handle.exit;
    assert.equal(exit.reason, 'completed');
    assert.equal(exit.code, 0);
    assert.ok(existsSync(w.checkout.path), 'checkout is kept');
  } finally { w.close(); }
});

test('dead session maps to crashed', async () => {
  const w = makeWorld();
  try {
    const handle = await leasedStart(w);
    w.state.sessionStatus = 'dead';
    const exit = await handle.exit;
    assert.equal(exit.reason, 'crashed');
  } finally { w.close(); }
});

test('vanished session row maps to crashed', async () => {
  const w = makeWorld();
  try {
    const handle = await leasedStart(w);
    w.state.includeSession = false;
    const exit = await handle.exit;
    assert.equal(exit.reason, 'crashed');
  } finally { w.close(); }
});

test('stop kills then archives only the created session and exits killed with its reason', async () => {
  const w = makeWorld();
  try {
    const handle = await leasedStart(w);
    await w.backend.stop(handle, 'lease-expired');
    const exit = await handle.exit;
    assert.equal(exit.reason, 'killed');
    assert.equal(exit.stopReason, 'lease-expired');

    const killIdx = w.state.calls.findIndex((c) => c[0] === 'kill');
    const archiveIdx = w.state.calls.findIndex((c) => c[0] === 'archive');
    assert.ok(killIdx >= 0 && archiveIdx > killIdx, 'kill runs before archive');
    assert.equal(w.state.calls[killIdx]?.[1], 'sess-fake-1', 'only our session id is addressed');
    assert.equal(w.state.calls[archiveIdx]?.[1], 'sess-fake-1');
    const addressed = w.state.calls.filter((c) => c[0] === 'kill' || c[0] === 'archive').map((c) => c[1]);
    assert.ok(addressed.every((id) => id === 'sess-fake-1'), 'no other session is ever addressed');
  } finally { w.close(); }
});

test('stop after exit is idempotent and addresses nothing twice', async () => {
  const w = makeWorld();
  try {
    const handle = await leasedStart(w);
    w.state.sessionStatus = 'finished';
    await handle.exit;
    const before = w.state.calls.length;
    await w.backend.stop(handle, 'operator-stop');
    await w.backend.stop(handle, 'operator-stop');
    assert.equal(w.state.calls.length, before, 'no CLI call after exit');
  } finally { w.close(); }
});

test('spawn failure refuses the start and addresses no session', async () => {
  const w = makeWorld({ spawnCode: 2 });
  try {
    await assert.rejects(() => leasedStart(w), /spawn failed/);
    const addressed = w.state.calls.filter((c) => c[0] === 'kill' || c[0] === 'archive');
    assert.equal(addressed.length, 0);
  } finally { w.close(); }
});

// ---------------------------------------------------------------------------
// Real-CLI contract test (opt-in only; SAFETY: creates one session and
// kill+archives only that same session; never touches existing sessions).
// ---------------------------------------------------------------------------

test('contract: real agent-manager CLI round-trips a session it created', { skip: process.env.DEVWEFT_AM_CONTRACT !== '1' }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'dw-m207-contract-'));
  const store = openStore(join(dir, 'store.db'));
  const controller = createController(store, {
    candidates: [freeCandidate()],
    projects: [{ id: 'p1', trainingConsent: true }],
  });
  controller.createTask({ id: 't1', projectId: 'p1', objective: 'Contract probe', acceptanceCriteria: 'CLI round-trip' });
  controller.tick();
  const checkoutPath = join(dir, 'checkout');
  const repoPath = join(dir, 'repo');
  mkdirSync(checkoutPath, { recursive: true });
  mkdirSync(repoPath, { recursive: true });
  const checkout: Checkout = {
    path: checkoutPath,
    branch: 'task/t1-t1',
    repositoryPath: repoPath,
    objectsPath: join(repoPath, '.git', 'objects'),
    writablePaths: [checkoutPath],
    readOnlyPaths: [join(repoPath, '.git', 'objects')],
  };
  const logger = createLogger({
    filePath: join(dir, 'logs', 'controller.jsonl'),
    tasksRoot: join(dir, 'logs', 'tasks'),
  });
  // No injected runner: the default spawns the installed CLI. The session is
  // created with a harmless model name the CLI accepts for spawn (it launches
  // the tool interactively; we stop it immediately and archive only it).
  const backend = createAgentManagerExecutionBackend({ controller, logger, pollMs: 250 });
  try {
    const check = await backend.versionCheck();
    assert.equal(check.available, true, `contract requires installed CLI in range: ${check.detail}`);
    const lease = store.currentLease('t1');
    assert.ok(lease);
    const handle = await backend.start({
      taskId: 't1',
      lease: { owner: lease.owner, token: lease.token },
      candidate: freeCandidate(),
      checkout,
      skills: [],
      level: 'L0',
      prompt: 'Contract probe: do nothing and exit.',
    });
    assert.equal(handle.label, RUNNER_NATIVE_LABEL);
    await backend.stop(handle, 'operator-stop');
    const exit = await handle.exit;
    assert.equal(exit.reason, 'killed');
    assert.equal(exit.stopReason, 'operator-stop');
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('ORC-14: a tracked project opencode.json is merged, kept, and hidden from commits (agent-manager)', async () => {
  const w = makeWorld();
  try {
    const { spawnSync } = await import('node:child_process');
    const g = (...a: string[]) => spawnSync('git', ['-C', w.checkout.path, '-c', 'user.email=t@example.invalid', '-c', 'user.name=t', ...a], { encoding: 'utf8' });
    assert.equal(g('init', '-q').status, 0);
    writeFileSync(join(w.checkout.path, 'opencode.json'), '{"model":"project/own"}\n');
    assert.equal(g('add', 'opencode.json').status, 0);
    assert.equal(g('commit', '-qm', 'own').status, 0);
    const handle = await leasedStart(w, { mcpServerPath: ['/fake/devweft-mcp'] });
    const parsed = JSON.parse(readFileSync(join(w.checkout.path, 'opencode.json'), 'utf8')) as { model: string; mcp: { devweft: { command: string[] } } };
    assert.equal(parsed.model, 'project/own', 'project settings kept');
    assert.deepEqual(parsed.mcp.devweft.command, ['/fake/devweft-mcp']);
    assert.equal(g('status', '--porcelain').stdout.trim(), '', 'local registration never shows as a change to commit');
    await w.backend.stop(handle, 'operator-stop');
  } finally { w.close(); }
});
