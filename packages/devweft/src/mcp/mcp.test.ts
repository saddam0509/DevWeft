import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PassThrough } from 'node:stream';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { createController } from '../controller/index.ts';
import type { Controller } from '../controller/index.ts';
import { StaleTokenError } from '../store/index.ts';
import { createMcpServer, handleToolCall } from './index.ts';

// ---------------------------------------------------------------------------
// Harness: real store + controller, in-memory streams. No processes, no
// network, no model calls.
// ---------------------------------------------------------------------------

interface World {
  dir: string;
  store: Store;
  controller: Controller;
  owner: string;
  token: number;
  cleanup(): void;
}

function freeCandidate(id = 'acct-1') {
  return {
    provider: 'acme',
    model: 'tool-1',
    entry: { cost: { input: 0, output: 0 }, tool_call: true, reasoning: true, limit: { context: 128000 } },
    listed: true,
    overlay: { access: 'api-key', trainsOnPrompts: false },
    account: { id, signedIn: true },
  };
}

function makeWorld(): World {
  const dir = mkdtempSync(join(tmpdir(), 'dw-m110-mcp-'));
  const store = openStore(join(dir, 'store.db'));
  const controller = createController(store, {
    candidates: [freeCandidate()],
    projects: [{ id: 'p1', trainingConsent: true }],
  });
  controller.createTask({ id: 't1', projectId: 'p1', objective: 'Build', acceptanceCriteria: 'Pass' });
  controller.tick(); // -> leased
  const lease = store.currentLease('t1');
  assert.ok(lease, 'task should be leased');
  controller.markRunning('t1', lease.owner, lease.token);
  return {
    dir, store, controller, owner: lease.owner, token: lease.token,
    cleanup() { store.close(); rmSync(dir, { recursive: true, force: true }); },
  };
}

interface RpcResponse {
  jsonrpc: string;
  id?: number | string | null;
  result?: Record<string, unknown>;
  error?: { code: number; message: string };
}

function makeSession(w: World) {
  const input = new PassThrough();
  const output = new PassThrough();
  const server = createMcpServer({
    controller: w.controller,
    store: w.store,
    taskId: 't1',
    owner: w.owner,
    token: w.token,
    input,
    output,
  });
  const responses: RpcResponse[] = [];
  let buffer = '';
  output.on('data', (chunk: Buffer) => {
    buffer += chunk.toString('utf8');
    let idx;
    while ((idx = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, idx).trim();
      buffer = buffer.slice(idx + 1);
      if (line) responses.push(JSON.parse(line) as RpcResponse);
    }
  });
  let nextId = 0;
  function send(method: string, params?: unknown): Promise<RpcResponse> {
    const id = ++nextId;
    input.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`no response for ${method}`)), 5000);
      const poll = () => {
        const found = responses.find((r) => r.id === id);
        if (found) { clearTimeout(timer); resolve(found); }
        else setTimeout(poll, 10);
      };
      poll();
    });
  }
  function notify(method: string, params?: unknown): void {
    input.write(JSON.stringify({ jsonrpc: '2.0', method, params }) + '\n');
  }
  return { server, send, notify, responses };
}

// ---------------------------------------------------------------------------
// Protocol
// ---------------------------------------------------------------------------

test('initialize negotiates and tools/list advertises task_complete, checkpoint, knowledge.search and browser.check', async () => {
  const w = makeWorld();
  try {
    const s = makeSession(w);
    const init = await s.send('initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'test', version: '0' } });
    assert.ok(init.result, JSON.stringify(init));
    assert.equal((init.result as { protocolVersion?: string }).protocolVersion, '2024-11-05');
    s.notify('notifications/initialized', {});
    const list = await s.send('tools/list', {});
    const tools = (list.result?.tools ?? []) as Array<{ name: string }>;
    assert.deepEqual(tools.map((t) => t.name).sort(), ['browser.check', 'checkpoint', 'knowledge.search', 'task.notes', 'task_complete']);
    const ping = await s.send('ping', {});
    assert.ok(ping.result);
    s.server.close();
  } finally { w.cleanup(); }
});

test('unknown tool returns an error and changes nothing', async () => {
  const w = makeWorld();
  try {
    const s = makeSession(w);
    const res = await s.send('tools/call', { name: 'bogus', arguments: {} });
    assert.ok(res.error, JSON.stringify(res));
    assert.equal(w.store.getTask('t1')?.status, 'running');
    assert.equal(w.store.latestCheckpoint('t1'), null);
    s.server.close();
  } finally { w.cleanup(); }
});

// ---------------------------------------------------------------------------
// Fenced tool semantics through the real controller
// ---------------------------------------------------------------------------

test('task_complete with the current token passes the fencing check and queues review', async () => {
  const w = makeWorld();
  try {
    const s = makeSession(w);
    const res = await s.send('tools/call', { name: 'task_complete', arguments: {} });
    assert.ok(res.result, JSON.stringify(res));
    assert.equal(w.store.getTask('t1')?.status, 'awaiting-review');
    assert.equal(w.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'review-queued').length, 1);
    s.server.close();
  } finally { w.cleanup(); }
});

test('checkpoint with the current token saves a row and keeps the task running', async () => {
  const w = makeWorld();
  try {
    const s = makeSession(w);
    const res = await s.send('tools/call', {
      name: 'checkpoint',
      arguments: { state: { step: 1 }, progress: 'half done' },
    });
    assert.ok(res.result, JSON.stringify(res));
    assert.equal(w.store.getTask('t1')?.status, 'running');
    const cp = w.store.latestCheckpoint('t1');
    assert.ok(cp);
    assert.deepEqual(cp.state, { step: 1 });
    assert.equal(cp.progress, 'half done');
    s.server.close();
  } finally { w.cleanup(); }
});

test('checkpoint with stopWork moves the task to checkpointed', async () => {
  const w = makeWorld();
  try {
    const s = makeSession(w);
    const res = await s.send('tools/call', {
      name: 'checkpoint',
      arguments: { state: { step: 2 }, stopWork: true },
    });
    assert.ok(res.result, JSON.stringify(res));
    assert.equal(w.store.getTask('t1')?.status, 'checkpointed');
    s.server.close();
  } finally { w.cleanup(); }
});

test('task_complete with a stale token is refused with no state change', async () => {
  const w = makeWorld();
  try {
    const s = makeSession({ ...w, token: 999 } as World);
    const res = await s.send('tools/call', { name: 'task_complete', arguments: {} });
    // Tool error (MCP isError) or JSON-RPC error; either way no state change.
    const isErr = Boolean(res.error) || (res.result as { isError?: boolean } | undefined)?.isError === true;
    assert.ok(isErr, JSON.stringify(res));
    assert.equal(w.store.getTask('t1')?.status, 'running');
    assert.equal(w.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'review-queued').length, 0);
    s.server.close();
  } finally { w.cleanup(); }
});

test('checkpoint with a stale token is refused and saves nothing', async () => {
  const w = makeWorld();
  try {
    const s = makeSession({ ...w, token: 999 } as World);
    const res = await s.send('tools/call', {
      name: 'checkpoint',
      arguments: { state: { step: 1 } },
    });
    const isErr = Boolean(res.error) || (res.result as { isError?: boolean } | undefined)?.isError === true;
    assert.ok(isErr, JSON.stringify(res));
    assert.equal(w.store.latestCheckpoint('t1'), null);
    assert.equal(w.store.getTask('t1')?.status, 'running');
    s.server.close();
  } finally { w.cleanup(); }
});

test('handleToolCall surfaces StaleTokenError text for a stale checkpoint', async () => {
  const w = makeWorld();
  try {
    async function act() {
      await handleToolCall(
        { controller: w.controller, store: w.store, taskId: 't1', owner: w.owner, token: 424242 },
        'checkpoint',
        { state: {} },
      );
    }
    await assert.rejects(act, StaleTokenError);
    assert.equal(w.store.latestCheckpoint('t1'), null);
  } finally { w.cleanup(); }
});
