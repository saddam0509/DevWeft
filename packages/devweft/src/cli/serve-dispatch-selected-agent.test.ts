// R-U02b review item 9: dispatch must honour the SELECTED agent. The
// old `launchDefinitionId` always resolved to default/first, so a
// registered custom-cli agent could never launch in production. Here the
// dispatcher is wired through the registry seam with TWO definitions —
// the default opencode AND a custom-cli selected via
// `resolveAgents.selectedDefinitionId` — and the launched attempt must
// name the custom agent (durably, in `attempts.agent_id`).
// Real store + controller + dispatcher + fake CLIs; never real binaries.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import { openStore } from '../store/index.ts';
import { createController } from '../controller/index.ts';
import { createCheckoutProvider } from '../checkout/index.ts';
import { createSandboxBackend } from '../sandbox/index.ts';
import { createLogger } from '../log/index.ts';
import { customCliDefinition, opencodeDefinition } from '../execution/index.ts';
import type { AgentCliDefinition } from '../execution/index.ts';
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

const FAKE_CLI = (name: string, version = '1.2.3') => `#!/usr/bin/env node
const args = process.argv.slice(2);
if (args[0] === '--version') { console.log('${name} ${version}'); process.exit(0); }
console.log('ran-${name}');
process.exit(0);
`;

test('selected custom-cli agent is dispatched, never swapped for the default (review item 9)', { skip: linuxOnly, timeout: 60000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'dw-ru02b-selected-'));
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

    const writeFake = (name: string): string => {
      const p = join(dir, name);
      writeFileSync(p, FAKE_CLI(name).replace('#!/usr/bin/env node', '#!' + process.execPath), 'utf8');
      chmodSync(p, 0o755);
      return p;
    };
    const defaultCli = writeFake('defaultcli');
    const customCli = writeFake('mycustomcli');

    // The registered custom agent (enabled ⇒ the selected agent serve
    // derives; here the seam names it directly, as runServe does).
    store.insertAgent({ id: 'mycustom', kind: 'custom-cli', displayName: 'Mine', command: [customCli, 'run'], sandboxLevel: 'L0', enabled: true });

    const defaultDef: AgentCliDefinition = { ...opencodeDefinition(), command: defaultCli };
    const customDef = customCliDefinition('mycustom', [customCli, 'run']);
    const allDefs: AgentCliDefinition[] = [defaultDef, customDef];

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
      definitions: allDefs,
      defaultDefinitionId: 'opencode',
      resolveAgents: {
        definitions: () => allDefs,
        isDisabled: (id) => {
          const row = store.getAgent(id);
          return row !== null && !row.enabled;
        },
        selectedDefinitionId: () => 'mycustom',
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
    assert.equal(results[0]?.outcome, 'launched', `expected launch, got ${JSON.stringify(results[0])}`);

    // The SELECTED custom agent ran — durably: the attempt row names it.
    // (The fake exits at once, so the row is already closed; read the
    // durable attempts table directly, as audit consumers would.)
    const attempts = store.listEvents({ taskId: 't1' }).filter((e) => e.kind === 'attempt-launched');
    assert.equal(attempts.length, 1);
    const raw = new DatabaseSync(join(dir, 'store.db'), { readOnly: true });
    try {
      const row = raw.prepare('SELECT agent_id FROM attempts WHERE task_id = ? ORDER BY id DESC LIMIT 1').get('t1') as { agent_id: string | null } | undefined;
      assert.equal(row?.agent_id, 'mycustom', 'the custom agent launched, not the default opencode');
    } finally {
      raw.close();
    }
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a selected definition that does not resolve still falls back to the default (review item 9)', { skip: linuxOnly, timeout: 60000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'dw-ru02b-selected-gone-'));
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

    const defaultCli = join(dir, 'defaultcli');
    writeFileSync(defaultCli, FAKE_CLI('defaultcli', '2.4.4').replace('#!/usr/bin/env node', '#!' + process.execPath), 'utf8');
    chmodSync(defaultCli, 0o755);
    const defaultDef: AgentCliDefinition = { ...opencodeDefinition(), command: defaultCli };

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
      definitions: [defaultDef],
      defaultDefinitionId: 'opencode',
      resolveAgents: {
        definitions: () => [defaultDef],
        isDisabled: () => false,
        // The selected agent was deleted between selection and dispatch:
        // resolution must fall back to the default, never refuse to launch
        // on a stale id (the spec scenario refuses only for DISABLED).
        selectedDefinitionId: () => 'ghost-cli',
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
    assert.equal(results[0]?.outcome, 'launched', `fallback launch expected, got ${JSON.stringify(results[0])}`);
    const raw = new DatabaseSync(join(dir, 'store.db'), { readOnly: true });
    try {
      const row = raw.prepare('SELECT agent_id FROM attempts WHERE task_id = ? ORDER BY id DESC LIMIT 1').get('t1') as { agent_id: string | null } | undefined;
      assert.equal(row?.agent_id, 'opencode');
    } finally {
      raw.close();
    }
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
