import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { createController } from '../controller/index.ts';
import type { Controller } from '../controller/index.ts';
import { createAttemptSocketServer, attemptSocketPath } from '../mcp/index.ts';
import { VERSION } from '../index.ts';
import { mcpLaunchCommand, MCP_STDIO_SUBCOMMAND } from './index.ts';

// M8-04 correction: the per-checkout opencode.json must register an MCP
// launch command a REAL agent CLI can spawn. The argv's first element is
// the running executable; source mode appends the mcp/main.ts path, SEA
// mode appends the hidden `mcp-stdio` subcommand. The spawn test below
// builds the command exactly as written to opencode.json, spawns it with
// no shell, and proves an MCP `initialize` handshake answers over stdio.

function freeCandidate() {
  return {
    provider: 'acme', model: 'tool-1',
    entry: { cost: { input: 0, output: 0 }, tool_call: true, reasoning: true, limit: { context: 128000 } },
    listed: true, overlay: { access: 'api-key', trainsOnPrompts: false },
    account: { id: 'acct-1', signedIn: true },
  };
}

interface World {
  dir: string;
  store: Store;
  controller: Controller;
  owner: string;
  token: number;
  cleanup(): void;
}

function makeWorld(): World {
  const dir = mkdtempSync(join(tmpdir(), 'dw-mcp-launch-'));
  const store = openStore(join(dir, 'store.db'));
  const controller = createController(store, {
    candidates: [freeCandidate()],
    projects: [{ id: 'p1', trainingConsent: true }],
  });
  controller.createTask({ id: 't1', projectId: 'p1', objective: 'Build', acceptanceCriteria: 'Pass' });
  controller.tick();
  const lease = store.currentLease('t1');
  assert.ok(lease);
  controller.markRunning('t1', lease.owner, lease.token);
  return {
    dir, store, controller, owner: lease.owner, token: lease.token,
    cleanup() { store.close(); rmSync(dir, { recursive: true, force: true }); },
  };
}

test('source-mode launch command is [execPath, mcp/main.ts] (scenario: MCP launch command is spawnable)', () => {
  const cmd = mcpLaunchCommand({ isSea: false });
  assert.equal(cmd[0], process.execPath, 'first element is the running executable');
  assert.equal(cmd.length, 2);
  const entrypoint = cmd[1] as string;
  assert.ok(entrypoint.endsWith(join('mcp', 'main.ts')), `entrypoint is the mcp/main.ts file: ${entrypoint}`);
  assert.ok(existsSync(entrypoint), 'entrypoint exists on disk in source mode');
});

test('SEA-mode launch command is [execPath, mcp-stdio] (scenario: MCP launch command is spawnable)', () => {
  assert.deepEqual(mcpLaunchCommand({ isSea: true }), [process.execPath, MCP_STDIO_SUBCOMMAND]);
  assert.deepEqual(
    mcpLaunchCommand({ isSea: true, execPath: '/opt/devweft/devweft' }),
    ['/opt/devweft/devweft', 'mcp-stdio'],
    'injected executable is honoured',
  );
  assert.equal(MCP_STDIO_SUBCOMMAND, 'mcp-stdio');
});

test('the written launch command spawns and answers MCP initialize (scenario: Real agent CLI can start the MCP server)', { timeout: 30000 }, async () => {
  const w = makeWorld();
  const capability = randomBytes(32).toString('hex');
  const socketServer = createAttemptSocketServer({
    runtimeRoot: w.dir,
    attemptId: 't1-1',
    taskId: 't1',
    owner: w.owner,
    token: w.token,
    capability,
    controller: w.controller,
    store: w.store,
  });
  await socketServer.listen();
  const socketPath = attemptSocketPath(w.dir, 't1-1');
  assert.ok(existsSync(socketPath), 'attempt socket listening');

  // Build the command exactly as the adapters write it to opencode.json.
  const command = mcpLaunchCommand({ isSea: false });
  const child: ChildProcess = spawn(command[0] as string, command.slice(1), {
    stdio: ['pipe', 'pipe', 'pipe'],
    env: {
      ...process.env,
      DEVWEFT_TASK_ID: 't1',
      DEVWEFT_OWNER: w.owner,
      DEVWEFT_FENCING_TOKEN: String(w.token),
      DEVWEFT_CHECKOUT_PATH: w.dir,
      DEVWEFT_ATTEMPT_SOCKET: socketPath,
      DEVWEFT_ATTEMPT_CAPABILITY: capability,
    },
  });
  let stderr = '';
  child.stderr?.on('data', (c: Buffer) => { stderr += c.toString('utf8'); });
  try {
    const initFrame = JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'opencode-test', version: '0' } },
    }) + '\n';
    child.stdin?.write(initFrame);

    const line = await new Promise<string>((resolvePromise, reject) => {
      let buf = '';
      const timer = setTimeout(() => reject(new Error(`no initialize reply within 10s (stderr so far: ${stderr.slice(0, 500)})`)), 10_000);
      child.stdout?.on('data', (c: Buffer) => {
        buf += c.toString('utf8');
        const idx = buf.indexOf('\n');
        if (idx >= 0) {
          clearTimeout(timer);
          resolvePromise(buf.slice(0, idx));
        }
      });
      child.once('exit', (code) => {
        clearTimeout(timer);
        reject(new Error(`MCP child exited (${code}) before answering initialize (stderr: ${stderr.slice(0, 500)})`));
      });
    });

    const reply = JSON.parse(line) as {
      jsonrpc: string;
      id: number;
      result?: { serverInfo?: { name: string; version: string }; protocolVersion?: string };
      error?: { message: string };
    };
    assert.equal(reply.jsonrpc, '2.0');
    assert.equal(reply.id, 1);
    assert.equal(reply.error, undefined, `well-formed result, no error: ${line}`);
    assert.equal(reply.result?.serverInfo?.name, 'devweft');
    assert.equal(reply.result?.serverInfo?.version, VERSION);
    assert.equal(VERSION, '0.1.0');
  } finally {
    child.stdin?.end();
    child.kill('SIGTERM');
    await socketServer.close();
    w.cleanup();
  }
});
