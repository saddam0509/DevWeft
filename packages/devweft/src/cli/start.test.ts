import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runStartCommand, serveSpawnArgs } from './start.ts';
import { EXIT_FAILURE, EXIT_OK, EXIT_USAGE } from './client.ts';
import type { CliIo } from './index.ts';
import type { DataRoots } from '../platform/index.ts';

function makeIo(): { io: CliIo; out: string[]; err: string[] } {
  const out: string[] = [];
  const err: string[] = [];
  const io: CliIo = {
    stdout: (t) => { out.push(t); },
    stderr: (t) => { err.push(t); },
    isTTY: false,
    cwd: process.cwd(),
    env: {},
    prompt: async () => '',
  };
  return { io, out, err };
}

const roots = { config: '/tmp/cfg', data: '/tmp/data' } as unknown as DataRoots;

function healthyClient(url: string, calls: Array<{ method: string; path: string }>) {
  return {
    request: async <T>(method: string, path: string): Promise<{ ok: true; value: T }> => {
      calls.push({ method, path });
      return { ok: true, value: { url } as T };
    },
  } as never;
}

test('devweft start reuses a healthy controller and prints a fresh URL', async () => {
  const { io, out } = makeIo();
  const calls: Array<{ method: string; path: string }> = [];
  const opened: string[] = [];
  let spawned = 0;
  const code = await runStartCommand(
    { roots, args: [], json: false },
    io,
    {
      connect: async () => ({ ok: true, client: healthyClient('http://127.0.0.1:4321/ui?t=once', calls) }),
      spawnServe: async () => { spawned += 1; },
      openUrl: (u) => { opened.push(u); },
      sleep: async () => {},
    },
  );
  assert.equal(code, EXIT_OK);
  assert.equal(spawned, 0);
  assert.equal(calls[0]?.path, '/v1/ui/bootstrap');
  assert.match(out.join(''), /reusing the running controller/);
  assert.match(out.join(''), /http:\/\/127\.0\.0\.1:4321\/ui\?t=once/);
  assert.deepEqual(opened, ['http://127.0.0.1:4321/ui?t=once']);
});

test('devweft start spawns serve when no controller is live and respects --no-open', async () => {
  const { io, out } = makeIo();
  let attempts = 0;
  let spawned = 0;
  const opened: string[] = [];
  const code = await runStartCommand(
    { roots, args: ['--no-open'], json: false },
    io,
    {
      connect: async () => {
        attempts += 1;
        if (attempts === 1) return { ok: false, message: 'controller unreachable' };
        return { ok: true, client: healthyClient('http://127.0.0.1:5555/ui?t=fresh', []) };
      },
      spawnServe: async () => { spawned += 1; },
      openUrl: (u) => { opened.push(u); },
      sleep: async () => {},
      waitMs: 1000,
    },
  );
  assert.equal(code, EXIT_OK);
  assert.equal(spawned, 1);
  assert.equal(attempts, 2);
  assert.deepEqual(opened, []);
  assert.match(out.join(''), /starting devweft serve/);
  assert.match(out.join(''), /5555/);
});

test('devweft start reports a non-zero failure when serve never becomes healthy', async () => {
  const { io, err } = makeIo();
  const code = await runStartCommand(
    { roots, args: [], json: false },
    io,
    {
      connect: async () => ({ ok: false, message: 'still unreachable' }),
      spawnServe: async () => {},
      openUrl: () => {},
      sleep: async () => {},
      waitMs: 0,
    },
  );
  assert.equal(code, EXIT_FAILURE);
  assert.match(err.join(''), /did not start/);
});

test('devweft start refuses unknown options with usage error', async () => {
  const { io, err } = makeIo();
  const code = await runStartCommand(
    { roots, args: ['--bogus'], json: false },
    io,
    {
      connect: async () => ({ ok: false, message: 'should not run' }),
      spawnServe: async () => {},
      openUrl: () => {},
      sleep: async () => {},
    },
  );
  assert.equal(code, EXIT_USAGE);
  assert.match(err.join(''), /unknown option/);
});

test('serveSpawnArgs: a single executable relaunches itself with only "serve"; source runs pass the entry script', () => {
  assert.deepEqual(serveSpawnArgs(true, '/opt/devweft/bin/devweft'), ['serve']);
  assert.deepEqual(serveSpawnArgs(false, '/repo/packages/devweft/src/main.ts'), ['/repo/packages/devweft/src/main.ts', 'serve']);
  assert.equal(serveSpawnArgs(false, undefined), null);
});

test('ORC-11: start names the no-runner fix, and applies the free route only on --free-route', async () => {
  const client = {
    request: async <T>(_m: string, path: string) => ({ ok: true, value: (path.startsWith('/v1/model-verdicts') ? { rows: [], total: 0 } : { url: 'http://127.0.0.1:1/ui' }) as T }),
  } as never;
  let applied = 0;
  const deps = {
    connect: async () => ({ ok: true as const, client }),
    spawnServe: async () => {},
    openUrl: () => {},
    sleep: async () => {},
    applyFreeRoute: async () => { applied += 1; return EXIT_OK; },
  };
  const a = makeIo();
  assert.equal(await runStartCommand({ roots, args: ['--no-open'], json: false }, a.io, deps), EXIT_OK);
  assert.match(a.out.join(''), /no runner configured .*--free-route/);
  assert.equal(applied, 0, 'never applied without the owner flag');
  const b = makeIo();
  assert.equal(await runStartCommand({ roots, args: ['--no-open', '--free-route'], json: false }, b.io, deps), EXIT_OK);
  assert.equal(applied, 1);
});
