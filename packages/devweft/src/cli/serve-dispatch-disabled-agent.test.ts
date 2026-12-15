// R-U02b (UF-08, design §2; worker-execution delta): dispatching a leased
// task whose agent record is disabled refuses at start — one
// `attempt-refused` event naming `agent-disabled`, no process starts, the
// task stays schedulable (released + blocked, never killed). Real store +
// controller + dispatcher + fake CLI; never a real agent binary.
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
import type { ServeDispatcherOptions } from './serve.ts';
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

test('disabled agent is refused at dispatch with one agent-disabled event; task blocked, lease released (scenario: Disabled agent is refused at start)', { skip: linuxOnly, timeout: 60000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'dw-ru02b-dispatch-'));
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
    chmodSync(fakeCli, 0o755);

    store.insertAgent({ id: 'mycustom', kind: 'custom-cli', displayName: 'Mine', command: [fakeCli, 'run'], sandboxLevel: 'L0', enabled: false });

    const logger = createLogger({
      filePath: join(dir, 'logs', 'controller.jsonl'),
      tasksRoot: join(dir, 'logs', 'tasks'),
    });
    const dispatcherOpts: ServeDispatcherOptions = {
      store, controller, logger,
      checkoutsRoot: join(dir, 'checkouts'),
      runtimeRoot: join(dir, 'runtime'),
      candidates: [freeCandidate()],
      repositories: { p1: repo },
      definitions: [customCliDefinition('mycustom', [fakeCli, 'run'])],
      defaultDefinitionId: 'mycustom',
      resolveAgents: {
        definitions: () => [customCliDefinition('mycustom', [fakeCli, 'run'])],
        isDisabled: (id) => {
          const row = store.getAgent(id);
          return row !== null && !row.enabled;
        },
      },
      level: 'L0',
      sandbox: createSandboxBackend(),
      checkoutProvider: createCheckoutProvider(),
      parentEnv: { PATH: process.env.PATH ?? '/usr/bin:/bin', LANG: 'C.UTF-8' },
    };
    const dispatcher = createServeDispatcher(dispatcherOpts);

    controller.createTask({ id: 't1', projectId: 'p1', objective: 'Build', acceptanceCriteria: 'Pass' });
    controller.tick();
    assert.ok(store.currentLease('t1'), 'task leased');

    const results = await dispatcher.dispatchLeased();
    assert.equal(results.length, 1);
    assert.equal(results[0]?.outcome, 'refused');
    assert.equal(results[0]?.reason, 'agent-disabled');

    const refused = store.listEvents({ taskId: 't1' }).filter((e) => e.kind === 'attempt-refused');
    assert.equal(refused.length, 1, `exactly one refusal event, got ${refused.length}`);
    const payload = refused[0]?.payload as { reason?: unknown } | null;
    assert.equal(payload?.reason, 'agent-disabled');

    // No process started, no attempt recorded, lease released, task blocked
    // (schedulable elsewhere once the owner unblocks / re-enables).
    assert.equal(store.currentLease('t1'), null);
    assert.equal(controller.getTask('t1')?.status, 'blocked');
    assert.equal(store.openAttempt('t1'), null);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
