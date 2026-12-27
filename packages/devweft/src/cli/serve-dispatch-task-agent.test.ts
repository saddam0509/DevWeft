// live-agent-sessions (ORC-02): a task that names its agent CLI and model runs
// on that CLI's real headless adapter, with the model and the DevWeft MCP
// server on its argv; an unknown agent id refuses, never silently swaps.
// Real store + controller + dispatcher + fake CLIs; never real binaries.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { openStore } from '../store/index.ts';
import { createController } from '../controller/index.ts';
import { createCheckoutProvider } from '../checkout/index.ts';
import { createSandboxBackend } from '../sandbox/index.ts';
import { createLogger } from '../log/index.ts';
import { adapterDefinition, cliAdapter, opencodeDefinition } from '../execution/index.ts';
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



const RECORDING_CLI = (argsFile: string) => `#!${process.execPath}
const args = process.argv.slice(2);
if (args[0] === '--version') { console.log('2.1.0 (Fake)'); process.exit(0); }
require('node:fs').writeFileSync(${JSON.stringify(argsFile)}, JSON.stringify(args));
process.exit(0);
`;

async function run(agentId: string, model: string | undefined): Promise<{ outcome: string | undefined; reason?: string | undefined; args: string[] | null; agent: string | null }> {
  const dir = mkdtempSync(join(tmpdir(), 'dw-task-agent-'));
  const store = openStore(join(dir, 'store.db'));
  try {
    const controller = createController(store, { candidates: [freeCandidate()], projects: [{ id: 'p1', trainingConsent: true }] });
    const repo = join(dir, 'repo');
    mkdirSync(repo, { recursive: true });
    const git = (args: string[]) => {
      const r = spawnSync('git', args, { cwd: repo, encoding: 'utf8', env: { ...process.env, HOME: dir } });
      assert.equal(r.status, 0, `git ${args.join(' ')}: ${r.stderr}`);
    };
    git(['init', '-q', '-b', 'main']);
    git(['config', 'user.email', 't@example.invalid']);
    git(['config', 'user.name', 't']);
    writeFileSync(join(repo, 'README.md'), 'hello\n', 'utf8');
    git(['add', 'README.md']);
    git(['commit', '-qm', 'init']);
    const argsFile = join(dir, 'args.json');
    const fake = (name: string): string => {
      const p = join(dir, name);
      writeFileSync(p, RECORDING_CLI(argsFile), 'utf8');
      chmodSync(p, 0o755);
      return p;
    };
    const defaultDef: AgentCliDefinition = { ...opencodeDefinition(), command: fake('opencode-fake'), testedRange: '>=0.0.0' };
    const claudeDef = adapterDefinition(cliAdapter('claude-code') as NonNullable<ReturnType<typeof cliAdapter>>, fake('claude'));
    const defs = [defaultDef, claudeDef];
    const opts: ServeDispatcherOptions = {
      store, controller,
      logger: createLogger({ filePath: join(dir, 'logs', 'controller.jsonl'), tasksRoot: join(dir, 'logs', 'tasks') }),
      checkoutsRoot: join(dir, 'checkouts'), runtimeRoot: join(dir, 'runtime'),
      candidates: [freeCandidate()], repositories: { p1: repo },
      definitions: defs, defaultDefinitionId: 'opencode',
      resolveAgents: { definitions: () => defs, isDisabled: () => false, selectedDefinitionId: () => undefined },
      level: 'L0', sandbox: createSandboxBackend(), checkoutProvider: createCheckoutProvider(),
      parentEnv: { PATH: process.env.PATH ?? '/usr/bin:/bin', LANG: 'C.UTF-8' },
      mcpServerPath: ['/usr/bin/node', '/x/devweft.ts', 'mcp'],
    };
    const dispatcher = createServeDispatcher(opts);
    controller.createTask({ id: 't1', projectId: 'p1', objective: 'Build', acceptanceCriteria: 'Pass', agentId, ...(model !== undefined ? { model } : {}) });
    controller.tick();
    const results = await dispatcher.dispatchLeased();
    for (let i = 0; i < 50; i++) {
      try { readFileSync(argsFile); break; } catch { await new Promise((r) => setTimeout(r, 50)); }
    }
    let args: string[] | null = null;
    try { args = JSON.parse(readFileSync(argsFile, 'utf8')) as string[]; } catch { /* never ran */ }
    const launched = store.listEvents({ taskId: 't1' }).some((e) => e.kind === 'attempt-launched');
    return { outcome: results[0]?.outcome, reason: (results[0] as { reason?: string } | undefined)?.reason, args, agent: launched ? agentId : null };
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
}

test('a task naming claude-code + model runs claude headless with --model and the MCP config', { skip: linuxOnly, timeout: 60000 }, async () => {
  const r = await run('claude-code', 'opus');
  assert.equal(r.outcome, 'launched', JSON.stringify(r));
  assert.ok(r.args, 'the claude fake ran');
  const args = r.args as string[];
  assert.deepEqual(args.slice(0, 6), ['-p', '--output-format', 'stream-json', '--verbose', '--permission-mode', 'acceptEdits']);
  assert.equal(args[args.indexOf('--model') + 1], 'opus');
  assert.ok(!args.some((a) => a.startsWith('fakeprov/')), 'the OpenCode candidate route never reaches claude');
  const mcp = JSON.parse(args[args.indexOf('--mcp-config') + 1] as string) as { mcpServers: { devweft: { command: string; env: Record<string, string> } } };
  assert.equal(mcp.mcpServers.devweft.command, '/usr/bin/node');
  assert.equal(mcp.mcpServers.devweft.env.DEVWEFT_TASK_ID, 't1');
});

test('a task naming an unknown agent is refused, never swapped for the default', { skip: linuxOnly, timeout: 60000 }, async () => {
  const r = await run('ghost-cli', undefined);
  assert.equal(r.outcome, 'refused');
  assert.match(String(r.reason), /unknown agent-CLI definition: ghost-cli/);
  assert.equal(r.args, null, 'no CLI ran');
});

test('controller refuses an agentId or model that could act as a flag', () => {
  const dir = mkdtempSync(join(tmpdir(), 'dw-task-agent-v-'));
  const store = openStore(join(dir, 'store.db'));
  try {
    const controller = createController(store, { candidates: [freeCandidate()], projects: [{ id: 'p1', trainingConsent: true }] });
    assert.throws(() => controller.createTask({ id: 'a', projectId: 'p1', agentId: '--evil' }), /agentId must match/);
    assert.throws(() => controller.createTask({ id: 'b', projectId: 'p1', model: '--dangerously-skip-permissions' }), /model must match/);
    controller.createTask({ id: 'c', projectId: 'p1', agentId: 'codex', model: 'gpt-5.5' });
    assert.equal(store.getTask('c')?.agentId, 'codex');
    controller.editTask('c', 'owner', { agentId: '', model: '' });
    assert.equal(store.getTask('c')?.agentId, null, "'' clears back to the default selection");
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('discovered agent rows stored as ~/… are migrated to absolute paths; custom rows untouched', async () => {
  const { migrateTildeAgentCommands } = await import('./serve.ts');
  const dir = mkdtempSync(join(tmpdir(), 'dw-tilde-'));
  const store = openStore(join(dir, 'store.db'));
  try {
    store.insertAgent({ id: 'claude-code', kind: 'discovered', command: ['~/.local/bin/claude'], sandboxLevel: 'L1', enabled: true });
    store.insertAgent({ id: 'mine', kind: 'custom-cli', command: ['/opt/mine'], sandboxLevel: 'L1', enabled: true });
    const home = join('/home', 'u');
    assert.deepEqual(migrateTildeAgentCommands(store, home), ['claude-code']);
    assert.deepEqual(store.getAgent('claude-code')?.command, [join(home, '.local/bin/claude')]);
    assert.deepEqual(store.getAgent('mine')?.command, ['/opt/mine']);
    assert.deepEqual(migrateTildeAgentCommands(store, '/home/u'), [], 'idempotent');
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
