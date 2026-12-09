// DevWeft-hosted MCP task-tool server (ADR-014, ADR-018, ADR-038): a minimal
// hand-written stdio JSON-RPC server exposing `task_complete` and `checkpoint`.
// Every call carries the attempt's fencing token from its environment and is
// applied through the controller's fenced calls only; a stale token is refused
// with no state change. Node built-ins only; no packages; no network.
import { openStore, StaleTokenError } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { createController } from '../controller/index.ts';
import type { Controller } from '../controller/index.ts';
import type { Readable, Writable } from 'node:stream';

export interface McpIdentity {
  taskId: string;
  owner: string;
  token: number;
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
  return { taskId, owner, token };
}

/** CLI entrypoint: `devweft-mcp` (stdio). `--self-test` prints the tools list. */
export function runMcpStdio(argv: string[] = process.argv.slice(2)): void {
  if (argv.includes('--self-test')) {
    process.stdout.write(JSON.stringify({ tools: TOOLS.map((t) => t.name) }) + '\n');
    return;
  }
  const identity = identityFromEnv(process.env);
  const dbPath = process.env.DEVWEFT_CONTROLLER_DB ?? '';
  if (!dbPath) throw new Error('DEVWEFT_CONTROLLER_DB must be set');
  const store = openStore(dbPath);
  const controller = createController(store);
  const server = createMcpServer({
    ...identity,
    controller,
    store,
    input: process.stdin,
    output: process.stdout,
  });
  const shutdown = () => {
    server.close();
    store.close();
    process.exit(0);
  };
  process.stdin.once('end', shutdown);
  process.stdin.once('close', shutdown);
}
