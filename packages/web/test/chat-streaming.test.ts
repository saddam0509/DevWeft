// chat-streaming: the web client reads `?stream=1` replies and falls back to JSON.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readSse, streamIdeationMessage } from '../src/ideation.ts';

const enc = new TextEncoder();
const body = (chunks: string[]) => new ReadableStream<Uint8Array>({ start(c) { chunks.forEach((s) => c.enqueue(enc.encode(s))); c.close(); } });

test('readSse joins frames split across chunks and skips comments', async () => {
  const got: Array<[string, unknown]> = [];
  await readSse(body([': keep-alive\n\nevent: del', 'ta\ndata: {"text":"a"}\n\nevent: done\ndata: {"x":1}']), (e, d) => got.push([e, d]));
  assert.deepEqual(got, [['delta', { text: 'a' }], ['done', { x: 1 }]]);
});

test('streamIdeationMessage: deltas, done, JSON fallback and 404 retry on the plain route', async () => {
  const real = globalThis.fetch;
  const urls: string[] = [];
  let reply: () => Response = () => new Response(body(['event: delta\ndata: {"text":"He"}\n\n', 'event: delta\ndata: {"text":"y"}\n\nevent: done\ndata: {"messages":[]}\n\n']), { headers: { 'content-type': 'text/event-stream' } });
  globalThis.fetch = (async (url: string) => { urls.push(url); return reply(); }) as typeof fetch;
  try {
    const deltas: string[] = [];
    const ok = await streamIdeationMessage('ide_1', 'hi', (t) => deltas.push(t));
    assert.deepEqual(deltas, ['He', 'y']);
    assert.equal(ok.ok, true);
    assert.equal(urls[0], '/v1/ideation/sessions/ide_1/messages?stream=1');

    reply = () => new Response(JSON.stringify({ error: { code: 'policy-refused', message: 'free-only policy refuses' } }), { status: 403, headers: { 'content-type': 'application/json' } });
    assert.deepEqual(await streamIdeationMessage('ide_1', 'hi', () => undefined), { ok: false, message: 'free-only policy refuses' });

    reply = () => new Response(body(['event: delta\ndata: {"text":"x"}\n\nevent: error\ndata: {"code":"upstream-error","message":"down"}\n\n']), { headers: { 'content-type': 'text/event-stream' } });
    assert.deepEqual(await streamIdeationMessage('ide_1', 'hi', () => undefined), { ok: false, message: 'down' });

    urls.length = 0;
    reply = () => new Response('{}', { status: 404, headers: { 'content-type': 'application/json' } });
    await streamIdeationMessage('ide_1', 'hi', () => undefined);
    assert.deepEqual(urls, ['/v1/ideation/sessions/ide_1/messages?stream=1', '/v1/ideation/sessions/ide_1/messages']);
  } finally {
    globalThis.fetch = real;
  }
});

test('panel streams into a growing Markdown bubble with a Stop button, never raw HTML', () => {
  const panel = readFileSync(new URL('../src/ideation-panel.tsx', import.meta.url), 'utf8');
  assert.match(panel, /streamIdeationMessage\(/);
  assert.match(panel, /<ChatMarkdown source=\{streamText\} \/>/);
  assert.match(panel, /aria-label="Stop reply"/);
  assert.doesNotMatch(panel, /dangerouslySetInnerHTML/);
});
