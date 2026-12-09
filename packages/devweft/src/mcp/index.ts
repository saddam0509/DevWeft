// DevWeft-hosted MCP task-tool server (ADR-014, ADR-017, ADR-018, ADR-038;
// M1-12 single-writer forwarding): the stdio child never opens the database.
// It forwards `checkpoint`/`task_complete` over a per-attempt Unix socket to
// the controller process, which alone mutates the store. The socket lives at
// `<runtime root>/attempts/<attempt-id>.sock` (directory 0700, socket 0600)
// and each request proves possession of a 32-byte per-attempt capability
// (compared with `timingSafeEqual`); the controller accepts only those two
// tools, for that attempt's task/owner/token, and unlinks the socket when
// the attempt ends. The stdio frontend still speaks plain JSON-RPC
// (`initialize`, `tools/list`, `tools/call`) to the agent CLI. Node built-ins
// only; no packages; no network beyond the local socket.
import { createServer, connect as netConnect } from 'node:net';
import type { Server, Socket } from 'node:net';
import { createHash, timingSafeEqual } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { StaleTokenError } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import type { Controller } from '../controller/index.ts';
import type { Readable, Writable } from 'node:stream';

export interface McpIdentity {
  taskId: string;
  owner: string;
  token: number;
  /** Per-attempt Unix socket the stdio child forwards to (M1-12). */
  socketPath?: string;
  /** 32-byte per-attempt capability (hex), from the environment only. */
  capability?: string;
}

export interface McpServerOptions extends McpIdentity {
  controller: Controller;
  store: Store;
  input: Readable;
  output: Writable;
}

export interface McpServerHandle {
  close(): void;
}

export interface ToolOutcome {
  ok: boolean;
  text: string;
  data?: Record<string, unknown>;
}

/** Apply one tool call through the controller's fenced methods. */
export function handleToolCall(
  ctx: { controller: Controller; store: Store; taskId: string; owner: string; token: number },
  tool: string,
  args: Record<string, unknown>,
): ToolOutcome {
  if (tool === 'task_complete') {
    ctx.controller.completeTask(ctx.taskId, ctx.owner, ctx.token);
    const row = ctx.store.getTask(ctx.taskId);
    return {
      ok: true,
      text: `task ${ctx.taskId} queued for review`,
      data: { status: row?.status ?? 'awaiting-review' },
    };
  }
  if (tool === 'checkpoint') {
    const stopWork = args.stopWork === true;
    const saved = ctx.controller.checkpoint(ctx.taskId, ctx.owner, ctx.token, {
      state: args.state ?? {},
      progress: typeof args.progress === 'string' ? args.progress : null,
      evidenceRef: typeof args.evidenceRef === 'string' ? args.evidenceRef : null,
      stopWork,
    });
    const row = ctx.store.getTask(ctx.taskId);
    return {
      ok: true,
      text: stopWork ? `checkpoint saved; task ${ctx.taskId} stopped (checkpointed)` : `checkpoint saved (id ${saved.id}); task keeps running`,
      data: { checkpointId: saved.id, status: row?.status ?? 'running' },
    };
  }
  throw new Error(`unknown tool: ${tool}`);
}

const TOOLS = [
  {
    name: 'task_complete',
    description: 'Mark the current task complete and queue it for review. Requires committed work on the task branch.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'checkpoint',
    description: 'Save a checkpoint of worker state. With stopWork true the task stops after saving (checkpointed); otherwise it keeps running.',
    inputSchema: {
      type: 'object',
      properties: {
        state: { type: 'object', description: 'Worker state to persist (JSON).' },
        progress: { type: 'string', description: 'Short progress note.' },
        evidenceRef: { type: 'string', description: 'Reference to evidence.' },
        stopWork: { type: 'boolean', description: 'Stop work after saving this checkpoint.' },
      },
      required: ['state'],
    },
  },
] as const;

interface JsonRpcRequest {
  jsonrpc?: string;
  id?: number | string | null;
  method?: string;
  params?: Record<string, unknown>;
}

/** Run the MCP server over the given streams until they close. */
export function createMcpServer(options: McpServerOptions): McpServerHandle {
  const { controller, store, taskId, owner, token, input, output } = options;
  let buffer = '';
  let closed = false;

  function reply(id: number | string | null | undefined, result: Record<string, unknown>): void {
    if (closed) return;
    output.write(JSON.stringify({ jsonrpc: '2.0', id: id ?? null, result }) + '\n');
  }
  function fail(id: number | string | null | undefined, code: number, message: string): void {
    if (closed) return;
    output.write(JSON.stringify({ jsonrpc: '2.0', id: id ?? null, error: { code, message } }) + '\n');
  }
  function toolResult(text: string, isError: boolean, data?: Record<string, unknown>): Record<string, unknown> {
    const result: Record<string, unknown> = {
      content: [{ type: 'text', text }],
      isError,
    };
    if (data) result.structuredContent = data;
    return result;
  }

  function handleLine(line: string): void {
    let req: JsonRpcRequest;
    try {
      req = JSON.parse(line) as JsonRpcRequest;
    } catch {
      fail(null, -32700, 'parse error');
      return;
    }
    const id = req.id;
    const method = req.method ?? '';
    const params = (req.params ?? {}) as Record<string, unknown>;
    if (method.startsWith('notifications/')) return; // notifications have no id

    if (method === 'initialize') {
      const requested = typeof params.protocolVersion === 'string' ? params.protocolVersion : '2024-11-05';
      reply(id, {
        protocolVersion: requested,
        capabilities: { tools: {} },
        serverInfo: { name: 'devweft', version: '0.1.0' },
      });
      return;
    }
    if (method === 'ping') {
      reply(id, {});
      return;
    }
    if (method === 'tools/list') {
      reply(id, { tools: TOOLS.map((t) => ({ ...t })) });
      return;
    }
    if (method === 'tools/call') {
      const name = params.name;
      const args = (params.arguments ?? {}) as Record<string, unknown>;
      if (typeof name !== 'string' || name === '') {
        fail(id, -32602, 'tools/call requires a tool name');
        return;
      }
      if (name !== 'task_complete' && name !== 'checkpoint') {
        fail(id, -32601, `unknown tool: ${name}`);
        return;
      }
      try {
        const outcome = handleToolCall({ controller, store, taskId, owner, token }, name, args);
        reply(id, toolResult(outcome.text, !outcome.ok, outcome.data));
      } catch (err) {
        if (err instanceof StaleTokenError) {
          reply(id, toolResult(`refused: stale fencing token for task ${taskId} (${err.message})`, true));
          return;
        }
        const text = err instanceof Error ? err.message : String(err);
        if (/not declared|requires status|IllegalTransition/.test(text)) {
          reply(id, toolResult(`refused: ${text}`, true));
          return;
        }
        fail(id, -32603, text);
      }
      return;
    }
    fail(id, -32601, `method not found: ${method}`);
  }

  const onData = (chunk: Buffer) => {
    buffer += chunk.toString('utf8');
    let idx;
    while ((idx = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, idx).trim();
      buffer = buffer.slice(idx + 1);
      if (line) handleLine(line);
    }
  };
  input.on('data', onData);

  return {
    close() {
      closed = true;
      input.off('data', onData);
    },
  };
}

/** Identity from the environment the process adapter registers for the worker. */
export function identityFromEnv(env: Record<string, string | undefined>): McpIdentity {
  const taskId = env.DEVWEFT_TASK_ID ?? '';
  const owner = env.DEVWEFT_OWNER ?? '';
  const tokenRaw = env.DEVWEFT_FENCING_TOKEN ?? '';
  const token = /^\d+$/.test(tokenRaw) ? Number(tokenRaw) : NaN;
  if (!taskId || !owner || !Number.isInteger(token)) {
    throw new Error('DEVWEFT_TASK_ID, DEVWEFT_OWNER and DEVWEFT_FENCING_TOKEN must be set');
  }
  const identity: McpIdentity = { taskId, owner, token };
  const socketPath = env.DEVWEFT_ATTEMPT_SOCKET ?? '';
  if (socketPath !== '') identity.socketPath = socketPath;
  const capability = env.DEVWEFT_ATTEMPT_CAPABILITY ?? '';
  if (capability !== '') identity.capability = capability;
  return identity;
}

// ---------------------------------------------------------------------------
// M1-12: per-attempt controller socket (single writer)
// ---------------------------------------------------------------------------

/** `<runtime root>/attempts/<attempt-id>.sock` for one attempt (M1-12, design). */
export function attemptSocketPath(runtimeRoot: string, attemptId: string): string {
  return join(runtimeRoot, 'attempts', `${attemptId}.sock`);
}

export interface AttemptSocketServerOptions extends McpIdentity {
  runtimeRoot: string;
  attemptId: string;
  capability: string;
  controller: Controller;
  store: Store;
}

export interface AttemptSocketServerHandle {
  listen(): Promise<void>;
  close(): Promise<void>;
}

interface SocketRequest {
  capability?: string;
  method?: string;
  tool?: string;
  args?: Record<string, unknown>;
  id?: number | string | null;
}

function capabilityBuffer(capability: string): Buffer {
  // SHA-256 normalizes any supplied proof to 32 bytes so timingSafeEqual
  // always compares equal-length buffers.
  return createHash('sha256').update(Buffer.from(capability, 'utf8')).digest();
}

/**
 * Controller-owned attempt socket server (M1-12). Binds
 * `<runtimeRoot>/attempts/<attemptId>.sock` (directory 0700, socket 0600),
 * accepts only `checkpoint`/`task_complete` calls carrying the attempt's
 * 32-byte capability, and applies them through the controller's fenced
 * methods. Wrong-capability or unknown-tool requests are refused without
 * touching state; a stale attempt's refusal is counted/recorded by the
 * store fence inside the controller transaction. `close()` unlinks the
 * socket (attempt end).
 */
export function createAttemptSocketServer(options: AttemptSocketServerOptions): AttemptSocketServerHandle {
  const { runtimeRoot, attemptId, capability, controller, store, taskId, owner, token } = options;
  const socketPath = attemptSocketPath(runtimeRoot, attemptId);
  const expected = capabilityBuffer(capability);
  let server: Server | undefined;
  let sockets = new Set<Socket>();

  function handleRequest(req: SocketRequest): { error?: string; result?: Record<string, unknown> } {
    const provided = typeof req.capability === 'string' ? capabilityBuffer(req.capability) : null;
    if (!provided || provided.length !== expected.length || !timingSafeEqual(provided, expected)) {
      return { error: 'capability mismatch' };
    }
    const tool = req.tool ?? '';
    if (tool !== 'checkpoint' && tool !== 'task_complete') {
      return { error: `unknown tool: ${tool}` };
    }
    try {
      const outcome = handleToolCall({ controller, store, taskId, owner, token }, tool, req.args ?? {});
      return { result: { ok: outcome.ok, text: outcome.text, data: outcome.data ?? null } };
    } catch (err) {
      if (err instanceof StaleTokenError) {
        return { error: `refused: stale fencing token for task ${taskId} (${err.message})` };
      }
      const text = err instanceof Error ? err.message : String(err);
      if (/not declared|requires status|IllegalTransition/.test(text)) {
        return { error: `refused: ${text}` };
      }
      return { error: text };
    }
  }

  return {
    async listen(): Promise<void> {
      if (process.platform === 'win32') {
        throw new Error('per-attempt Unix socket forwarding is unavailable on Windows in M1 (named-pipe parity is M6)');
      }
      mkdirSync(dirname(socketPath), { recursive: true, mode: 0o700 });
      if (process.platform !== 'win32') {
        try { chmodSync(dirname(socketPath), 0o700); } catch { /* best effort on exotic fs */ }
      }
      if (existsSync(socketPath)) rmSync(socketPath, { force: true });
      server = createServer((socket) => {
        sockets.add(socket);
        socket.on('close', () => sockets.delete(socket));
        socket.on('error', () => { /* client vanished; nothing to record */ });
        let buffer = '';
        socket.on('data', (chunk: Buffer) => {
          buffer += chunk.toString('utf8');
          let idx;
          while ((idx = buffer.indexOf('\n')) >= 0) {
            const line = buffer.slice(0, idx).trim();
            buffer = buffer.slice(idx + 1);
            if (!line) continue;
            let req: SocketRequest;
            try {
              req = JSON.parse(line) as SocketRequest;
            } catch {
              socket.write(JSON.stringify({ id: null, error: 'parse error' }) + '\n');
              continue;
            }
            const reply = handleRequest(req);
            socket.write(JSON.stringify({ id: req.id ?? null, ...reply }) + '\n');
          }
        });
      });
      await new Promise<void>((resolve, reject) => {
        server?.once('error', reject);
        server?.listen(socketPath, () => resolve());
      });
      if (process.platform !== 'win32') {
        try { chmodSync(socketPath, 0o600); } catch { /* best effort */ }
      }
      server.removeAllListeners('error');
      server.on('error', () => { /* a socket error must not crash the controller */ });
    },

    async close(): Promise<void> {
      for (const socket of sockets) socket.destroy();
      sockets.clear();
      if (server) {
        await new Promise<void>((resolve) => {
          server?.close(() => resolve());
        });
        server = undefined;
      }
      try { rmSync(socketPath, { force: true }); } catch { /* already gone */ }
    },
  };
}

export interface SocketForwarderOptions {
  socketPath: string;
  capability: string;
  input: Readable;
  output: Writable;
}

export interface SocketForwarderHandle {
  close(): void;
}

/**
 * The stdio MCP frontend (M1-12): speaks JSON-RPC to the agent CLI and
 * forwards `tools/call` for `checkpoint`/`task_complete` over the
 * per-attempt socket with the capability. It never opens the durable store
 * and never sees a database path or general credential. `initialize`,
 * `tools/list` and `ping` are answered locally; unknown tools are refused
 * by the controller socket server.
 */
export function createSocketForwarder(options: SocketForwarderOptions): SocketForwarderHandle {
  const { socketPath, capability, input, output } = options;
  let buffer = '';
  let closed = false;
  let socket: Socket | undefined;
  let socketBuffer = '';

  function writeLine(obj: Record<string, unknown>): void {
    if (closed) return;
    output.write(JSON.stringify(obj) + '\n');
  }
  function fail(id: number | string | null | undefined, code: number, message: string): void {
    writeLine({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });
  }
  function toolResult(text: string, isError: boolean, data?: Record<string, unknown>): Record<string, unknown> {
    const result: Record<string, unknown> = { content: [{ type: 'text', text }], isError };
    if (data) result.structuredContent = data;
    return result;
  }

  function ensureSocket(): Socket {
    if (socket) return socket;
    socket = netConnect(socketPath);
    socket.on('data', (chunk: Buffer) => {
      socketBuffer += chunk.toString('utf8');
      let idx;
      while ((idx = socketBuffer.indexOf('\n')) >= 0) {
        const line = socketBuffer.slice(0, idx).trim();
        socketBuffer = socketBuffer.slice(idx + 1);
        if (!line) continue;
        let msg: { id?: number | string | null; error?: string; result?: { ok?: boolean; text?: string; data?: Record<string, unknown> | null } };
        try {
          msg = JSON.parse(line) as typeof msg;
        } catch {
          continue;
        }
        const id = msg.id ?? null;
        if (msg.error) {
          writeLine({ jsonrpc: '2.0', id, result: toolResult(msg.error, true) });
        } else if (msg.result) {
          writeLine({
            jsonrpc: '2.0',
            id,
            result: toolResult(msg.result.text ?? '', !(msg.result.ok ?? true), msg.result.data ?? undefined),
          });
        }
      }
    });
    socket.on('error', (err) => {
      // The controller endpoint is gone (attempt ended): refuse new calls
      // rather than crashing the stdio frontend.
      void err;
      socket = undefined;
    });
    return socket;
  }

  function handleLine(line: string): void {
    let req: JsonRpcRequest;
    try {
      req = JSON.parse(line) as JsonRpcRequest;
    } catch {
      fail(null, -32700, 'parse error');
      return;
    }
    const id = req.id;
    const method = req.method ?? '';
    const params = (req.params ?? {}) as Record<string, unknown>;
    if (method.startsWith('notifications/')) return;

    if (method === 'initialize') {
      const requested = typeof params.protocolVersion === 'string' ? params.protocolVersion : '2024-11-05';
      writeLine({
        jsonrpc: '2.0',
        id: id ?? null,
        result: {
          protocolVersion: requested,
          capabilities: { tools: {} },
          serverInfo: { name: 'devweft', version: '0.1.0' },
        },
      });
      return;
    }
    if (method === 'ping') {
      writeLine({ jsonrpc: '2.0', id: id ?? null, result: {} });
      return;
    }
    if (method === 'tools/list') {
      writeLine({ jsonrpc: '2.0', id: id ?? null, result: { tools: TOOLS.map((t) => ({ ...t })) } });
      return;
    }
    if (method === 'tools/call') {
      const name = params.name;
      const args = (params.arguments ?? {}) as Record<string, unknown>;
      if (typeof name !== 'string' || name === '') {
        fail(id, -32602, 'tools/call requires a tool name');
        return;
      }
      const sock = ensureSocket();
      if (sock.destroyed) {
        writeLine({ jsonrpc: '2.0', id: id ?? null, result: toolResult('refused: attempt socket unavailable', true) });
        return;
      }
      sock.write(JSON.stringify({ capability, tool: name, args, id: id ?? null }) + '\n');
      return;
    }
    fail(id, -32601, `method not found: ${method}`);
  }

  const onData = (chunk: Buffer) => {
    buffer += chunk.toString('utf8');
    let idx;
    while ((idx = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, idx).trim();
      buffer = buffer.slice(idx + 1);
      if (line) handleLine(line);
    }
  };
  input.on('data', onData);

  return {
    close() {
      closed = true;
      input.off('data', onData);
      try { socket?.destroy(); } catch { /* already gone */ }
      socket = undefined;
    },
  };
}

/** CLI entrypoint: `devweft-mcp` (stdio). `--self-test` prints the tools list.
 * The stdio child only forwards (M1-12): it needs the attempt socket and
 * capability from the environment and never opens the controller database. */
export function runMcpStdio(argv: string[] = process.argv.slice(2)): void {
  if (argv.includes('--self-test')) {
    process.stdout.write(JSON.stringify({ tools: TOOLS.map((t) => t.name) }) + '\n');
    return;
  }
  const identity = identityFromEnv(process.env);
  const socketPath = identity.socketPath ?? process.env.DEVWEFT_ATTEMPT_SOCKET ?? '';
  const capability = identity.capability ?? process.env.DEVWEFT_ATTEMPT_CAPABILITY ?? '';
  if (!socketPath) throw new Error('DEVWEFT_ATTEMPT_SOCKET must be set');
  if (!capability) throw new Error('DEVWEFT_ATTEMPT_CAPABILITY must be set');
  const forwarder = createSocketForwarder({
    socketPath,
    capability,
    input: process.stdin,
    output: process.stdout,
  });
  const shutdown = () => {
    forwarder.close();
    process.exit(0);
  };
  process.stdin.once('end', shutdown);
  process.stdin.once('close', shutdown);
}
