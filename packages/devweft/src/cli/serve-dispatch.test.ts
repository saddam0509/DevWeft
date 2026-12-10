import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { openStore } from '../store/index.ts';
import { createController } from '../controller/index.ts';
import { createCheckoutProvider } from '../checkout/index.ts';
import { createSandboxBackend } from '../sandbox/index.ts';
import { createLogger } from '../log/index.ts';
import { createServeDispatcher, reconcileStartup } from './serve.ts';
import type { ServeDispatcherOptions } from './serve.ts';
import type { Candidate } from '../models/index.ts';

// M1-12 serve wiring: after startup reconciliation, serve dispatches eligible
// leased work through the process backend (checkout + execution ports),
// records launch/exit per attempt, and never launches an ineligible candidate.

const linuxOnly = process.platform !== 'linux';

function freeCandidate(over: Partial<Candidate> = {}): Candidate {
  return {
    provider: 'fakeprov', model: 'fake-1',
    entry: { cost: { input: 0, output: 0 }, tool_call: true, reasoning: true, limit: { context: 128000 } },
    listed: true, overlay: { access: 'api-key', trainsOnPrompts: false },
    account: { id: 'acct-a', signedIn: true },
    ...over,
  };
}

// Fake agent CLI: exits 0 silently (the completion path under test is driven
// by the attempt socket in the MCP tests; here we assert launch/exit records
// and that a worker reporting completion reaches review).
const FAKE_CLI = `#!/usr/bin/env node
const args = process.argv.slice(2);
if (args[0] === '--version') { console.log('opencode v2.4.4'); process.exit(0); }
console.log('fake-brief');
process.exit(0);
`;

function setup(opts: {
  candidates?: Candidate[];
  repo?: string;
} = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'dw-m112-serve-'));
  const store = openStore(join(dir, 'store.db'));
  const controller = createController(store, {
    candidates: opts.candidates ?? [freeCandidate()],
    projects: [{ id: 'p1', trainingConsent: true }],
  });
  // Real git repository so the real checkout provider can clone it.
  const repo = opts.repo ?? join(dir, 'repo');
  mkdirSync(repo, { recursive: true });
  const git = (args: string[]) => {
    const r = spawnSync('git', args, { cwd: repo, encoding: 'utf8' });
    assert.equal(r.status, 0, `git ${args.join(' ')}: ${r.stderr}`);
  };
  git(['init', '-q', '-b', 'main']);
  git(['config', 'user.email', 't@example.invalid']);
  git(['config', 'user.name', 't']);
  writeFileSync(join(repo, 'README.md'), 'hello\n', 'utf8');
  git(['add', 'README.md']);
  git(['commit', '-qm', 'init']);

  const fakeCli = join(dir, 'fakecli');
  writeFileSync(fakeCli, FAKE_CLI.replace('#!/usr/bin/env node', '#!' + process.execPath), 'utf8');
  chmodSync(fakeCli, 0o755);

  const logger = createLogger({
    filePath: join(dir, 'logs', 'controller.jsonl'),
    tasksRoot: join(dir, 'logs', 'tasks'),
  });
  const dispatcherOpts: ServeDispatcherOptions = {
    store, controller, logger,
    checkoutsRoot: join(dir, 'checkouts'),
    runtimeRoot: join(dir, 'runtime'),
    candidates: opts.candidates ?? [freeCandidate()],
    repositories: { p1: repo },
    definitions: [{
      id: 'opencode', command: fakeCli,
      buildArgs: ({ model, title, prompt }) => ['run', '--format', 'json', '--model', model, '--title', title, prompt],
      versionArgs: ['--version'], versionOutput: (o) => (/(\d+\.\d+\.\d+)/.exec(o)?.[1] ?? null),
      testedRange: '>=2.4.0 <2.5.0',
    }],
    defaultDefinitionId: 'opencode',
    level: 'L0',
    sandbox: createSandboxBackend(),
    checkoutProvider: createCheckoutProvider(),
    parentEnv: { PATH: process.env.PATH ?? '/usr/bin:/bin', LANG: 'C.UTF-8' },
  };
  const dispatcher = createServeDispatcher(dispatcherOpts);
  return { dir, store, controller, repo, dispatcher, logger, fakeCli };
}

function closeAll(s: ReturnType<typeof setup>) {
  s.store.close();
  rmSync(s.dir, { recursive: true, force: true });
}

test('eligible fake run launches, records launch+exit evidence, and preserves the checkout', { skip: linuxOnly, timeout: 60000 }, async () => {
  const s = setup();
  try {
    s.controller.createTask({ id: 't1', projectId: 'p1', objective: 'Build', acceptanceCriteria: 'Pass' });
    s.controller.tick(); // promote + lease to the free candidate
    const lease = s.store.currentLease('t1');
    assert.ok(lease, 'task leased to the eligible candidate');

    const results = await s.dispatcher.dispatchLeased();
    assert.equal(results.length, 1);
    assert.equal(results[0]?.taskId, 't1');
    assert.equal(results[0]?.outcome, 'launched');

    const events = s.store.listEvents({ projectId: 'p1' });
    const launched = events.filter((e) => e.kind === 'attempt-launched');
    const exited = events.filter((e) => e.kind === 'attempt-exited');
    assert.equal(launched.length, 1, 'launch recorded against the attempt');
    assert.equal(exited.length, 1, 'exit recorded against the attempt');
    const payload = launched[0]?.payload as { token?: number; attempt?: number };
    assert.equal(payload.token, lease.token);
    assert.equal(payload.attempt, 1);

    // Checkout/checkpoint evidence is preserved for review.
    const checkoutPath = join(s.dir, 'checkouts', 'p1', 't1');
    assert.ok(existsSync(join(checkoutPath, '.git')), 'checkout preserved after the run');
    // The fake CLI exits 0 silently (no MCP task_complete): M8-05
    // correction 2 — a clean exit without a completion report is worker
    // loss. The task is retryable with the lease released, never left
    // `running` under a dead attempt (the relaunch loop).
    const status = s.store.getTask('t1')?.status;
    assert.equal(status, 'retryable', `silent clean exit must be retryable, got ${status}`);
    assert.equal(s.store.currentLease('t1'), null, 'lease released at exit');
    await s.dispatcher.shutdown();
  } finally { closeAll(s); }
});

test('ineligible candidate (unpriced) never launches and stays unleased', { skip: linuxOnly, timeout: 60000 }, async () => {
  const unpriced: Candidate = { provider: 'acme', model: 'mystery', entry: {}, listed: false };
  const s = setup({ candidates: [unpriced] });
  try {
    s.controller.createTask({ id: 't1', projectId: 'p1', objective: 'Build', acceptanceCriteria: 'Pass' });
    s.controller.tick(); // promotes to ready; no eligible candidate -> no lease
    const results = await s.dispatcher.dispatchLeased();
    assert.equal(results.length, 0, 'nothing dispatched for an unpriced candidate');
    assert.equal(s.store.currentLease('t1'), null, 'task stays unleased');
    assert.equal(s.store.getTask('t1')?.status, 'ready');
    assert.equal(
      s.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'attempt-launched').length, 0,
      'no worker was started',
    );
    await s.dispatcher.shutdown();
  } finally { closeAll(s); }
});

test('startup reconciliation runs before the first dispatch (gone worker frees the task)', { skip: linuxOnly, timeout: 60000 }, async () => {
  const s = setup();
  try {
    s.controller.createTask({ id: 't1', projectId: 'p1', objective: 'Build', acceptanceCriteria: 'Pass' });
    s.controller.tick();
    const lease = s.store.currentLease('t1');
    assert.ok(lease);
    s.controller.markRunning('t1', lease.owner, lease.token);
    s.store.recordAttempt({ taskId: 't1', owner: lease.owner, token: lease.token, attempt: 1, pid: 99999999, startTicks: 1n, bootId: 'stale-boot' });
    // Probe: a pid that does not exist is confirmed gone.
    const outcome = await reconcileStartup(s.store, s.controller, {});
    assert.equal(outcome.interrupted.length, 1);
    assert.equal(s.store.getTask('t1')?.status, 'ready');
    assert.equal(s.store.currentLease('t1'), null);
    // The dispatcher is free to launch the next attempt for the re-leased task.
    s.controller.tick();
    const results = await s.dispatcher.dispatchLeased();
    assert.equal(results.length, 1);
    await s.dispatcher.shutdown();
  } finally { closeAll(s); }
});
