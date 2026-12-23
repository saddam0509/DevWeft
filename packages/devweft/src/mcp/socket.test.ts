import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PassThrough } from 'node:stream';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { createController } from '../controller/index.ts';
import type { Controller } from '../controller/index.ts';
import {
  createAttemptSocketServer,
  attemptSocketPath,
  createSocketForwarder,
  identityFromEnv,
} from './index.ts';

// M1-12: the stdio MCP child forwards checkpoint/task_complete over a
// per-attempt Unix socket with a 32-byte capability; only the controller
// process mutates the store. Wrong capability, unknown tools and stale
// attempts are refused (stale attempts counted durably).

function freeCandidate() {
  return {
    provider: 'acme', model: 'tool-1',
    entry: { cost: { input: 0, output: 0 }, tool_call: true, reasoning: true, limit: { context: 128000 } },
    listed: true, overlay: { access: 'api-key', trainsOnPrompts: false },
    account: { id: 'acct-1', signedIn: true },
  };
}

interface World {
  dir: string; store: Store; controller: Controller;
  owner: string; token: number; cleanup(): void;
}

function makeWorld(): World {
  const dir = mkdtempSync(join(tmpdir(), 'dw-m112-mcp-'));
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

const capability = () => randomBytes(32).toString('hex');

async function listen(w: World, cap: string) {
  const server = createAttemptSocketServer({
    runtimeRoot: w.dir, attemptId: 't1-1',
    taskId: 't1', owner: w.owner, token: w.token, capability: cap,
    controller: w.controller, store: w.store,
  });
  await server.listen();
  return server;
}

/** Drive the stdio frontend over in-memory streams, one JSON-RPC request. */
async function forward(w: World, cap: string, method: string, params?: unknown): Promise<Record<string, unknown>> {
  const input = new PassThrough();
  const output = new PassThrough();
  const fwd = createSocketForwarder({
    socketPath: attemptSocketPath(w.dir, 't1-1'),
    capability: cap,
    input, output,
  });
  const lines: string[] = [];
  let buffer = '';
  output.on('data', (c: Buffer) => {
    buffer += c.toString('utf8');
    let i;
    while ((i = buffer.indexOf('\n')) >= 0) { lines.push(buffer.slice(0, i).trim()); buffer = buffer.slice(i + 1); }
  });
  input.write(JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) + '\n');
  const deadline = Date.now() + 5000;
  while (lines.length === 0 && Date.now() < deadline) await new Promise((r) => setTimeout(r, 10));
  fwd.close();
  assert.ok(lines[0], 'forwarder produced no response');
  return JSON.parse(lines[0] as string) as Record<string, unknown>;
}

test('socket path is <runtime>/attempts/<attempt-id>.sock with 0700 dir and 0600 socket', async () => {
  const w = makeWorld();
  try {
    const server = await listen(w, capability());
    const path = attemptSocketPath(w.dir, 't1-1');
    if (process.platform === 'win32') {
      assert.ok(path.startsWith('\\\\.\\pipe\\devweft-'), path);
    } else {
      assert.equal(path, join(w.dir, 'attempts', 't1-1.sock'));
    }
    assert.ok(existsSync(path));
    if (process.platform !== 'win32') {
      assert.equal(statSync(join(w.dir, 'attempts')).mode & 0o777, 0o700);
      assert.equal(statSync(path).mode & 0o777, 0o600);
    }
    await server.close();
    assert.equal(existsSync(path), false, 'socket unlinked on attempt end');
  } finally { w.cleanup(); }
});

test('valid checkpoint over the socket is recorded by the controller; worker env has no DB path', async () => {
  const w = makeWorld();
  const cap = capability();
  const server = await listen(w, cap);
  try {
    const res = await forward(w, cap, 'tools/call', {
      name: 'checkpoint', arguments: { state: { step: 3 }, progress: 'half' },
    });
    assert.ok(res.result, JSON.stringify(res));
    const cp = w.store.latestCheckpoint('t1');
    assert.ok(cp);
    assert.deepEqual(cp.state, { step: 3 });
    assert.equal(w.store.getTask('t1')?.status, 'running');
    // The stdio child's identity comes from env and never carries a DB path.
    const identity = identityFromEnv({
      DEVWEFT_TASK_ID: 't1', DEVWEFT_OWNER: w.owner,
      DEVWEFT_FENCING_TOKEN: String(w.token),
      DEVWEFT_ATTEMPT_SOCKET: attemptSocketPath(w.dir, 't1-1'),
      DEVWEFT_ATTEMPT_CAPABILITY: cap,
      DEVWEFT_CONTROLLER_DB: '/must/not/appear',
    });
    assert.equal('controllerDbPath' in identity, false);
    assert.equal(identity.socketPath, attemptSocketPath(w.dir, 't1-1'));
  } finally { await server.close(); w.cleanup(); }
});

test('wrong capability is refused and records nothing', async () => {
  const w = makeWorld();
  const cap = capability();
  const server = await listen(w, cap);
  try {
    const res = await forward(w, capability(), 'tools/call', {
      name: 'checkpoint', arguments: { state: { evil: true } },
    });
    const flat = JSON.stringify(res);
    assert.doesNotMatch(flat, /checkpoint saved/);
    assert.equal(w.store.latestCheckpoint('t1'), null);
    assert.equal(w.store.getTask('t1')?.status, 'running');
  } finally { await server.close(); w.cleanup(); }
});

test('only checkpoint, task_complete and knowledge.search are accepted on the attempt socket', async () => {
  const w = makeWorld();
  const cap = capability();
  const server = await listen(w, cap);
  try {
    const res = await forward(w, cap, 'tools/call', { name: 'bogus', arguments: {} });
    assert.ok(res.error || (res.result as { isError?: boolean })?.isError, JSON.stringify(res));
    assert.equal(w.store.latestCheckpoint('t1'), null);
  } finally { await server.close(); w.cleanup(); }
});

test('stale attempt after re-lease is refused and counted', async () => {
  const w = makeWorld();
  const cap = capability();
  const server = await listen(w, cap); // bound to the (owner, token) of attempt 1
  try {
    // Simulate interruption + re-lease: release attempt 1, lease attempt 2.
    w.store.releaseLease('t1', w.owner, w.token);
    const lease2 = w.store.acquireLease({ taskId: 't1', owner: 'new-owner', ttlMs: 60000 });
    assert.ok(lease2);
    const before = w.store.refusedWriteCount();
    const res = await forward(w, cap, 'tools/call', {
      name: 'checkpoint', arguments: { state: { late: true } },
    });
    const isErr = Boolean(res.error) || (res.result as { isError?: boolean } | undefined)?.isError === true;
    assert.ok(isErr, JSON.stringify(res));
    assert.equal(w.store.latestCheckpoint('t1'), null);
    assert.ok(w.store.refusedWriteCount() > before, 'stale refusal is counted');
    assert.equal(
      w.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'stale-writer').length >= 1,
      true,
      'stale refusal recorded as an event',
    );
  } finally { await server.close(); w.cleanup(); }
});

test('task_complete over the socket queues review through the controller', async () => {
  const w = makeWorld();
  const cap = capability();
  const server = await listen(w, cap);
  try {
    const res = await forward(w, cap, 'tools/call', { name: 'task_complete', arguments: {} });
    assert.ok(res.result, JSON.stringify(res));
    assert.equal(w.store.getTask('t1')?.status, 'awaiting-review');
  } finally { await server.close(); w.cleanup(); }
});

test('attempt socket path stays under the unix sun_path limit for long task ids', () => {
  if (process.platform === 'win32') return;
  const root = '/tmp/devweft-home-with-a-fairly-deep-path/data/runtime';
  const short = attemptSocketPath(root, 't1-1');
  assert.equal(short, `${root}/attempts/t1-1.sock`, 'short ids keep the readable name');
  const long = attemptSocketPath(root, 'add-search-to-the-notes-list-483316-1');
  assert.ok(Buffer.byteLength(long) <= 100, long);
  assert.equal(long, attemptSocketPath(root, 'add-search-to-the-notes-list-483316-1'), 'stable for the same attempt');
  assert.notEqual(long, attemptSocketPath(root, 'add-search-to-the-notes-list-483316-2'), 'distinct per attempt');
});
