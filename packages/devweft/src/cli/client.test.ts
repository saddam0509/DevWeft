import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { DataRoots } from '../platform/index.ts';
import { LoopbackClient, loopbackRefusal } from './client.ts';

// Loopback boundary (ADR-018): the client must refuse any non-127.0.0.1
// endpoint before reading the API token or dialling, on both the normal
// request path and the SSE reconnect path. All credentials here are
// synthetic; a recording server on a real loopback port proves no dial
// ever happens (its `seen` list must stay empty).

function tempRoots(): { roots: DataRoots; home: string } {
  const home = mkdtempSync(join(tmpdir(), 'devweft-loopback-'));
  const roots: DataRoots = {
    config: join(home, 'config'),
    data: join(home, 'data'),
    logs: join(home, 'logs'),
    cache: join(home, 'cache'),
  };
  mkdirSync(roots.config, { recursive: true });
  mkdirSync(roots.data, { recursive: true });
  writeFileSync(join(roots.config, 'api-token'), 'synthetic-token-for-loopback-test\n');
  return { roots, home };
}

test('loopbackRefusal admits only the literal 127.0.0.1', () => {
  assert.equal(loopbackRefusal('127.0.0.1'), null);
  for (const host of ['192.0.2.1', '10.0.0.1', 'localhost', '0.0.0.0', '::1', 'example.invalid']) {
    const refusal = loopbackRefusal(host);
    assert.ok(refusal !== null && refusal.includes(host), `${host}: ${refusal}`);
  }
});

test('connect refuses a non-loopback host before reading the token or dialling', async () => {
  const { roots, home } = tempRoots();
  const seen: string[] = [];
  const recorder = http.createServer((req) => { seen.push(`${req.method} ${req.url}`); });
  try {
    await new Promise<void>((r) => recorder.listen(0, '127.0.0.1', () => r()));
    const addr = recorder.address();
    assert.ok(addr && typeof addr === 'object');
    // livedata would point at the recorder; the refusal must precede even
    // discovery dialling, and --port must not redirect the dial either.
    writeFileSync(join(roots.data, 'livedata.json'), JSON.stringify({ port: addr.port, pid: 0 }));

    for (const host of ['192.0.2.1', '0.0.0.0', 'localhost']) {
      const outcome = await LoopbackClient.connect({ roots, host, port: addr.port });
      assert.equal(outcome.ok, false, host);
      if (!outcome.ok) {
        assert.equal(outcome.exitCode, 3, host);
        assert.match(outcome.message, /not admitted/i);
        assert.match(outcome.message, /127\.0\.0\.1/);
      }
    }
    assert.deepEqual(seen, [], `client dialled a refused endpoint: ${seen.join(', ')}`);
  } finally {
    await new Promise<void>((r) => recorder.close(() => r()));
    rmSync(home, { recursive: true, force: true });
  }
});

// M8-05 correction (#79): `readEventsOnce` ends deterministically on the
// server's `replay-complete` marker — never on an idle timer. A replay
// delivered slowly (a chunk, a >250 ms gap, then the rest) must still
// deliver every event; a connection that ends before the marker reports
// interruption, not a partial snapshot. Follow mode ignores the marker.

function frame(id: number, kind = 'transition'): string {
  return `id: ${id}\ndata: ${JSON.stringify({ id, kind, actor: 'tester', payload: {} })}\n\n`;
}
function marker(lastId: number): string {
  return `event: replay-complete\ndata: ${JSON.stringify({ lastId })}\n\n`;
}

async function recordingClient(handler: (req: http.IncomingMessage, res: http.ServerResponse) => void): Promise<{ home: string; client: LoopbackClient; close: () => Promise<void> }> {
  const { roots, home } = tempRoots();
  const seen: string[] = [];
  const server = http.createServer((req, res) => {
    if (req.url === '/v1/version') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ api: '1.0.0', devweft: '0.1.0' }));
      return;
    }
    seen.push(`${req.method} ${req.url}`);
    handler(req, res);
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const outcome = await LoopbackClient.connect({ roots, host: '127.0.0.1', port: addr.port });
  if (!outcome.ok) throw new Error(outcome.message);
  assert.equal(outcome.ok, true);
  return {
    home,
    client: outcome.value,
    close: async () => {
      await new Promise<void>((r) => server.close(() => r()));
      rmSync(home, { recursive: true, force: true });
    },
  };
}

test('readEventsOnce waits for the replay-complete marker, however slow the replay arrives', async () => {
  const received: Array<Record<string, unknown>> = [];
  const rec = await recordingClient((req, res) => {
    assert.equal(req.url, '/v1/events');
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
    res.write(frame(1));
    // Deliberate >250 ms gap mid-replay: the old idle-window heuristic cut
    // the snapshot short here and still exited 0.
    setTimeout(() => {
      res.write(frame(2));
      res.write(marker(2));
    }, 400);
  });
  try {
    const outcome = await rec.client.readEventsOnce({
      afterId: 0,
      onEvent: (e) => received.push(e),
    });
    assert.equal(outcome.interrupted, false, outcome.message ?? '');
    assert.deepEqual(received.map((e) => e.id), [1, 2], 'every replayed event delivered before the marker');
    assert.equal(outcome.lastId, 2);
  } finally {
    await rec.close();
  }
});

test('readEventsOnce reports interruption when the stream ends before replay-complete', async () => {
  const received: Array<Record<string, unknown>> = [];
  const rec = await recordingClient((_req, res) => {
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
    res.write(frame(1));
    res.end(); // drops mid-replay: no marker ever arrives
  });
  try {
    const outcome = await rec.client.readEventsOnce({
      afterId: 0,
      onEvent: (e) => received.push(e),
    });
    assert.equal(outcome.interrupted, true, 'partial replay must not report success');
    assert.match(outcome.message ?? '', /replay/i);
    assert.deepEqual(received.map((e) => e.id), [1], 'the partial frame was delivered but flagged interrupted');
  } finally {
    await rec.close();
  }
});

test('followEvents invokes onOpen when the stream opens, before any event (CORRECTION 3 item 1)', async () => {
  const order: string[] = [];
  const rec = await recordingClient((_req, res) => {
    // Headers only, no frame: the stream is open (HTTP 200) but no event
    // has been delivered — onOpen must already have fired.
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
    setTimeout(() => res.write(frame(1)), 150);
  });
  try {
    const controller = new AbortController();
    const done = rec.client.followEvents({
      lastId: 0,
      signal: controller.signal,
      onOpen: () => { order.push('open'); },
      onEvent: (e) => {
        order.push(`event:${e.id as number}`);
        controller.abort();
      },
    });
    const outcome = await done;
    assert.equal(outcome.interrupted, false);
    assert.deepEqual(order, ['open', 'event:1'], 'onOpen precedes the first delivered event');
  } finally {
    await rec.close();
  }
});

test('followEvents ignores the replay-complete marker and keeps following', async () => {
  const received: Array<Record<string, unknown>> = [];
  const rec = await recordingClient((_req, res) => {
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
    res.write(frame(1) + marker(1) + frame(2));
  });
  try {
    const controller = new AbortController();
    const done = rec.client.followEvents({
      lastId: 0,
      signal: controller.signal,
      onEvent: (e) => {
        received.push(e);
        if (received.length === 2) controller.abort();
      },
    });
    const outcome = await done;
    assert.equal(outcome.interrupted, false);
    assert.deepEqual(received.map((e) => e.id), [1, 2], 'marker never surfaces as an event; live frames after it still arrive');
  } finally {
    await rec.close();
  }
});

test('followEvents refuses a non-loopback endpoint without dialling', async () => {
  const { roots, home } = tempRoots();
  const seen: string[] = [];
  // Real loopback version endpoint: connect() succeeds legitimately here.
  const versionServer = http.createServer((req, res) => {
    seen.push(`${req.method} ${req.url}`);
    if (req.url === '/v1/version') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ api: '1.0.0', devweft: '0.1.0' }));
      return;
    }
    res.writeHead(404, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ error: { code: 'not-found', message: 'not found' } }));
  });
  try {
    await new Promise<void>((r) => versionServer.listen(0, '127.0.0.1', () => r()));
    const vaddr = versionServer.address();
    assert.ok(vaddr && typeof vaddr === 'object');
    const clientOutcome = await LoopbackClient.connect({ roots, host: '127.0.0.1', port: vaddr.port });
    assert.equal(clientOutcome.ok, true);
    if (!clientOutcome.ok) return;
    const client = clientOutcome.value;
    assert.deepEqual(seen, ['GET /v1/version'], 'setup: the legitimate loopback connect dialled once');
    seen.length = 0;
    // Point the reconnect path at a non-loopback endpoint (as a spoofed
    // --host would): followEvents must refuse before dialling.
    (client as unknown as { host: string }).host = '192.0.2.1';
    const controller = new AbortController();
    const outcome = await client.followEvents({
      lastId: 0,
      signal: controller.signal,
      roots,
      retryWindowMs: 50,
      onEvent: () => { throw new Error('must not receive events from a refused endpoint'); },
    });
    assert.equal(outcome.interrupted, true);
    assert.match(outcome.message ?? '', /not admitted/i);
    assert.deepEqual(seen, [], `SSE path dialled a refused endpoint: ${seen.join(', ')}`);
  } finally {
    await new Promise<void>((r) => versionServer.close(() => r()));
    rmSync(home, { recursive: true, force: true });
  }
});

test('idle timeout: model-backed chat POSTs wait 5 minutes; other requests keep 10 s', async () => {
  const { idleTimeoutMs } = await import('./client.ts');
  assert.equal(idleTimeoutMs('POST', '/v1/ideation/sessions/i1/draft-openspec'), 300_000);
  assert.equal(idleTimeoutMs('GET', '/v1/ideation/sessions'), 10_000);
  assert.equal(idleTimeoutMs('POST', '/v1/tasks/t/commands'), 10_000);
});

test('idle timeout: vault key writes wait 60 s for slow Windows DPAPI writes', async () => {
  const { idleTimeoutMs } = await import('./client.ts');
  assert.equal(idleTimeoutMs('POST', '/v1/vault/keys'), 60_000);
  assert.equal(idleTimeoutMs('POST', '/v1/vault/keys/k1/commands'), 60_000);
  assert.equal(idleTimeoutMs('GET', '/v1/vault/keys'), 10_000);
});
