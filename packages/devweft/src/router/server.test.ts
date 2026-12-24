import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { request } from 'node:http';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startRouterServer, type RouterServerHandle } from './server.ts';
import type { RouterService } from './service.ts';

// free-model-router 5.2 (ADR-045, ADR-018): loopback listener, own token, body cap, Host check.

function fakeService(calls: Array<Record<string, unknown>>): RouterService {
  return {
    health: undefined as never,
    async route(body, sink) {
      calls.push(body);
      sink.start(200, { 'content-type': 'application/json', 'x-devweft-route': 'beta/b1' });
      sink.write('{"ok":true}');
      sink.end();
      return { status: 200, route: { source: 'beta', model: 'b1' }, tried: [] };
    },
    async listModels() { return { object: 'list', data: [{ id: 'devweft/auto', object: 'model', owned_by: 'devweft' }] }; },
    async describeSources() { return []; },
    async explain() { return { ordered: [], excluded: [] }; },
    async testSource() { return { ok: true, latencyMs: 0, modelCount: 0, outcome: 'ok' }; },
  };
}

async function withServer(fn: (h: RouterServerHandle, calls: Array<Record<string, unknown>>, dir: string) => Promise<void>): Promise<void> {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-router-server-'));
  const calls: Array<Record<string, unknown>> = [];
  const started = await startRouterServer({ service: fakeService(calls), tokenFile: join(dir, 'router-token'), port: 0, maxBodyBytes: 1024 });
  assert.ok(started.ok);
  try {
    await fn(started.handle, calls, dir);
  } finally {
    await started.handle.close();
    rmSync(dir, { recursive: true, force: true });
  }
}

test('the router token is its own 0600 file and only it is admitted', async () => {
  await withServer(async (h, calls, dir) => {
    const file = join(dir, 'router-token');
    assert.equal(readFileSync(file, 'utf8').trim(), h.token());
    if (process.platform !== 'win32') assert.equal(statSync(file).mode & 0o777, 0o600);
    const none = await fetch(`${h.baseUrl}/models`);
    assert.equal(none.status, 401);
    const wrong = await fetch(`${h.baseUrl}/chat/completions`, { method: 'POST', headers: { authorization: 'Bearer controller-token' }, body: '{}' });
    assert.equal(wrong.status, 401);
    assert.match(((await wrong.json()) as { error: { message: string } }).error.message, /router token/);
    assert.equal(calls.length, 0, 'no route call without the router token');
  });
});

test('models and chat answer with the router token; the route header is relayed', async () => {
  await withServer(async (h, calls) => {
    const auth = { authorization: `Bearer ${h.token()}` };
    const models = await fetch(`${h.baseUrl}/models`, { headers: auth });
    assert.equal(models.status, 200);
    assert.equal(((await models.json()) as { data: Array<{ id: string }> }).data[0]?.id, 'devweft/auto');
    const chat = await fetch(`${h.baseUrl}/chat/completions`, { method: 'POST', headers: auth, body: JSON.stringify({ model: 'devweft/auto', messages: [] }) });
    assert.equal(chat.status, 200);
    assert.equal(chat.headers.get('x-devweft-route'), 'beta/b1');
    assert.deepEqual(calls[0], { model: 'devweft/auto', messages: [] });
  });
});

test('bad JSON, oversized bodies, wrong methods, unknown paths and foreign Host headers are refused', async () => {
  await withServer(async (h) => {
    const auth = { authorization: `Bearer ${h.token()}` };
    assert.equal((await fetch(`${h.baseUrl}/chat/completions`, { method: 'POST', headers: auth, body: 'not json' })).status, 400);
    assert.equal((await fetch(`${h.baseUrl}/chat/completions`, { method: 'POST', headers: auth, body: '[1]' })).status, 400);
    assert.equal((await fetch(`${h.baseUrl}/chat/completions`, { method: 'POST', headers: auth, body: JSON.stringify({ pad: 'x'.repeat(2048) }) })).status, 413);
    assert.equal((await fetch(`${h.baseUrl}/chat/completions`, { headers: auth })).status, 405);
    assert.equal((await fetch(`${h.baseUrl}/tasks`, { headers: auth })).status, 404);
    // fetch drops a custom Host header, so send the DNS-rebinding probe with node:http.
    const status = await new Promise<number>((done, fail) => {
      const req = request({ host: '127.0.0.1', port: h.port, path: '/v1/models', headers: { ...auth, host: 'evil.example:80' } }, (res) => { res.resume(); done(res.statusCode ?? 0); });
      req.on('error', fail);
      req.end();
    });
    assert.equal(status, 403);
  });
});

test('rotating the token locks out the old one', async () => {
  await withServer(async (h) => {
    const old = h.token();
    const fresh = h.rotateToken();
    assert.notEqual(fresh, old);
    assert.equal((await fetch(`${h.baseUrl}/models`, { headers: { authorization: `Bearer ${old}` } })).status, 401);
    assert.equal((await fetch(`${h.baseUrl}/models`, { headers: { authorization: `Bearer ${fresh}` } })).status, 200);
  });
});

test('a busy port leaves the router off with a readable reason', async () => {
  const blocker = createServer();
  await new Promise<void>((done) => blocker.listen(0, '127.0.0.1', () => done()));
  const port = (blocker.address() as { port: number }).port;
  const dir = mkdtempSync(join(tmpdir(), 'devweft-router-busy-'));
  try {
    const started = await startRouterServer({ service: fakeService([]), tokenFile: join(dir, 'router-token'), port });
    assert.equal(started.ok, false);
    if (!started.ok) {
      assert.equal(started.reason, 'port-in-use');
      assert.match(started.message, new RegExp(`Port ${port} is in use`));
    }
  } finally {
    blocker.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
