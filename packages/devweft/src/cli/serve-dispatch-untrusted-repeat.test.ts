// An agent executable that fails its trust check at start (here: world-
// writable) is refused, but the lease stays and the 1 s serve loop retries it.
// Each pass must not write a new `attempt-refused` event: one per lease,
// attempt and reason. Real store + controller + dispatcher + fake CLI; the
// fake CLI never runs.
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
import { customCliDefinition } from '../execution/index.ts';
import { createServeDispatcher } from './serve.ts';
import type { Candidate } from '../models/index.ts';

const linuxOnly = process.platform !== 'linux';

function freeCandidate(): Candidate {
  return {
    provider: 'fakeprov', model: 'fake-1',
    entry: { cost: { input: 0, output: 0 }, tool_call: true, reasoning: true, limit: { context: 128000 } },
    listed: true, overlay: { access: 'api-key', trainsOnPrompts: false },
    account: { id: 'acct-a', signedIn: true },
  };
}

const FAKE_CLI = `#!/usr/bin/env node
const args = process.argv.slice(2);
if (args[0] === '--version') { console.log('mycustomcli 1.2.3'); process.exit(0); }
console.log('should-not-run');
process.exit(0);
`;

test('an untrusted executable records one refusal per reason across repeated passes', { skip: linuxOnly }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'dw-untrusted-repeat-'));
  const store = openStore(join(dir, 'store.db'));
  try {
    const controller = createController(store, {
      candidates: [freeCandidate()],
      projects: [{ id: 'p1', trainingConsent: true }],
    });
    const repo = join(dir, 'repo');
    mkdirSync(repo, { recursive: true });
    const git = (args: string[]) => {
      const r = spawnSync('git', args, { cwd: repo, encoding: 'utf8', env: { ...process.env, PATH: process.env.PATH ?? '/usr/bin:/bin', HOME: dir } });
      assert.equal(r.status, 0, `git ${args.join(' ')}: ${r.stderr}`);
    };
    git(['init', '-q', '-b', 'main']);
    git(['config', 'user.email', 't@example.invalid']);
    git(['config', 'user.name', 't']);
    writeFileSync(join(repo, 'README.md'), 'hello\n', 'utf8');
    git(['add', 'README.md']);
    git(['commit', '-qm', 'init']);

    const fakeCli = join(dir, 'mycustomcli');
    writeFileSync(fakeCli, FAKE_CLI.replace('#!/usr/bin/env node', '#!' + process.execPath), 'utf8');
    chmodSync(fakeCli, 0o777); // world-writable: fails the executable trust check

    store.insertAgent({ id: 'mycustom', kind: 'custom-cli', displayName: 'Mine', command: [fakeCli, 'run'], sandboxLevel: 'L0', enabled: true });
    const logger = createLogger({ filePath: join(dir, 'logs', 'controller.jsonl'), tasksRoot: join(dir, 'logs', 'tasks') });
    const dispatcher = createServeDispatcher({
      store, controller, logger,
      checkoutsRoot: join(dir, 'checkouts'),
      runtimeRoot: join(dir, 'runtime'),
      candidates: [freeCandidate()],
      repositories: { p1: repo },
      definitions: [customCliDefinition('mycustom', [fakeCli, 'run'])],
      defaultDefinitionId: 'mycustom',
      resolveAgents: {
        definitions: () => [customCliDefinition('mycustom', [fakeCli, 'run'])],
        isDisabled: () => false,
      },
      level: 'L0',
      sandbox: createSandboxBackend(),
      checkoutProvider: createCheckoutProvider(),
      parentEnv: { PATH: process.env.PATH ?? '/usr/bin:/bin', LANG: 'C.UTF-8' },
    });
    try {
      controller.createTask({ id: 't1', projectId: 'p1', objective: 'Build', acceptanceCriteria: 'Pass' });
      controller.tick();
      assert.ok(store.currentLease('t1'), 'task leased');
      for (let pass = 0; pass < 5; pass += 1) await dispatcher.dispatchLeased();
      const reasons = store.listEvents({ taskId: 't1' })
        .filter((e) => e.kind === 'attempt-refused')
        .map((e) => String((e.payload as { reason?: unknown } | null)?.reason));
      assert.ok(reasons.some((r) => r.startsWith('agent-executable-untrusted')), `the untrusted refusal is recorded (got ${JSON.stringify(reasons)})`);
      assert.equal(new Set(reasons).size, reasons.length, `no refusal repeats across 5 passes (got ${JSON.stringify(reasons)})`);
      assert.ok(reasons.length <= 2, `at most the audit event and the start refusal (got ${reasons.length})`);
    } finally {
      await dispatcher.shutdown().catch(() => undefined);
    }
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
