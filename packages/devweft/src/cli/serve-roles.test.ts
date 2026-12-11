import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { openStore } from '../store/index.ts';
import { createController } from '../controller/index.ts';
import { createCheckoutProvider } from '../checkout/index.ts';
import { createSandboxBackend } from '../sandbox/index.ts';
import { createLogger } from '../log/index.ts';
import { createServeDispatcher } from './serve.ts';
import type { ServeDispatcherOptions } from './serve.ts';
import type { Candidate, ModelEntry } from '../models/index.ts';
import { defaultRolesConfig } from '../roles/index.ts';
import type { RolesConfig } from '../roles/index.ts';

// M9-04 (ADR-041 decision 6): the dispatcher chooses the worker model
// from the coder role chain when set; a blocked chain refuses the
// launch naming the role; an empty chain keeps today's resolution.

const linuxOnly = process.platform !== 'linux';

const freeToolEntry: ModelEntry = { cost: { input: 0, output: 0 }, tool_call: true, reasoning: true, limit: { context: 128000 } };

function freeCandidate(model: string, over: Partial<Candidate> = {}): Candidate {
  return {
    provider: 'fakeprov',
    model,
    entry: freeToolEntry,
    listed: true,
    overlay: { access: 'api-key', trainsOnPrompts: false },
    account: { id: 'acct-a', signedIn: true },
    ...over,
  };
}

// Fake agent CLI that records the --model it was launched with.
const FAKE_CLI = `#!/usr/bin/env node
const args = process.argv.slice(2);
if (args[0] === '--version') { console.log('opencode v2.4.4'); process.exit(0); }
const mi = args.indexOf('--model');
console.log('fake-brief model=' + (mi >= 0 ? args[mi + 1] : 'none'));
process.exit(0);
`;

function coderChain(...chain: string[]): RolesConfig {
  const base = defaultRolesConfig();
  return {
    version: 1,
    assignments: base.assignments.map((a) => (a.role === 'coder' ? { ...a, chain } : a)),
  };
}

function setup(roles: () => RolesConfig) {
  const dir = mkdtempSync(join(tmpdir(), 'dw-m904-roles-'));
  const store = openStore(join(dir, 'store.db'));
  const candidates = [freeCandidate('first-1'), freeCandidate('second-2')];
  const controller = createController(store, {
    candidates,
    projects: [{ id: 'p1', trainingConsent: true }],
  });
  const repo = join(dir, 'repo');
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
    candidates,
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
    roles,
  };
  const dispatcher = createServeDispatcher(dispatcherOpts);
  return { dir, store, controller, dispatcher };
}

function closeAll(s: ReturnType<typeof setup>) {
  s.store.close();
  rmSync(s.dir, { recursive: true, force: true });
}

test('coder chain primary is launched, lease owner unchanged', { skip: linuxOnly, timeout: 60000 }, async () => {
  const s = setup(() => coderChain('fakeprov/second-2'));
  try {
    s.controller.createTask({ id: 't1', projectId: 'p1', objective: 'Build', acceptanceCriteria: 'Pass' });
    s.controller.tick();
    const lease = s.store.currentLease('t1');
    assert.ok(lease);
    // The controller leased to the first pool candidate; the coder
    // chain chooses the launch model (second), fencing unchanged.
    assert.equal(lease.owner, 'fakeprov/first-1/acct-a');
    const results = await s.dispatcher.dispatchLeased();
    assert.equal(results.length, 1);
    assert.equal(results[0]?.outcome, 'launched');
    const launched = s.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'attempt-launched');
    assert.equal(launched.length, 1);
    await s.dispatcher.shutdown();
  } finally { closeAll(s); }
});

test('blocked coder chain refuses the launch naming the role', { skip: linuxOnly, timeout: 60000 }, async () => {
  const s = setup(() => coderChain('fakeprov/missing-0'));
  try {
    s.controller.createTask({ id: 't1', projectId: 'p1', objective: 'Build', acceptanceCriteria: 'Pass' });
    s.controller.tick();
    const lease = s.store.currentLease('t1');
    assert.ok(lease, 'task leased from the pool');
    const results = await s.dispatcher.dispatchLeased();
    assert.equal(results.length, 1);
    assert.equal(results[0]?.outcome, 'refused');
    assert.equal(results[0]?.reason, 'no-eligible-candidate');
    const refused = s.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'attempt-refused');
    assert.equal(refused.length, 1);
    const payload = refused[0]?.payload as { reason?: string; role?: string };
    assert.equal(payload.reason, 'no-eligible-candidate');
    assert.equal(payload.role, 'coder');
    await s.dispatcher.shutdown();
  } finally { closeAll(s); }
});

test('empty coder chain keeps today\'s resolution (lease-owner candidate launches)', { skip: linuxOnly, timeout: 60000 }, async () => {
  const s = setup(() => defaultRolesConfig());
  try {
    s.controller.createTask({ id: 't1', projectId: 'p1', objective: 'Build', acceptanceCriteria: 'Pass' });
    s.controller.tick();
    assert.ok(s.store.currentLease('t1'));
    const results = await s.dispatcher.dispatchLeased();
    assert.equal(results.length, 1);
    assert.equal(results[0]?.outcome, 'launched');
    await s.dispatcher.shutdown();
  } finally { closeAll(s); }
});
