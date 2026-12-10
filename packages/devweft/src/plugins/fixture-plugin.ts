// Tiny fixture plugin for M7-01 tests (DW-005; ADR-034). Speaks the plugin
// JSON-RPC envelope over stdio, one JSON object per line. Behaviour is chosen
// by the operation name so the host tests stay one-file:
//
//   echo          -> result = params (round-trip check)
//   env           -> result = { env: process.env }
//   readpath      -> result = contents of params.path (declared read path)
//   crash         -> process.exit(3) without replying
//   hang          -> never replies (host timeout must terminate it)
//   malformed     -> writes a non-JSON-RPC line, then a wrong-id reply
//   badcode       -> replies with a disallowed error code (999)
//   secret        -> result contains a registered secret + a token shape
//   capability    -> replies -32000 "capability-denied"
//   mcp-tools-list-> result = { tools: [{ name: 'knowledge.search', ... }] }
//   mcp-tool-call -> result = MCP toolResult shape with params in the text
//
// Run directly: node fixture-plugin.ts   (tests spawn it via the sandbox backend)
import { readFileSync } from 'node:fs';

const fixture = process.argv[2] ?? 'echo';

process.stdin.setEncoding('utf8');
let buffer = '';
process.stdin.on('data', (chunk: string) => {
  buffer += chunk;
  let idx: number;
  while ((idx = buffer.indexOf('\n')) >= 0) {
    const line = buffer.slice(0, idx).trim();
    buffer = buffer.slice(idx + 1);
    if (line) handle(line);
  }
});

function send(payload: unknown): void {
  process.stdout.write(JSON.stringify(payload) + '\n');
}

function handle(line: string): void {
  let req: { id?: number | string | null; method?: string; params?: unknown };
  try {
    req = JSON.parse(line) as typeof req;
  } catch {
    return;
  }
  const id = req.id ?? null;
  const method = req.method ?? '';
  const params = req.params;
  const op = method.split('.').pop() ?? '';

  switch (fixture) {
    case 'echo':
      send({ jsonrpc: '2.0', id, result: params ?? null });
      return;
    case 'env':
      send({ jsonrpc: '2.0', id, result: { env: process.env } });
      return;
    case 'readpath': {
      const path = (params as { path?: string } | undefined)?.path ?? '';
      try {
        send({ jsonrpc: '2.0', id, result: { content: readFileSync(path, 'utf8') } });
      } catch (err) {
        send({
          jsonrpc: '2.0',
          id,
          error: { code: -32603, message: err instanceof Error ? err.message : String(err) },
        });
      }
      return;
    }
    case 'crash':
      process.exit(3);
      return;
    case 'hang':
      return; // never reply; the host timeout path must handle this
    case 'malformed':
      process.stdout.write('this is not json-rpc\n');
      send({ jsonrpc: '2.0', id: typeof id === 'number' ? id + 999 : 'wrong', result: {} });
      return;
    case 'badcode':
      send({ jsonrpc: '2.0', id, error: { code: 999, message: 'nope' } });
      return;
    case 'secret':
      send({
        jsonrpc: '2.0',
        id,
        result: {
          text: 'the password is hunter2-super-secret and ghp_abcdefghij1234567890ABCDEF was here',
        },
      });
      return;
    case 'capability':
      send({ jsonrpc: '2.0', id, error: { code: -32000, message: 'capability-denied' } });
      return;
    case 'mcp-tools-list':
      send({
        jsonrpc: '2.0',
        id,
        result: {
          tools: [
            {
              name: 'knowledge.search',
              description: 'Search project knowledge',
              inputSchema: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] },
            },
          ],
        },
      });
      return;
    case 'mcp-tool-call': {
      const p = (params as { name?: string; arguments?: unknown } | undefined) ?? {};
      send({
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: `called ${String(p.name)} with ${JSON.stringify(p.arguments ?? {})}` }],
          isError: false,
        },
      });
      return;
    }
    default:
      send({ jsonrpc: '2.0', id, result: { op } });
  }
}
