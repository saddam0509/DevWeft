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
