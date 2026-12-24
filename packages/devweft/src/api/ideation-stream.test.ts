// chat-streaming: `POST /v1/ideation/sessions/:id/messages?stream=1` over the
// real ideation seam and store, with a fake provider fetch.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { createApiServer, requireBearerToken } from './index.ts';
import { createIdeationSeam } from '../ideation/index.ts';
import { parseIdeationConfig, requestIdeationReply } from '../ideation/index.ts';

const enc = new TextEncoder();

function sseResponse(chunks: string[], opts: { failAfter?: boolean; holdOpen?: AbortSignal } = {}): Response {
  const body = new ReadableStream<Uint8Array>({
    async start(c) {
      for (const chunk of chunks) c.enqueue(enc.encode(chunk));
      // error() drops queued chunks, so fail only after the reader took them.
      if (opts.failAfter) { setTimeout(() => c.error(new Error('connection reset')), 20); return; }
      if (opts.holdOpen) {
        opts.holdOpen.addEventListener('abort', () => c.error(new Error('aborted')));
        return;
      }
      c.close();
    },
  });
  return new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream' } });
}

const delta = (s: string): string => `data: ${JSON.stringify({ choices: [{ delta: { content: s } }] })}\n\n`;

async function setup(fetchImpl: typeof fetch): Promise<{ port: number; token: string; store: Store; id: string; cleanup(): Promise<void> }> {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-ideation-stream-'));
  const store = openStore(join(dir, 'devweft.db'));
  const tokenFile = join(dir, 'api-token');
  const token = requireBearerToken(tokenFile);
  const ideation = createIdeationSeam({
    store,
    projectRoot: () => null,
    syncSpecs: () => ({ status: 'noop', changes: [], conflicts: [], orphaned: [] }),
    ideationDeps: { fetchImpl },
  });
  const created = ideation.createSession({ adapter: 'http-openai', model: 'm', baseUrl: 'http://127.0.0.1:9/v1', costClass: 'free', policy: 'free-only' });
  const id = (created.body as { session: { id: string } }).session.id;
  const server = createApiServer({ store, tokenFile, ideation });
  const { port } = await server.listen();
  return { port, token, store, id, async cleanup() { await server.close(); store.close(); rmSync(dir, { recursive: true, force: true }); } };
}

function post(f: { port: number; token: string; id: string }, content: string, signal?: AbortSignal): Promise<Response> {
  return fetch(`http://127.0.0.1:${f.port}/v1/ideation/sessions/${f.id}/messages?stream=1`, {
    method: 'POST',
    headers: { authorization: `Bearer ${f.token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ content }),
    ...(signal ? { signal } : {}),
  });
}

function parseEvents(text: string): Array<{ event: string; data: Record<string, unknown> }> {
  return text.split('\n\n').filter((b) => b.startsWith('event:')).map((b) => {
    const [ev, data] = b.split('\n');
    return { event: (ev as string).slice(7), data: JSON.parse((data as string).slice(6)) as Record<string, unknown> };
  });
}

const rows = (store: Store, id: string): string[] => store.listIdeationMessages(id).map((m) => `${m.role}:${m.content}`);

test('stream: OpenAI SSE deltas arrive in order, done carries the stored concatenation', async () => {
  let sentBody: Record<string, unknown> = {};
  const f = await setup((async (_url: unknown, init?: RequestInit) => {
    sentBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
    return sseResponse([delta('Hel'), delta('lo'), ': keep\n\n', `data: {"choices":[{"delta":{}}]}\n\n`, delta(' world'), 'data: [DONE]\n\n']);
  }) as typeof fetch);
  try {
    const res = await post(f, 'idea');
    assert.equal(res.headers.get('content-type'), 'text/event-stream');
    const events = parseEvents(await res.text());
    assert.deepEqual(events.filter((e) => e.event === 'delta').map((e) => e.data.text), ['Hel', 'lo', ' world']);
    const done = events.at(-1);
    assert.equal(done?.event, 'done');
    assert.equal((done?.data.message as { content: string } | undefined)?.content, 'Hello world');
    assert.equal(sentBody.stream, true);
    assert.deepEqual(rows(f.store, f.id), ['user:idea', 'assistant:Hello world']);
  } finally {
    await f.cleanup();
  }
});

test('stream: a provider that ignores stream and answers JSON becomes one delta', async () => {
  const f = await setup((async () => new Response(JSON.stringify({ choices: [{ message: { content: 'whole reply' } }] }), { status: 200, headers: { 'content-type': 'application/json' } })) as typeof fetch);
  try {
    const events = parseEvents(await (await post(f, 'idea')).text());
    assert.deepEqual(events.map((e) => e.event), ['delta', 'done']);
    assert.equal(events[0]?.data.text, 'whole reply');
    assert.deepEqual(rows(f.store, f.id), ['user:idea', 'assistant:whole reply']);
  } finally {
    await f.cleanup();
  }
});

test('stream: free-only refusal answers 403 JSON with zero provider calls', async () => {
  let calls = 0;
  const f = await setup((async () => { calls += 1; return sseResponse([]); }) as typeof fetch);
  try {
    f.store.updateIdeationSessionRoute(f.id, { adapter: 'http-openai', model: 'paid', baseUrl: 'http://127.0.0.1:9/v1', command: null, costClass: 'paid', policy: 'free-only' });
    const res = await post(f, 'idea');
    assert.equal(res.status, 403);
    assert.equal(((await res.json()) as { error: { code: string } }).error.code, 'policy-refused');
    assert.equal(calls, 0);
    assert.deepEqual(rows(f.store, f.id), []);
  } finally {
    await f.cleanup();
  }
});

test('stream: provider errors store no assistant row (JSON before text, error event after)', async () => {
  let mode: 'http' | 'mid' = 'http';
  const f = await setup((async () => (mode === 'http'
    ? new Response('boom sk-secret', { status: 500 })
    : sseResponse([delta('part')], { failAfter: true }))) as typeof fetch);
  try {
    const before = await post(f, 'idea');
    assert.equal(before.status, 502);
    assert.equal(((await before.json()) as { error: { code: string } }).error.code, 'upstream-error');
    mode = 'mid';
    const events = parseEvents(await (await post(f, 'idea')).text());
    assert.deepEqual(events.map((e) => e.event), ['delta', 'error']);
    assert.equal(events[1]?.data.code, 'upstream-error');
    // Retry did not duplicate the user turn; no assistant row was stored.
    assert.deepEqual(rows(f.store, f.id), ['user:idea']);
  } finally {
    await f.cleanup();
  }
});

test('stream: client disconnect aborts the provider request and stores no assistant row', async () => {
  let providerAborted!: () => void;
  const aborted = new Promise<void>((r) => { providerAborted = r; });
  const f = await setup((async (_url: unknown, init?: RequestInit) => {
    const signal = init?.signal as AbortSignal;
    signal.addEventListener('abort', () => providerAborted());
    return sseResponse([delta('first')], { holdOpen: signal });
  }) as typeof fetch);
  try {
    const client = new AbortController();
    const res = await post(f, 'idea', client.signal);
    const reader = (res.body as ReadableStream<Uint8Array>).getReader();
    const first = new TextDecoder().decode((await reader.read()).value);
    assert.match(first, /event: delta/);
    client.abort();
    await aborted;
    await new Promise((r) => setTimeout(r, 50));
    assert.deepEqual(rows(f.store, f.id), ['user:idea']);
  } finally {
    await f.cleanup();
  }
});

test('requestIdeationReply: non-HTTP adapters deliver the whole reply as one delta; no stream keeps stream:false', async () => {
  const got: string[] = [];
  const cli = parseIdeationConfig({ adapter: 'native-cli', model: 'x', command: 'opencode run', costClass: 'free' });
  const out = await requestIdeationReply(cli, [{ role: 'user', content: 'hi' }], { runCli: async () => ({ ok: true, stdout: ' cli reply \n' }) }, { onDelta: (t) => got.push(t) });
  assert.deepEqual(out, { ok: true, content: 'cli reply' });
  assert.deepEqual(got, ['cli reply']);
  let sent: Record<string, unknown> = {};
  const http = parseIdeationConfig({ adapter: 'http-openai', model: 'm', baseUrl: 'http://127.0.0.1:9/v1', costClass: 'free' });
  await requestIdeationReply(http, [{ role: 'user', content: 'hi' }], {
    fetchImpl: (async (_u: unknown, init?: RequestInit) => { sent = JSON.parse(String(init?.body)) as Record<string, unknown>; return new Response(JSON.stringify({ choices: [{ message: { content: 'a' } }] })); }) as typeof fetch,
  });
  assert.equal(sent.stream, false);
});
