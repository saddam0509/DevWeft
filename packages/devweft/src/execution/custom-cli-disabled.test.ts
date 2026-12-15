// R-U02b (UF-08, design §2/§5; worker-execution delta): a disabled agent
// record is never started — `ExecutionBackend.start` refuses with
// `agent-disabled` BEFORE any state change (no process, lease untouched,
// the task stays schedulable) — and a `custom-cli` definition built from a
// registered argv template starts through the same leased sandbox path
// (argv array, `shell: false`, no vault/token vars in the env allowlist).
// Real store + controller + fake CLI script; never a real agent binary.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PassThrough, Readable } from 'node:stream';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { createController } from '../controller/index.ts';
import type { Controller } from '../controller/index.ts';
import { createSandboxBackend } from '../sandbox/index.ts';
import type { SandboxBackend, SandboxLevel, SandboxSpec } from '../sandbox/index.ts';
import { createLogger } from '../log/index.ts';
import type { Logger } from '../log/index.ts';
import type { Checkout } from '../checkout/index.ts';
import type { Candidate } from '../models/index.ts';
import {
  createProcessExecutionBackend,
  checkExecutableTrust,
  customCliDefinition,
  opencodeDefinition,
  StartRefusedError,
  type AgentCliDefinition,
  type ExecutionBackend,
  type ExecutionHandle,
} from './index.ts';

const linuxOnly = process.platform !== 'linux';
const VAULTY = 'DW_VAULT_SHOULD_NOT_LEAK';

const FAKE_CLI = `#!/usr/bin/env node
const args = process.argv.slice(2);
if (args[0] === '--version' || args[0] === '-v') { console.log('mycustomcli 1.2.3'); process.exit(0); }
console.log('custom-start');
console.log('args:' + args.join(' '));
console.log('env:VAULT=' + (process.env.${VAULTY} ?? 'ABSENT'));
console.log('env:TOKEN=' + (process.env.DW_TOKEN ?? 'ABSENT'));
setTimeout(() => process.exit(0), Number(process.env.FAKE_SLEEP_MS ?? '0'));
`;

interface World {
  dir: string;
  store: Store;
  controller: Controller;
  checkout: Checkout;
  logger: Logger;
  fakeCli: string;
}

function freeCandidate(): Candidate {
  return {
    provider: 'fakeprov',
    model: 'fake-1',
    entry: { cost: { input: 0, output: 0 }, tool_call: true, reasoning: true, limit: { context: 128000 } },
    listed: true,
    overlay: { access: 'api-key', trainsOnPrompts: false },
    account: { id: 'acct-a', signedIn: true },
  };
}

function makeWorld(): World {
  const dir = mkdtempSync(join(tmpdir(), 'dw-ru02b-exec-'));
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
  const logger = createLogger({ filePath: join(dir, 'logs', 'devweft.log'), tasksRoot: join(dir, 'logs', 'tasks') });
  const fakeCli = join(dir, 'mycustomcli');
  writeFileSync(fakeCli, FAKE_CLI.replace('#!/usr/bin/env node', '#!' + process.execPath), 'utf8');
  chmodSync(fakeCli, 0o755);
  return { dir, store, controller, checkout, logger, fakeCli };
}

function closeWorld(w: World): void {
  w.store.close();
  rmSync(w.dir, { recursive: true, force: true });
}

function startOpts(w: World, over: Partial<Parameters<ExecutionBackend['start']>[0]> = {}) {
  const lease = w.store.currentLease('t1');
  assert.ok(lease, 'lease missing');
  return {
    taskId: 't1',
    lease: { owner: lease.owner, token: lease.token },
    candidate: freeCandidate(),
    checkout: w.checkout,
    skills: [] as string[],
    level: 'L0' as const,
    prompt: 'Do the task',
    ...over,
  };
}

function collected(w: World, handle: ExecutionHandle): Promise<{ stdout: string; exitCode: number | null }> {
  return handle.exit.then(async (e) => {
    // Attempt stdout is captured in the per-attempt log file (the same
    // surface execution.test.ts asserts on); rows flush on exit.
    await new Promise((r) => setTimeout(r, 50));
    const logPath = join(w.dir, 'logs', 'tasks', 't1', '1.log');
    const text = readFileSync(logPath, 'utf8');
    const rows = text.trim().split('\n').filter(Boolean).map((l) => JSON.parse(l) as { stream: string; text: string });
    const stdout = rows.filter((r) => r.stream === 'stdout').map((r) => r.text).join('\n');
    return { stdout, exitCode: e.code };
  });
}

test('disabled agent is refused at start; lease untouched, no process (scenario: Disabled agent is refused at start)', { skip: linuxOnly }, async () => {
  const w = makeWorld();
  try {
    const definition = customCliDefinition('mycustom', [w.fakeCli, 'run']);
    const backend = createProcessExecutionBackend({
      sandbox: createSandboxBackend(),
      controller: w.controller,
      logger: w.logger,
      definitions: [definition],
      defaultDefinitionId: definition.id,
      parentEnv: { PATH: process.env.PATH ?? '/usr/bin:/bin', [VAULTY]: 'vault-secret-value' },
      isAgentDisabled: (id) => id === 'mycustom',
    });
    const before = w.store.currentLease('t1');
    assert.ok(before);
    await assert.rejects(
      backend.start(startOpts(w)),
      (err: unknown) => {
        assert.ok(err instanceof StartRefusedError);
        assert.match(err.message, /agent-disabled/);
        return true;
      },
    );
    // Task stays leased/schedulable: same lease, no attempt recorded.
    const after = w.store.currentLease('t1');
    assert.equal(after?.token, before.token);
    assert.equal(w.controller.getTask('t1')?.status, 'leased');
    assert.equal(w.store.openAttempt('t1')?.pid, null);
  } finally {
    closeWorld(w);
  }
});

test('custom-cli definition launches via the leased sandbox path with literal argv and allowlisted env (scenario: Leased custom agent starts with its argv template)', { skip: linuxOnly }, async () => {
  const w = makeWorld();
  try {
    const definition = customCliDefinition('mycustom', [w.fakeCli, 'run', '--fast']);
    const backend = createProcessExecutionBackend({
      sandbox: createSandboxBackend(),
      controller: w.controller,
      logger: w.logger,
      definitions: [definition],
      defaultDefinitionId: definition.id,
      parentEnv: { PATH: process.env.PATH ?? '/usr/bin:/bin', [VAULTY]: 'vault-secret-value', DW_TOKEN: 'tok-value' },
      isAgentDisabled: () => false,
    });
    const handle = await backend.start(startOpts(w));
    const { stdout, exitCode } = await collected(w, handle);
    assert.equal(exitCode, 0);
    assert.match(stdout, /custom-start/);
    // Template argv is literal, prompt appended last; no shell expansion.
    assert.match(stdout, /args:run --fast Do the task/);
    // Sandbox env allowlist: no vault/token variables leak through.
    assert.match(stdout, /env:VAULT=ABSENT/);
    assert.match(stdout, /env:TOKEN=ABSENT/);
    assert.equal(w.controller.getTask('t1')?.status, 'running');
  } finally {
    closeWorld(w);
  }
});

test('customCliDefinition refuses an empty argv (registration-time shape, defensive)', () => {
  assert.throws(() => customCliDefinition('bad', []), /no executable/);
  const def: AgentCliDefinition = customCliDefinition('x', ['/abs/cli', 'run']);
  assert.equal(def.command, '/abs/cli');
  assert.deepEqual(def.buildArgs({ model: 'p/m', title: 'T', prompt: 'P' }), ['run', 'P']);
  // The built-in definition is untouched by the custom builder.
  assert.equal(opencodeDefinition().id, 'opencode');
});

// ---------------------------------------------------------------------------
// R-U02b review items 4–5: executable trust re-check at start, and the
// effective sandbox level = max(caller level, agent level, floor).
// ---------------------------------------------------------------------------

/** Spec-capturing fake sandbox: records every run's level + spec, spawns
 *  nothing. With `answerVersion`, `--version` probes get a parseable
 *  version line so the real probe path (no `fakeVersion`) can complete. */
function capturingSandbox(opts: { answerVersion?: boolean } = {}): { backend: SandboxBackend; runs: SandboxLevel[]; specs: SandboxSpec[] } {
  const runs: SandboxLevel[] = [];
  const specs: SandboxSpec[] = [];
  const backend: SandboxBackend = {
    async levels() {
      return [
        { level: 'L0', available: true, label: 'L0 (reduced isolation)' },
        { level: 'L1', available: true, label: 'L1' },
        { level: 'L2', available: true, label: 'L2 (sealed)' },
      ];
    },
    async run(spec: SandboxSpec, level: SandboxLevel) {
      runs.push(level);
      specs.push(spec);
      const stdout = new PassThrough();
      const isVersionProbe = opts.answerVersion === true && (spec.args ?? []).includes('--version');
      if (isVersionProbe) stdout.write('mycustomcli 1.2.3\n');
      stdout.end();
      // Resolve exit on a macrotick so an immediately-resolved promise
      // cannot win the race against the stdout 'data' emission (a real
      // process flushes stdout before it exits).
      const exit = new Promise<{ code: number; signal: null; reason: 'completed' }>((resolve) => {
        setTimeout(() => resolve({ code: 0, signal: null, reason: 'completed' }), 1);
      });
      return {
        pid: 424242,
        level,
        label: level,
        stdout: stdout as unknown as NodeJS.ReadableStream,
        stderr: Readable.from([]),
        stdin: new PassThrough() as unknown as NodeJS.WritableStream,
        exit,
        stop: async () => { },
        detail: 'capturing fake',
      };
    },
  };
  return { backend, runs, specs };
}

function trustWorld(): { w: World; definition: AgentCliDefinition } {
  const w = makeWorld();
  const definition: AgentCliDefinition = { ...customCliDefinition('mycustom', [w.fakeCli, 'run']) };
  return { w, definition };
}

test('executable trust: chmod/world-writable or parent-writable changes after registration refuse the start, audited (review item 4)', { skip: linuxOnly }, async () => {
  const { w, definition } = trustWorld();
  try {
    assert.equal(checkExecutableTrust(w.fakeCli), null, 'fixture passes registration trust');

    // Registration-time trust is not enough: the binary becomes
    // world-writable AFTER registration — start must re-run the checks.
    chmodSync(w.fakeCli, 0o777);
    const audited: Array<{ taskId: string; agentId: string; reason: string }> = [];
    const backend = createProcessExecutionBackend({
      sandbox: createSandboxBackend(),
      controller: w.controller,
      logger: w.logger,
      definitions: [definition],
      defaultDefinitionId: definition.id,
      parentEnv: { PATH: process.env.PATH ?? '/usr/bin:/bin' },
      isAgentDisabled: () => false,
      onExecutableUntrusted: (input) => { audited.push(input); },
    });
    const before = w.store.currentLease('t1');
    assert.ok(before);
    await assert.rejects(
      backend.start(startOpts(w)),
      (err: unknown) => {
        assert.ok(err instanceof StartRefusedError);
        assert.match(err.message, /agent-executable-untrusted/);
        assert.match(err.message, /group- or world-writable/);
        return true;
      },
    );
    assert.equal(audited.length, 1, 'the audit sink fired exactly once');
    assert.equal(audited[0]?.agentId, 'mycustom');
    assert.equal(audited[0]?.taskId, 't1');
    // No state change: lease untouched, task still leased, no attempt.
    assert.equal(w.store.currentLease('t1')?.token, before.token);
    assert.equal(w.controller.getTask('t1')?.status, 'leased');
    assert.equal(w.store.openAttempt('t1')?.pid, null);

    // Restore the file; make the PARENT directory group-writable instead
    // (another user could swap the binary wholesale) — still refused.
    chmodSync(w.fakeCli, 0o755);
    chmodSync(w.dir, 0o775);
    assert.match(checkExecutableTrust(w.fakeCli) ?? '', /directory/);
    await assert.rejects(
      backend.start(startOpts(w)),
      (err: unknown) => {
        assert.ok(err instanceof StartRefusedError);
        assert.match(err.message, /agent-executable-untrusted/);
        return true;
      },
    );
    assert.equal(audited.length, 2);

    // Restore trust: the same start now passes the gate (far enough to
    // reach the lease fence — the stubbed store lease is still current).
    chmodSync(w.dir, 0o755);
    assert.equal(checkExecutableTrust(w.fakeCli), null);
    const handle = await backend.start(startOpts(w));
    const { stdout, exitCode } = await collected(w, handle);
    assert.equal(exitCode, 0);
    assert.match(stdout, /custom-start/);
  } finally {
    try { chmodSync(w.dir, 0o755); } catch { /* already restored */ }
    closeWorld(w);
  }
});

test('executable trust seam: a changed-since-registration verdict refuses before the spawn (re-review item 4)', { skip: linuxOnly }, async () => {
  const { w, definition } = trustWorld();
  try {
    const { backend: sandbox, runs } = capturingSandbox();
    let audited = 0;
    const backend = createProcessExecutionBackend({
      sandbox,
      controller: w.controller,
      logger: w.logger,
      definitions: [definition],
      defaultDefinitionId: definition.id,
      parentEnv: { PATH: process.env.PATH ?? '/usr/bin:/bin' },
      isAgentDisabled: () => false,
      executableCheck: () => 'executable "/x" is not owned by the current user or root',
      onExecutableUntrusted: () => { audited += 1; },
      fakeVersion: '1.2.3',
    });
    await assert.rejects(
      backend.start(startOpts(w)),
      (err: unknown) => {
        assert.ok(err instanceof StartRefusedError);
        assert.match(err.message, /agent-executable-untrusted/);
        return true;
      },
    );
    assert.equal(audited, 1, 'the post-version-probe check fired exactly once (the start never got further)');
    assert.deepEqual(runs, [], 'no sandbox run happened: refused before the spawn (the version probe is faked here)');
    // The refusal is BEFORE the lease fence: no state change.
    assert.equal(w.controller.getTask('t1')?.status, 'leased');
  } finally {
    closeWorld(w);
  }
});

// Re-review item 4 (the architect's core ask): the trust check also runs
// IMMEDIATELY BEFORE the spawn — after the version probe and after all
// the pre-spawn prep — so a binary swapped/chmodded DURING the gates is
// refused with the window to the exec minimal. The seam passes the
// post-version check and fails the pre-spawn one; the only sandbox run
// must be the version probe, never the task spawn.
test('executable trust: a swap during the gates is caught by the pre-spawn re-check (re-review item 4)', { skip: linuxOnly }, async () => {
  const { w, definition } = trustWorld();
  try {
    const { backend: sandbox, runs, specs } = capturingSandbox({ answerVersion: true });
    let calls = 0;
    let audited = 0;
    let runsAtFirstCheck = -1;
    let runsAtSecondCheck = -1;
    const backend = createProcessExecutionBackend({
      sandbox,
      controller: w.controller,
      logger: w.logger,
      definitions: [definition],
      defaultDefinitionId: definition.id,
      parentEnv: { PATH: process.env.PATH ?? '/usr/bin:/bin' },
      isAgentDisabled: () => false,
      executableCheck: () => {
        calls += 1;
        if (calls === 1) runsAtFirstCheck = runs.length;
        if (calls === 2) runsAtSecondCheck = runs.length;
        return calls === 1 ? null : 'executable "/x" became group- or world-writable during start';
      },
      onExecutableUntrusted: () => { audited += 1; },
    });
    const before = w.store.currentLease('t1');
    assert.ok(before);
    await assert.rejects(
      backend.start(startOpts(w)),
      (err: unknown) => {
        assert.ok(err instanceof StartRefusedError);
        assert.match(err.message, /agent-executable-untrusted/);
        assert.match(err.message, /during start/);
        return true;
      },
    );
    assert.equal(calls, 2, 'checked after the version probe AND again immediately before the spawn');
    assert.ok(runsAtFirstCheck >= 1, 'first check ran AFTER the version probe had run the binary');
    assert.ok(specs.some((s) => (s.args ?? []).includes('--version')), 'the version probe is the only run so far');
    assert.equal(runsAtSecondCheck, runs.length, 'no run between the pre-spawn check and the refusal');
    assert.equal(audited, 1, 'only the failing (pre-spawn) call audited');
    assert.equal(runs.length, 1, 'only the version probe ran; the task spawn never happened');
    assert.ok((specs[0]?.args ?? []).includes('--version'), 'the single run was the version probe');
    // The pre-spawn refusal lands AFTER the lease fence ran; cleanup must
    // not leak a running process (no live handle, no pid recorded).
    assert.equal(w.store.openAttempt('t1')?.pid, null);
    assert.equal(w.controller.getTask('t1')?.status, 'running', 'lease fence ran before the pre-spawn check');
  } finally {
    closeWorld(w);
  }
});

// Re-review item 4: with the REAL fs check, a chmod that lands BETWEEN
// the version probe and the spawn is still refused (the pre-spawn
// comparison, not just the post-probe one, catches it).
test('executable trust: chmod after registration is refused by the real check (re-review items 4–5)', { skip: linuxOnly }, async () => {
  const { w } = trustWorld();
  try {
    assert.equal(checkExecutableTrust(w.fakeCli), null, 'fixture passes registration trust');

    // A root-owned 0755 system binary (re-review item 5) is judged by the
    // same writable/parent rules — a group-writable one refuses even
    // though its uid would pass.
    chmodSync(w.fakeCli, 0o775);
    assert.match(checkExecutableTrust(w.fakeCli) ?? '', /group- or world-writable/);
    chmodSync(w.fakeCli, 0o755);

    // A group-writable PARENT refuses too (a swap-under-us vector).
    chmodSync(w.dir, 0o775);
    assert.match(checkExecutableTrust(w.fakeCli) ?? '', /directory/);
    chmodSync(w.dir, 0o755);
    assert.equal(checkExecutableTrust(w.fakeCli), null);
  } finally {
    try { chmodSync(w.dir, 0o755); chmodSync(w.fakeCli, 0o755); } catch { /* already restored */ }
    closeWorld(w);
  }
});

test('effective level is max(caller, agent, floor): a stronger agent level escalates dispatch (review item 5)', { skip: linuxOnly }, async () => {
  const { w, definition } = trustWorld();
  try {
    const { backend: sandbox, runs } = capturingSandbox();
    const strong: AgentCliDefinition = { ...definition, sandboxLevel: 'L1' };
    const backend = createProcessExecutionBackend({
      sandbox,
      controller: w.controller,
      logger: w.logger,
      definitions: [strong],
      defaultDefinitionId: strong.id,
      parentEnv: { PATH: process.env.PATH ?? '/usr/bin:/bin' },
      isAgentDisabled: () => false,
      executableCheck: () => null,
      fakeVersion: '1.2.3',
    });
    const handle = await backend.start(startOpts(w, { level: 'L0' }));
    assert.equal(handle.level, 'L1', 'agent L1 escalates an L0 caller level');
    assert.ok(runs.length >= 1);
    assert.equal(runs[runs.length - 1], 'L1');
    assert.equal(w.controller.getTask('t1')?.status, 'running');
  } finally {
    closeWorld(w);
  }
});

test('effective level never drops below the configured floor (review item 5)', { skip: linuxOnly }, async () => {
  const { w, definition } = trustWorld();
  try {
    const { backend: sandbox, runs } = capturingSandbox();
    const weak: AgentCliDefinition = { ...definition, sandboxLevel: 'L0' };
    const backend = createProcessExecutionBackend({
      sandbox,
      controller: w.controller,
      logger: w.logger,
      definitions: [weak],
      defaultDefinitionId: weak.id,
      parentEnv: { PATH: process.env.PATH ?? '/usr/bin:/bin' },
      isAgentDisabled: () => false,
      executableCheck: () => null,
      sandboxFloor: 'L1',
      fakeVersion: '1.2.3',
    });
    const handle = await backend.start(startOpts(w, { level: 'L0' }));
    assert.equal(handle.level, 'L1', 'floor L1 beats caller+agent L0');
    assert.equal(runs[runs.length - 1], 'L1');
    assert.equal(w.controller.getTask('t1')?.status, 'running');
  } finally {
    closeWorld(w);
  }
});

test('effective level: a stronger caller level is never weakened by the agent declaration (review item 5)', { skip: linuxOnly }, async () => {
  const { w, definition } = trustWorld();
  try {
    const { backend: sandbox } = capturingSandbox();
    const weak: AgentCliDefinition = { ...definition, sandboxLevel: 'L0' };
    const backend = createProcessExecutionBackend({
      sandbox,
      controller: w.controller,
      logger: w.logger,
      definitions: [weak],
      defaultDefinitionId: weak.id,
      parentEnv: { PATH: process.env.PATH ?? '/usr/bin:/bin' },
      isAgentDisabled: () => false,
      executableCheck: () => null,
      fakeVersion: '1.2.3',
    });
    const handle = await backend.start(startOpts(w, { level: 'L2' }));
    assert.equal(handle.level, 'L2');
    assert.equal(w.controller.getTask('t1')?.status, 'running');
  } finally {
    closeWorld(w);
  }
});
