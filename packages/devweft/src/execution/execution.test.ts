import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir, homedir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { createController } from '../controller/index.ts';
import type { Controller } from '../controller/index.ts';
import { createSandboxBackend } from '../sandbox/index.ts';
import type { SandboxBackend } from '../sandbox/index.ts';
import { createLogger } from '../log/index.ts';
import type { Logger } from '../log/index.ts';
import type { Checkout } from '../checkout/index.ts';
import type { Candidate } from '../models/index.ts';
import {
  createProcessExecutionBackend,
  opencodeDefinition,
  parseVersionOutput,
  versionInRange,
  buildWorkerEnv,
  buildTaskPrompt,
  type ExecutionBackend,
} from './index.ts';

const linuxOnly = process.platform !== 'linux';

// ---------------------------------------------------------------------------
// Harness: real store + controller, real sandbox L0 (or a fake backend), real
// logger, a temp checkout dir, and a fake agent CLI script. Never real
// OpenCode, never a model, never the network.
// ---------------------------------------------------------------------------

const FAKE_CLI = `#!/usr/bin/env node
// Fake agent CLI: stands in for \`opencode run ...\` (and \`--version\`).
// Behaviour is steered by env vars the test puts in the account env:
//   FAKE_VERSION   version string for --version (default "2.4.4")
//   FAKE_EXIT      exit code (default 0)
//   FAKE_SLEEP_MS  sleep before exiting (default 0)
//   FAKE_TREE      "yes" -> spawn a grandchild that touches a pid file and sleeps
//   FAKE_TREE_FILE pid file path for FAKE_TREE
// It prints two env values so tests can assert the cleared environment.
const args = process.argv.slice(2);
if (args[0] === '--version' || args[0] === '-v') {
  console.log('opencode v' + (process.env.FAKE_VERSION ?? '2.4.4'));
  process.exit(0);
}
const { spawn } = require('node:child_process');
const fs = require('node:fs');
console.log('fake-start');
console.log('env:ALLOW=' + (process.env.FAKE_ALLOW ?? 'ABSENT'));
console.log('env:ACCT=' + (process.env.DW_ACCT_SECRET ?? 'ABSENT'));
console.log('env:FOREIGN=' + (process.env.DW_FOREIGN ?? 'ABSENT'));
console.log('env:NODE=' + (process.env.NODE_OPTIONS ?? 'ABSENT'));
console.log('env:RUNVAR=' + (process.env.DW_RUNVAR ?? 'ABSENT'));
if (process.env.OPENCODE_CONFIG_CONTENT) fs.writeFileSync(process.cwd() + '/../occfg.json', process.env.OPENCODE_CONFIG_CONTENT);
if (process.env.OPENCODE_CONFIG) fs.writeFileSync(process.cwd() + '/../occfg27.json', JSON.stringify({ path: process.env.OPENCODE_CONFIG, file: fs.readFileSync(process.env.OPENCODE_CONFIG, 'utf8'), key0: process.env.DEVWEFT_OC_KEY_0 ?? null, content: process.env.OPENCODE_CONFIG_CONTENT ?? null, task: process.env.DEVWEFT_TASK_ID ?? null }));
console.log('args:' + args.join(' '));
console.error('fake-stderr');
if (process.env.FAKE_TREE === 'yes') {
  const child = spawn(process.execPath, ['-e',
    'const fs=require("fs");fs.writeFileSync(process.env.FAKE_TREE_FILE, String(process.pid));setInterval(()=>{},1000);'],
    { env: { ...process.env, PATH: process.env.PATH ?? '' }, stdio: 'ignore' });
  console.log('grandchild=' + child.pid);
}
if (process.env.FAKE_BUSY === 'yes') { while (true) { /* burn CPU until the limit kills us */ } }
const sleep = Number(process.env.FAKE_SLEEP_MS ?? '0');
const code = Number(process.env.FAKE_EXIT ?? '0');
setTimeout(() => process.exit(code), sleep);
`;

const SECRET_A = 'sk-test-acct-a-0123456789abcdef';

interface World {
  dir: string;
  store: Store;
  controller: Controller;
  checkout: Checkout;
  logger: Logger;
  backend: ExecutionBackend;
  fakeCli: string;
  logsRoot: string;
  cleanup(): void;
}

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

function makeWorld(opts: {
  sandbox?: SandboxBackend;
  accountEnv?: Record<string, Record<string, string>>;
  secretEnv?: Record<string, Record<string, string>>;
  loggerFs?: Partial<Parameters<typeof createLogger>[0]['fs']>;
  fakeVersion?: string;
  extraEnv?: Record<string, string>;
  opencodeProviders?: () => Record<string, unknown> | null;
} = {}): World {
  const dir = mkdtempSync(join(tmpdir(), 'dw-m110-'));
  const store = openStore(join(dir, 'store.db'));
  const controller = createController(store, {
    candidates: [freeCandidate()],
    projects: [{ id: 'p1', trainingConsent: true }],
  });
  controller.createTask({
    id: 't1',
    projectId: 'p1',
    objective: 'Build the thing',
    acceptanceCriteria: 'Tests pass',
  });
  controller.tick(); // draft -> ready -> leased
  const lease = store.currentLease('t1');
  assert.ok(lease, 'task should be leased after tick');
  const checkoutPath = join(dir, 'checkout');
  const repoPath = join(dir, 'repo');
  // A real shared clone would be created by the checkout module; here a plain
  // dir with the same shape is enough for the adapter (mounts + cwd).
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
  const logsRoot = join(dir, 'logs');
  const tasksRoot = join(logsRoot, 'tasks');
  const logger = createLogger({
    filePath: join(logsRoot, 'devweft.log'),
    tasksRoot,
    ...(opts.loggerFs ? { fs: opts.loggerFs as never } : {}),
  });
  const fakeCli = join(dir, 'fakecli');
  writeFileSync(fakeCli, FAKE_CLI.replace('#!/usr/bin/env node', '#!' + process.execPath), 'utf8');
  chmodSync(fakeCli, 0o755);
  const definition = {
    ...opencodeDefinition(),
    command: fakeCli,
    versionArgs: ['--version'],
    versionOutput: (out: string) => parseVersionOutput(out),
  };
  const backend = createProcessExecutionBackend({
    sandbox: opts.sandbox ?? createSandboxBackend(),
    controller,
    logger,
    definitions: [definition],
    defaultDefinitionId: definition.id,
    accountEnv: opts.accountEnv ?? {},
    secretEnv: opts.secretEnv ?? { 'acct-a': { DW_ACCT_SECRET: SECRET_A } },
    parentEnv: { PATH: process.env.PATH ?? '/usr/bin:/bin', LANG: 'C.UTF-8', DW_FOREIGN: 'must-not-leak', ...opts.extraEnv },
    ...(opts.fakeVersion !== undefined ? { fakeVersion: opts.fakeVersion } : {}),
    ...(opts.opencodeProviders !== undefined ? { opencodeProviders: opts.opencodeProviders } : {}),
  });
  return {
    dir, store, controller, checkout, logger, backend, fakeCli, logsRoot,
    cleanup() { /* store closed by caller helper below */ },
  };
}

function closeWorld(w: World): void {
  w.store.close();
  rmSync(w.dir, { recursive: true, force: true });
}

function leasedStart(w: World, over: Partial<Parameters<ExecutionBackend['start']>[0]> = {}) {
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

function alive(pid: number): boolean {
  try { process.kill(pid, 0); return true; } catch { return false; }
}

async function waitGone(pid: number, ms = 8000): Promise<boolean> {
  const deadline = Date.now() + ms;
  while (Date.now() < deadline) {
    if (!alive(pid)) return true;
    await new Promise((r) => setTimeout(r, 100));
  }
  return !alive(pid);
}

// ---------------------------------------------------------------------------
// Pure helpers (no processes)
// ---------------------------------------------------------------------------

test('version parsing and range check', () => {
  assert.equal(parseVersionOutput('opencode v2.4.4'), '2.4.4');
  assert.equal(parseVersionOutput('v2.4.4'), '2.4.4');
  assert.equal(parseVersionOutput('opencode 2.4.4'), '2.4.4');
  assert.equal(parseVersionOutput('garbage'), null);
  assert.equal(versionInRange('2.4.4', '>=2.4.0 <2.5.0'), true);
  assert.equal(versionInRange('2.4.0', '>=2.4.0 <2.5.0'), true);
  assert.equal(versionInRange('2.5.0', '>=2.4.0 <2.5.0'), false);
  assert.equal(versionInRange('1.9.9', '>=2.4.0 <2.5.0'), false);
  assert.equal(versionInRange(null, '>=2.4.0 <2.5.0'), false);
  // 2.6.x verified 2026-12-22 (run flags incl. --standalone; live M01 run).
  assert.equal(versionInRange('2.6.6', opencodeDefinition().testedRange), true);
  // 2.7.x verified 2027-01-02 through the 2.7 config file (opencode-2-7-support).
  assert.equal(versionInRange('2.7.0', opencodeDefinition().testedRange), true);
  assert.equal(versionInRange('2.8.0', opencodeDefinition().testedRange), false);
});

test('opencode definition builds the exact headless invocation, no --worktree, no --auto', () => {
  const args = opencodeDefinition().buildArgs({
    model: 'prov/mod',
    title: 't1',
    prompt: 'Do the task',
  });
  assert.deepEqual(args, ['run', '--standalone', '--format', 'json', '--model', 'prov/mod', '--title', 't1', 'Do the task']);
  // R-M06: without --standalone, `opencode run` hands the work to the user's
  // background OpenCode service, whose tools run outside DevWeft's sandbox.
  assert.ok(args.includes('--standalone'), '--standalone must always be passed');
  assert.ok(!args.includes('--worktree'), '--worktree must never be passed (DevWeft owns checkouts)');
  assert.ok(!args.includes('--auto'), '--auto must never be passed');
});

test('buildWorkerEnv clears to allowlist plus selected account only', () => {
  const env = buildWorkerEnv({
    parentEnv: { PATH: '/usr/bin', LANG: 'C.UTF-8', DW_FOREIGN: 'x', NODE_OPTIONS: '--evil', HOME: '/home/x', SystemRoot: 'C:\\WINDOWS', SystemDrive: 'C:' },
    accountId: 'acct-a',
    accountEnv: { 'acct-a': { DW_RUNVAR: 'ordinary' }, 'acct-b': { DW_OTHER: 's2' } },
    secretEnv: { 'acct-a': { DW_ACCT_SECRET: SECRET_A }, 'acct-b': { DW_OTHER_SECRET: 'sk-other-account-secret' } },
    mcp: { taskId: 't1', owner: 'o', token: 7, checkoutPath: '/co', serverPath: ['/node', '/mcp'], socketPath: '/run/devweft/attempts/t1-1.sock', capability: 'c'.repeat(64) },
  });
  assert.equal(env.PATH, '/usr/bin');
  assert.equal(env.LANG, 'C.UTF-8');
  assert.equal(env.DW_RUNVAR, 'ordinary');
  assert.equal(env.DW_ACCT_SECRET, SECRET_A);
  assert.equal(env.DW_FOREIGN, undefined, 'foreign variable leaked');
  assert.equal(env.NODE_OPTIONS, undefined, 'NODE_OPTIONS must not pass the allowlist');
  assert.equal(env.HOME, undefined, 'HOME must not be copied');
  assert.equal(env.SystemRoot, 'C:\\WINDOWS', 'SystemRoot must pass (needed for Windows TLS)');
  assert.equal(env.SystemDrive, 'C:', 'SystemDrive must pass');
  assert.equal(env.DW_OTHER, undefined, "another account's variable leaked");
  assert.equal(env.DW_OTHER_SECRET, undefined, "another account's secret leaked");
  assert.equal(env.DEVWEFT_TASK_ID, 't1');
  assert.equal(env.DEVWEFT_FENCING_TOKEN, '7');
  // M8-04 correction: the launch argv rides the env space-joined (identity
  // variable set unchanged; the MCP frontend itself reads identity vars).
  assert.equal(env.DEVWEFT_MCP_SERVER, '/node /mcp');
  // M1-12 single-writer: the MCP child forwards over the per-attempt socket
  // with its capability; it never receives a database path (design).
  assert.equal(env.DEVWEFT_ATTEMPT_SOCKET, '/run/devweft/attempts/t1-1.sock');
  assert.equal(env.DEVWEFT_ATTEMPT_CAPABILITY, 'c'.repeat(64));
  assert.ok(!('DEVWEFT_CONTROLLER_DB' in env), 'worker env must not carry a database path');
});

test('buildWorkerEnv gives a task attempt a fixed git identity an account may override (R-L04)', () => {
  const mcp = { taskId: 't1', owner: 'o', token: 1, checkoutPath: '/co', serverPath: ['/mcp'] };
  const env = buildWorkerEnv({ parentEnv: { PATH: '/usr/bin' }, mcp });
  for (const k of ['GIT_AUTHOR_NAME', 'GIT_COMMITTER_NAME']) assert.equal(env[k], 'DevWeft Worker');
  for (const k of ['GIT_AUTHOR_EMAIL', 'GIT_COMMITTER_EMAIL']) assert.equal(env[k], 'worker@devweft.invalid');
  const mine = buildWorkerEnv({ parentEnv: {}, accountId: 'a', accountEnv: { a: { GIT_AUTHOR_NAME: 'Owner Bot' } }, mcp });
  assert.equal(mine.GIT_AUTHOR_NAME, 'Owner Bot', 'an account setting wins');
  assert.equal(buildWorkerEnv({ parentEnv: {} }).GIT_AUTHOR_NAME, undefined, 'only task attempts get the identity');
});

// ---------------------------------------------------------------------------
// Start / version gate (no process on refusal)
// ---------------------------------------------------------------------------

test('leased task starts with the shared inputs and emits output and exit', { skip: linuxOnly, timeout: 30000 }, async () => {
  const w = makeWorld();
  try {
    const handle = await leasedStart(w);
    const lines: string[] = [];
    handle.onOutput((_s, line) => lines.push(line));
    const exit = await handle.exit;
    assert.equal(exit.reason, 'completed');
    assert.ok(lines.some((l) => l.startsWith('fake-start')), lines.join('\n'));
    assert.ok(lines.some((l) => l.startsWith('args:run --standalone --format json')), lines.join('\n'));
    assert.equal(w.store.getTask('t1')?.status, 'running');
  } finally { closeWorld(w); }
});

test('start with a stale token starts nothing and writes no checkout file', { skip: linuxOnly, timeout: 30000 }, async () => {
  const w = makeWorld();
  try {
    await assert.rejects(
      leasedStart(w, { lease: { owner: w.store.currentLease('t1')!.owner, token: 999 } }),
      /stale|fenc/i,
    );
    assert.equal(w.store.getTask('t1')?.status, 'leased');
    assert.equal(existsSync(join(w.checkout.path, 'opencode.json')), false);
  } finally { closeWorld(w); }
});

test('ineligible candidate starts nothing', { skip: linuxOnly, timeout: 30000 }, async () => {
  const w = makeWorld();
  try {
    const bad = freeCandidate({ listed: false });
    await assert.rejects(leasedStart(w, { candidate: bad }), /ineligible/i);
    assert.equal(w.store.getTask('t1')?.status, 'leased');
  } finally { closeWorld(w); }
});

test('out-of-range CLI version is unavailable with the found version and starts nothing', { skip: linuxOnly, timeout: 30000 }, async () => {
  const w = makeWorld({ fakeVersion: '9.9.9' });
  try {
    await assert.rejects(leasedStart(w), (err: unknown) => {
      assert.match(String((err as Error).message), /9\.9\.9/);
      return true;
    });
    assert.equal(w.store.getTask('t1')?.status, 'leased');
    const check = await w.backend.versionCheck(opencodeDefinition().id);
    assert.equal(check.inRange, false);
    assert.equal(check.foundVersion, '9.9.9');
  } finally { closeWorld(w); }
});

test('in-range CLI version passes the version check', { skip: linuxOnly, timeout: 30000 }, async () => {
  const w = makeWorld();
  try {
    const check = await w.backend.versionCheck(opencodeDefinition().id);
    assert.equal(check.inRange, true);
    assert.equal(check.foundVersion, '2.4.4');
  } finally { closeWorld(w); }
});

// ---------------------------------------------------------------------------
// Environment (fake CLI prints what it received)
// ---------------------------------------------------------------------------

test('worker environment: allowlist + selected account only, foreign absent', { skip: linuxOnly, timeout: 30000 }, async () => {
  process.env.DW_FOREIGN = 'must-not-leak';
  try {
    const w = makeWorld({
      accountEnv: { 'acct-a': { FAKE_ALLOW: 'yes-ordinary' }, 'acct-b': { DW_FOREIGN: 'b-ordinary' } },
      secretEnv: { 'acct-a': { DW_ACCT_SECRET: SECRET_A }, 'acct-b': { DW_FOREIGN_SECRET: 'sk-b-account-secret-xyz' } },
    });
    try {
      const handle = await leasedStart(w);
      const lines: string[] = [];
      handle.onOutput((_s, line) => lines.push(line));
      const exit = await handle.exit;
      assert.equal(exit.reason, 'completed');
      const joined = lines.join('\n');
      // Ordinary selected-account value arrives unredacted; the marked secret
      // arrives too, then is redacted from the stream.
      assert.match(joined, /env:ALLOW=yes-ordinary/);
      assert.match(joined, /env:ACCT=\[REDACTED/);
      assert.ok(!joined.includes('must-not-leak'), 'foreign parent variable leaked: ' + joined);
      assert.ok(!joined.includes('b-ordinary'), "another account's variable leaked: " + joined);
      assert.ok(!joined.includes('sk-b-account-secret-xyz'), "another account's secret leaked: " + joined);
      assert.match(joined, /env:NODE=ABSENT/);
    } finally { closeWorld(w); }
  } finally { delete process.env.DW_FOREIGN; }
});

test('stale account variables are not carried across tasks', { skip: linuxOnly, timeout: 30000 }, async () => {
  const w = makeWorld({
    accountEnv: { 'acct-a': { DW_RUNVAR: 'from-a-ordinary' } },
  });
  try {
    // First start under account A.
    const h1 = await leasedStart(w);
    const l1: string[] = [];
    h1.onOutput((_s, line) => l1.push(line));
    await h1.exit;
    assert.match(l1.join('\n'), /env:RUNVAR=from-a-ordinary/, 'account A variable missing from first task: ' + l1.join('\n'));

    // Complete the task, then lease again and start under account B.
    const leaseA = { owner: w.store.currentLease('t1')!.owner, token: w.store.currentLease('t1')!.token };
    void leaseA;
    // Drive back to leased: running -> awaiting-review is terminal for this
    // start; instead use a fresh task t2 under account B.
    w.controller.createTask({ id: 't2', projectId: 'p1', objective: 'Second', acceptanceCriteria: 'Ok' });
    w.controller.tick();
    const lease2 = w.store.currentLease('t2');
    assert.ok(lease2);
    const checkout2Path = join(w.dir, 'checkout2');
    mkdirSync(checkout2Path, { recursive: true });
    const checkout2: Checkout = { ...w.checkout, path: checkout2Path, writablePaths: [checkout2Path] };
    const h2 = await w.backend.start({
      taskId: 't2',
      lease: { owner: lease2.owner, token: lease2.token },
      candidate: freeCandidate({ account: { id: 'acct-b', signedIn: true } }),
      checkout: checkout2,
      skills: [],
      level: 'L0',
      prompt: 'Second task',
    });
    const l2: string[] = [];
    h2.onOutput((_s, line) => l2.push(line));
    await h2.exit;
    assert.match(l2.join('\n'), /env:RUNVAR=ABSENT/, 'account A variable carried into account B task: ' + l2.join('\n'));
  } finally { closeWorld(w); }
});

// ---------------------------------------------------------------------------
// Output capture, redaction, log failure tolerance
// ---------------------------------------------------------------------------

test('stdout and stderr lines are captured per attempt with their stream recorded', { skip: linuxOnly, timeout: 30000 }, async () => {
  const w = makeWorld();
  try {
    const handle = await leasedStart(w);
    await handle.exit;
    const logPath = join(w.logsRoot, 'tasks', 't1', '1.log');
    assert.ok(existsSync(logPath), 'per-attempt log missing: ' + logPath);
    const text = readFileSync(logPath, 'utf8');
    const rows = text.trim().split('\n').map((l) => JSON.parse(l) as { stream: string; text: string });
    assert.ok(rows.some((r) => r.stream === 'stdout' && r.text.includes('fake-start')), text);
    assert.ok(rows.some((r) => r.stream === 'stderr' && r.text.includes('fake-stderr')), text);
  } finally { closeWorld(w); }
});

test('secret-shaped output is redacted in the log and the streamed copy', { skip: linuxOnly, timeout: 30000 }, async () => {
  const w = makeWorld();
  try {
    // The fake CLI prints its account secret; the adapter must register it and
    // redact it both in the log and on the handle.
    const handle = await leasedStart(w);
    const lines: string[] = [];
    handle.onOutput((_s, line) => lines.push(line));
    await handle.exit;
    const joined = lines.join('\n');
    assert.ok(!joined.includes(SECRET_A), 'secret leaked to stream: ' + joined);
    assert.match(joined, /REDACTED/);
    const logText = readFileSync(join(w.logsRoot, 'tasks', 't1', '1.log'), 'utf8');
    assert.ok(!logText.includes(SECRET_A), 'secret leaked to log: ' + logText);
  } finally { closeWorld(w); }
});

test('log write failure does not kill the task', { skip: linuxOnly, timeout: 30000 }, async () => {
  const failingFs = {
    appendFile() { throw new Error('disk full (test)'); },
    mkdir() { /* ok */ },
    statSize() { return 0; },
    rename() { /* ok */ },
    unlink() { /* ok */ },
    rmdir() { /* ok */ },
    readdir() { return [] as string[]; },
    statMtime() { return null; },
  };
  const w = makeWorld({ loggerFs: failingFs });
  try {
    const handle = await leasedStart(w);
    const exit = await handle.exit;
    assert.equal(exit.reason, 'completed', 'worker must survive log failures');
    assert.ok(w.logger.takeFailureReport(), 'failure should be reported');
  } finally { closeWorld(w); }
});

// ---------------------------------------------------------------------------
// Stop / crash whole-tree kill
// ---------------------------------------------------------------------------

test('stop kills children and grandchildren and is idempotent', { skip: linuxOnly, timeout: 40000 }, async () => {
  const treeFile = join(tmpdir(), `dw-m110-tree-${process.pid}.txt`);
  const w = makeWorld({
    accountEnv: { 'acct-a': { FAKE_TREE: 'yes', FAKE_TREE_FILE: treeFile, FAKE_SLEEP_MS: '30000' } },
  });
  try {
    const handle = await leasedStart(w);
    const lines: string[] = [];
    let grandchildPid = 0;
    handle.onOutput((_s, line) => {
      lines.push(line);
      const m = /grandchild=(\d+)/.exec(line);
      if (m) grandchildPid = Number(m[1]);
    });
    const deadline = Date.now() + 15000;
    while (grandchildPid === 0 && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 100));
    }
    assert.ok(grandchildPid > 0, 'grandchild pid never reported: ' + lines.join('\n'));
    // The grandchild may still be exec'ing when its pid is first reported;
    // wait until it is observably alive (bounded), then stop the tree.
    const aliveDeadline = Date.now() + 5000;
    while (!alive(grandchildPid) && Date.now() < aliveDeadline) {
      await new Promise((r) => setTimeout(r, 100));
    }
    assert.ok(alive(grandchildPid), `grandchild ${grandchildPid} never became alive; lines: ${lines.join(' | ')}`);
    await w.backend.stop(handle, 'operator-stop');
    const exit = await handle.exit;
    assert.equal(exit.reason, 'killed');
    assert.equal(exit.stopReason, 'operator-stop');
    assert.equal(await waitGone(grandchildPid), true, 'grandchild survived stop');
    await w.backend.stop(handle, 'operator-stop'); // idempotent: no throw
    assert.ok(existsSync(w.checkout.path), 'checkout must be kept after stop');
  } finally {
    try { rmSync(treeFile, { force: true }); } catch { /* gone */ }
    closeWorld(w);
  }
});

test('crash keeps the checkout', { skip: linuxOnly, timeout: 30000 }, async () => {
  const w = makeWorld({
    accountEnv: { 'acct-a': { FAKE_EXIT: '7' } },
  });
  try {
    const handle = await leasedStart(w);
    const exit = await handle.exit;
    assert.equal(exit.reason, 'crashed');
    assert.equal(exit.code, 7);
    assert.ok(existsSync(w.checkout.path), 'checkout must be kept after crash');
    assert.equal(w.store.getTask('t1')?.status, 'running', 'adapter must not change task state on exit');
  } finally { closeWorld(w); }
});

// ---------------------------------------------------------------------------
// Exit-reason mapping
// ---------------------------------------------------------------------------

test('killed exits carry the stop reason for every stop reason', { skip: linuxOnly, timeout: 40000 }, async () => {
  for (const reason of ['lease-expired', 'limit-pause', 'controller-shutdown'] as const) {
    const w = makeWorld({ accountEnv: { 'acct-a': { FAKE_SLEEP_MS: '30000' } } });
    try {
      const handle = await leasedStart(w);
      await new Promise((r) => setTimeout(r, 800));
      await w.backend.stop(handle, reason);
      const exit = await handle.exit;
      assert.equal(exit.reason, 'killed', reason);
      assert.equal(exit.stopReason, reason);
    } finally { closeWorld(w); }
  }
});

test('sandbox-unavailable level exits sandbox-unavailable with no process', { skip: linuxOnly, timeout: 30000 }, async () => {
  const w = makeWorld({ sandbox: createSandboxBackend({ which: () => null }) });
  try {
    const handle = await leasedStart(w, { level: 'L1' });
    const exit = await handle.exit;
    assert.equal(exit.reason, 'sandbox-unavailable');
    assert.match(exit.detail ?? '', /bwrap|L1/);
    assert.equal(handle.pid, undefined);
  } finally { closeWorld(w); }
});

// ---------------------------------------------------------------------------
// opencode.json registration
// ---------------------------------------------------------------------------

test('ORC-14: start registers the devweft MCP server through OPENCODE_CONFIG_CONTENT and never writes the work tree', { skip: linuxOnly, timeout: 30000 }, async () => {
  const w = makeWorld();
  try {
    const serverPath = join(w.dir, 'devweft-mcp');
    const { spawnSync } = await import('node:child_process');
    assert.equal(spawnSync('git', ['init', '-q', w.checkout.path]).status, 0);
    // A project's own tracked opencode.json must survive untouched.
    const own = '{"$schema":"https://opencode.ai/config.json","model":"project/own"}\n';
    writeFileSync(join(w.checkout.path, 'opencode.json'), own);
    const handle = await leasedStart(w, { mcpServerPath: [serverPath] });
    await handle.exit;
    assert.equal(readFileSync(join(w.checkout.path, 'opencode.json'), 'utf8'), own, 'tracked opencode.json was overwritten');
    const dumped = join(w.checkout.path, '..', 'occfg.json');
    assert.ok(existsSync(dumped), 'OPENCODE_CONFIG_CONTENT not passed to the agent');
    const cfg = JSON.parse(readFileSync(dumped, 'utf8')) as {
      mcp: Record<string, { type: string; command: string[]; enabled?: boolean; environment: Record<string, string> }>;
    };
    const server = cfg.mcp.devweft;
    assert.ok(server, 'devweft MCP server not registered: ' + JSON.stringify(cfg));
    assert.equal(server.type, 'local');
    assert.deepEqual(server.command, [serverPath]);
    assert.equal(server.enabled, true);
    assert.equal(server.environment.DEVWEFT_TASK_ID, 't1');
    assert.equal(server.environment.DEVWEFT_FENCING_TOKEN, String(w.store.currentLease('t1')?.token ?? ''));
    // The global OpenCode config must never be touched.
    const globalCfg = join(homedir(), '.config', 'opencode', 'opencode.json');
    const before = existsSync(globalCfg) ? readFileSync(globalCfg, 'utf8') : null;
    assert.ok(before === null || !before.includes('DEVWEFT_FENCING_TOKEN'), 'global opencode config was modified');
  } finally { closeWorld(w); }
});

test('free-model-router 8.4: a devweft/* OpenCode worker gets the router provider for that run only', { skip: linuxOnly, timeout: 30000 }, async () => {
  const fixtureKey = '<router-token>';
  const provider = { devweft: { npm: '@ai-sdk/openai-compatible', options: { baseURL: 'http://127.0.0.1:42107/v1', apiKey: fixtureKey }, models: { auto: {}, coding: {} } } };
  const w = makeWorld({ opencodeProviders: () => provider });
  try {
    const serverPath = join(w.dir, 'devweft-mcp');
    const handle = await leasedStart(w, { mcpServerPath: [serverPath], candidate: freeCandidate({ provider: 'devweft', model: 'auto', overlay: { access: 'free-tier', trainsOnPrompts: false } }) });
    await handle.exit;
    const cfg = JSON.parse(readFileSync(join(w.checkout.path, '..', 'occfg.json'), 'utf8')) as { mcp?: Record<string, unknown>; provider?: unknown };
    assert.deepEqual(cfg.provider, provider);
    assert.ok(cfg.mcp?.devweft, 'the MCP server is still registered beside the provider');
    assert.equal(existsSync(join(w.checkout.path, 'opencode.json')), false, 'no opencode.json written');
  } finally { closeWorld(w); }
});

test('opencode-2-7-support: 2.7 gets a private OPENCODE_CONFIG file in the 2.7 layout, no secret in it, removed after exit', { skip: linuxOnly, timeout: 30000 }, async () => {
  const fixtureKey = 'router-token-value-1234';
  const provider = { devweft: { npm: '@ai-sdk/openai-compatible', name: 'DevWeft free router', options: { baseURL: 'http://127.0.0.1:42107/v1', apiKey: fixtureKey }, models: { auto: {}, coding: {} } } };
  const w = makeWorld({ opencodeProviders: () => provider, fakeVersion: '2.7.0' });
  try {
    const serverPath = join(w.dir, 'devweft-mcp');
    const handle = await leasedStart(w, { mcpServerPath: [serverPath], candidate: freeCandidate({ provider: 'devweft', model: 'auto', overlay: { access: 'free-tier', trainsOnPrompts: false } }) });
    await handle.exit;
    const seen = JSON.parse(readFileSync(join(w.checkout.path, '..', 'occfg27.json'), 'utf8')) as { path: string; file: string; key0: string | null; content: string | null; task: string | null };
    assert.equal(seen.content, null, 'OPENCODE_CONFIG_CONTENT is not used for 2.7');
    assert.ok(!seen.path.startsWith(w.checkout.path), 'config file is outside the work tree');
    assert.ok(!seen.file.includes(fixtureKey), 'no secret value in the file');
    const cfg = JSON.parse(seen.file) as { mcp: { servers: Record<string, { type: string; command: string[]; environment: Record<string, string> }> }; providers: Record<string, { package: string; settings: Record<string, unknown> }> };
    assert.deepEqual(cfg.mcp.servers.devweft?.command, [serverPath]);
    assert.equal(cfg.mcp.servers.devweft?.environment.DEVWEFT_TASK_ID, '{env:DEVWEFT_TASK_ID}');
    for (const [k, v] of Object.entries(cfg.mcp.servers.devweft?.environment ?? {})) assert.equal(v, `{env:${k}}`, 'no task value or fencing token in the file');
    assert.equal(seen.task, 't1', 'the referenced value is in the worker env');
    assert.equal(cfg.providers.devweft?.package, '@opencode/ai/providers/openai-compatible');
    assert.equal(cfg.providers.devweft?.settings.baseURL, 'http://127.0.0.1:42107/v1');
    assert.equal(cfg.providers.devweft?.settings.apiKey, '{env:DEVWEFT_OC_KEY_0}');
    assert.equal(seen.key0, fixtureKey);
    assert.equal(existsSync(seen.path), false, 'file removed when the attempt ends');
    assert.equal(existsSync(join(w.checkout.path, 'opencode.json')), false, 'no opencode.json written');
  } finally { closeWorld(w); }
});

test('free-model-router 8.4: a non-router candidate gets no provider block; a stopped router refuses before start', { skip: linuxOnly, timeout: 30000 }, async () => {
  const w = makeWorld({ opencodeProviders: () => ({ devweft: {} }) });
  try {
    const handle = await leasedStart(w, { mcpServerPath: [join(w.dir, 'devweft-mcp')] });
    await handle.exit;
    const cfg = JSON.parse(readFileSync(join(w.checkout.path, '..', 'occfg.json'), 'utf8')) as { provider?: unknown };
    assert.equal(cfg.provider, undefined);
  } finally { closeWorld(w); }
  const off = makeWorld({ opencodeProviders: () => null });
  try {
    await assert.rejects(
      leasedStart(off, { candidate: freeCandidate({ provider: 'devweft', model: 'auto', overlay: { access: 'free-tier', trainsOnPrompts: false } }) }),
      /router-off/,
    );
    assert.ok(off.store.currentLease('t1'), 'the lease is untouched by the refusal');
  } finally { closeWorld(off); }
});

test('cpu-limit kill maps to limit exit reason', { skip: linuxOnly, timeout: 40000 }, async () => {
  const w = makeWorld({
    accountEnv: { 'acct-a': { FAKE_BUSY: 'yes' } },
  });
  try {
    const lease = w.store.currentLease('t1');
    assert.ok(lease);
    const handle = await w.backend.start({
      taskId: 't1',
      lease: { owner: lease.owner, token: lease.token },
      candidate: freeCandidate(),
      checkout: w.checkout,
      skills: [],
      level: 'L0',
      prompt: 'Spin forever',
      limits: { cpuSeconds: 1 },
    });
    const exit = await handle.exit;
    assert.equal(exit.reason, 'limit', JSON.stringify(exit));
  } finally { closeWorld(w); }
});

test('short marked secrets are not registered with the redactor (no output corruption)', { skip: linuxOnly, timeout: 30000 }, async () => {
  const w = makeWorld({
    secretEnv: { 'acct-a': { DW_ACCT_SECRET: 'abc123' } }, // 6 chars: below the registration guard
  });
  try {
    const handle = await leasedStart(w);
    const lines: string[] = [];
    handle.onOutput((_s, line) => lines.push(line));
    const exit = await handle.exit;
    assert.equal(exit.reason, 'completed');
    const joined = lines.join('\n');
    // The short value passes through unredacted and ordinary digits survive.
    assert.match(joined, /args:run --standalone --format json --model fakeprov\/fake-1 --title t1/);
    assert.ok(!joined.includes('[REDACTED:secret]abc'), 'short secret corrupted output: ' + joined);
  } finally { closeWorld(w); }
});

// ---------------------------------------------------------------------------
// Real OpenCode smoke (opt-in only; skipped by default; no model call here)
// ---------------------------------------------------------------------------

test('real OpenCode definition is in range on this host (opt-in)', { skip: process.env.DEVWEFT_REAL_OPENCODE !== '1' }, async () => {
  const r = spawnSync('opencode', ['--version'], { encoding: 'utf8', timeout: 15000 });
  const found = parseVersionOutput(`${r.stdout ?? ''}${r.stderr ?? ''}`);
  assert.ok(found, 'opencode --version output unparsable');
  assert.equal(versionInRange(found, opencodeDefinition().testedRange), true, `opencode ${found} outside tested range`);
});

test('buildTaskPrompt states the contract, skips empty fields and caps its length (R-C02)', () => {
  const p = buildTaskPrompt({ id: 't9', branch: 'task/t9', objective: 'Do X', acceptanceCriteria: 'X works', scopeIn: '  ', scopeOut: null });
  assert.match(p, /task t9, in this git checkout on branch task\/t9/);
  assert.match(p, /Objective:\nDo X/);
  assert.match(p, /Acceptance criteria:\nX works/);
  assert.doesNotMatch(p, /In scope|Out of scope|Expected tests/);
  assert.match(p, /task_complete/);
  const long = buildTaskPrompt({ id: 't', objective: 'y'.repeat(100_000) });
  assert.ok(long.length < 70_000 && long.endsWith('[task contract truncated]'));
});

test('task prompt tells code-mode agents (OpenCode 2.6 execute tool) how to call the DevWeft MCP tools', () => {
  const prompt = buildTaskPrompt({ id: 'T-1', title: 't', objective: 'o' });
  assert.match(prompt, /not shell commands/);
  assert.match(prompt, /await tools\.devweft\.task_complete\(\{\}\)/);
});

test('buildTaskPrompt names the latest reviewer request as the change still to make', () => {
  const p = buildTaskPrompt({ id: 't9-r1-r1', objective: 'Do X', acceptanceCriteria: 'X works\nReviewer requested: remove pyc\nReviewer requested: reject qty 0' });
  assert.match(p, /Latest reviewer request[^\n]*NOT done yet[^\n]*\nreject qty 0/);
  assert.doesNotMatch(buildTaskPrompt({ id: 't1', objective: 'Do X', acceptanceCriteria: 'X works' }), /Latest reviewer request/);
});
