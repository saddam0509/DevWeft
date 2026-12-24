import { test } from 'node:test';
import assert from 'node:assert/strict';
import { errorEvent, relayStream } from './sse.ts';

// free-model-router 3.8 (ADR-045): hold back until content, relay unchanged, one [DONE].

const enc = new TextEncoder();
const role = 'data: {"choices":[{"delta":{"role":"assistant"}}]}\n\n';
const hel = 'data: {"choices":[{"delta":{"content":"Hél"}}]}\n\n';
const lo = 'data: {"choices":[{"delta":{"content":"lo"}}]}\n\n';

async function* chunks(...parts: Array<string | Uint8Array | Error>): AsyncGenerator<Uint8Array> {
  for (const p of parts) {
    if (p instanceof Error) throw p;
    yield typeof p === 'string' ? enc.encode(p) : p;
  }
}

async function run(body: AsyncIterable<Uint8Array> | ReadableStream<Uint8Array>) {
  const written: string[] = [];
  const result = await relayStream(body, (c) => { written.push(c); });
  return { result, text: written.join(''), written };
}

test('events are forwarded unchanged across chunk splits, including mid UTF-8 character and mid event', async () => {
  const all = enc.encode(role + hel + lo + 'data: [DONE]\n\n');
  const split = all.indexOf(0xc3) + 1; // inside the two-byte é
  const { result, text } = await run(chunks(all.slice(0, 10), all.slice(10, split), all.slice(split)));
  assert.equal(text, role + hel + lo + 'data: [DONE]\n\n');
  assert.deepEqual(result, { firstByteSent: true, completed: true });
});

test('a role-only first event is held back, then flushed in order when content arrives', async () => {
  const seen: string[] = [];
  let firstWriteHadContent = false;
  const result = await relayStream(chunks(role, ': keep-alive\n\n', hel, 'data: [DONE]\n\n'), (c) => {
    if (seen.length === 0) firstWriteHadContent = seen.length === 0 && c === role;
    seen.push(c);
  });
  assert.ok(firstWriteHadContent);
  assert.deepEqual(seen, [role, ': keep-alive\n\n', hel, 'data: [DONE]\n\n']);
  assert.equal(result.firstByteSent, true);
});

test('a missing [DONE] is appended exactly once; a second [DONE] is never written', async () => {
  const missing = await run(chunks(hel));
  assert.equal(missing.text, hel + 'data: [DONE]\n\n');
  const twice = await run(chunks(hel, 'data: [DONE]\n\n', 'data: [DONE]\n\n'));
  assert.equal(twice.text.match(/\[DONE\]/g)?.length, 1);
});

test('abort after content writes an error event and [DONE]', async () => {
  const { result, text } = await run(chunks(hel, new Error('socket hang up')));
  assert.equal(text, hel + errorEvent('socket hang up') + 'data: [DONE]\n\n');
  assert.deepEqual(result, { firstByteSent: true, completed: false, error: 'socket hang up' });
});

test('abort before content writes nothing so the caller can fail over', async () => {
  const { result, written } = await run(chunks(role, new Error('reset')));
  assert.deepEqual(written, []);
  assert.deepEqual(result, { firstByteSent: false, completed: false, error: 'reset' });
});

test('an error event before content is a failure and writes nothing', async () => {
  const { result, written } = await run(chunks(role, 'data: {"error":{"message":"rate limited"}}\n\n', hel));
  assert.deepEqual(written, []);
  assert.deepEqual(result, { firstByteSent: false, completed: false, error: 'rate limited' });
});

test('tool_calls and reasoning deltas count as content; usage is captured', async () => {
  const tool = 'data: {"choices":[{"delta":{"tool_calls":[{"index":0,"function":{"name":"f"}}]}}]}\n\n';
  const usage = 'data: {"choices":[],"usage":{"prompt_tokens":12,"completion_tokens":5}}\n\n';
  const { result, text } = await run(chunks(role, tool, usage, 'data: [DONE]\n\n'));
  assert.equal(result.firstByteSent, true);
  assert.deepEqual(result.usage, { promptTokens: 12, completionTokens: 5 });
  assert.ok(text.startsWith(role + tool));
  const reasoning = await run(chunks('data: {"choices":[{"delta":{"reasoning_content":"think"}}]}\n\n'));
  assert.equal(reasoning.result.firstByteSent, true);
});

test('CRLF framing and a ReadableStream body are handled; a clean content-free end still completes', async () => {
  const crlf = await run(new ReadableStream<Uint8Array>({
    start(c) { c.enqueue(enc.encode('data: {"choices":[{"delta":{"content":"x"}}]}\r\n\r\ndata: [DONE]\r\n\r\n')); c.close(); },
  }));
  assert.equal(crlf.text, 'data: {"choices":[{"delta":{"content":"x"}}]}\n\ndata: [DONE]\n\n');
  const empty = await run(chunks(role));
  assert.deepEqual(empty.result, { firstByteSent: false, completed: true });
  assert.equal(empty.text, role + 'data: [DONE]\n\n');
});
