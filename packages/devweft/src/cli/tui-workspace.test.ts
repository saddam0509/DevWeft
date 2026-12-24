// KEY-15: Esc during a streamed chat reply stops it, and the server sees the client go away
// (streamIdeationMessage then aborts the provider call).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { streamChatFor } from './tui-workspace.ts';

test('streamChatFor: aborting resolves "reply stopped" and closes the request', async () => {
  let serverSawClose = false;
  const server = http.createServer((req, res) => {
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    res.write(`event: delta\ndata: ${JSON.stringify({ text: 'Once ' })}\n\n`);
    const timer = setInterval(() => res.write(`event: delta\ndata: ${JSON.stringify({ text: 'more ' })}\n\n`), 50);
    res.on('close', () => { clearInterval(timer); serverSawClose = true; });
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  try {
    const { port } = server.address() as AddressInfo;
    const stream = streamChatFor({ host: '127.0.0.1', port, token: 't' })!;
    const ac = new AbortController();
    const deltas: string[] = [];
    const result = await stream('chat1', 'hi', (d) => { deltas.push(d); if (deltas.length === 1) ac.abort(); }, ac.signal);
    assert.deepEqual(result, { ok: false, message: 'reply stopped' });
    const deadline = Date.now() + 5000;
    while (!serverSawClose && Date.now() < deadline) await new Promise((r) => setTimeout(r, 10));
    assert.equal(serverSawClose, true);
  } finally {
    server.closeAllConnections();
    await new Promise<void>((r) => server.close(() => r()));
  }
});
