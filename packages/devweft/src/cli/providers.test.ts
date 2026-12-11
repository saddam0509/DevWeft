import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Platform } from '../platform/index.ts';
import type { DataRoots } from '../platform/index.ts';
import { EXIT_FAILURE, EXIT_OK, EXIT_USAGE, EXIT_UNREACHABLE } from './client.ts';
import type { ClientOutcome } from './client.ts';
import { runProvidersCommand } from './providers.ts';
import type { ProvidersApiClient, ConnectionTestBody } from './providers.ts';
import type { CliIo } from './index.ts';

// M9-03 (ADR-041 decision 5; ADR-017/018/020): `devweft providers test` is a
// loopback client only — it never opens the store; exit 0 on `ok`, 1 when
// the test ran and failed; unreachable exits 4; usage errors exit 2 before
// connecting; model/key flags forward to the controller.

interface Capture {
  io: CliIo;
  out: string[];
  err: string[];
}

function ioFor(cwd: string): Capture {
  const out: string[] = [];
  const err: string[] = [];
  const io: CliIo = {
    stdout: (t: string) => { out.push(t); },
    stderr: (t: string) => { err.push(t); },
    prompt: async () => '',
    cwd,
    env: {},
  };
  return { io, out, err };
}

function rootsFor(home: string): DataRoots {
  return Platform.paths({ home, env: {}, cwd: home });
}

function stubClient(body: ConnectionTestBody | { fail: ClientOutcome<never> }): {
  client: ProvidersApiClient;
  calls: Array<{ method: string; path: string; body?: unknown }>;
} {
  const calls: Array<{ method: string; path: string; body?: unknown }> = [];
  const client: ProvidersApiClient = {
    async request<T>(method: string, path: string, reqBody?: unknown): Promise<ClientOutcome<T>> {
      calls.push({ method, path, body: reqBody });
      if ('fail' in body) return body.fail as ClientOutcome<T>;
      return { ok: true, value: body as T };
    },
  };
  return { client, calls };
}

function withTempHome(fn: (home: string) => Promise<void>): Promise<void> {
  const home = mkdtempSync(join(tmpdir(), 'devweft-providers-cli-'));
  return fn(home).finally(() => rmSync(home, { recursive: true, force: true }));
}

const okBody: ConnectionTestBody = { ok: true, latencyMs: 42, detail: 'Connected to openai; 12 models listed.', checkedAt: '2026-12-11T12:00:00.000Z' };
const failBody: ConnectionTestBody = { ok: false, latencyMs: null, detail: 'Could not reach the endpoint (connection refused or timed out).', checkedAt: '2026-12-11T12:00:00.000Z' };

test('providers test prints ok and exits 0, forwarding model and key', async () => {
  await withTempHome(async (home) => {
    const { client, calls } = stubClient(okBody);
    const cap = ioFor(home);
    const code = await runProvidersCommand(
      { roots: rootsFor(home), args: ['test', 'openai', '--model', 'gpt-5', '--key', 'vault-1'], json: false, client },
      cap.io,
    );
    assert.equal(code, EXIT_OK, cap.err.join(''));
    assert.deepEqual(calls, [{ method: 'POST', path: '/v1/providers/openai/test', body: { model: 'gpt-5', keyId: 'vault-1' } }]);
    const text = cap.out.join('');
    assert.match(text, /ok/);
    assert.match(text, /Connected to openai/);
    assert.match(text, /42 ms/);
  });
});

test('providers test --json emits the result object verbatim', async () => {
  await withTempHome(async (home) => {
    const { client } = stubClient(okBody);
    const cap = ioFor(home);
    const code = await runProvidersCommand({ roots: rootsFor(home), args: ['test', 'openai', '--json'], json: true, client }, cap.io);
    assert.equal(code, EXIT_OK, cap.err.join(''));
    assert.deepEqual(JSON.parse(cap.out.join('')) as ConnectionTestBody, okBody);
  });
});

test('providers test exits 1 when the test ran and failed', async () => {
  await withTempHome(async (home) => {
    const { client } = stubClient(failBody);
    const cap = ioFor(home);
    const code = await runProvidersCommand({ roots: rootsFor(home), args: ['test', 'magpie'], json: false, client }, cap.io);
    assert.equal(code, EXIT_FAILURE, cap.err.join(''));
    assert.match(cap.out.join(''), /failed/);
    assert.match(cap.out.join(''), /Could not reach/);
  });
});

// CORRECTION 2: a 401 keeps its existing message and gains the key hint.
test('providers test 401 keeps the rejected-key message and adds the key hint', async () => {
  await withTempHome(async (home) => {
    const rejected: ConnectionTestBody = {
      ok: false,
      latencyMs: 7,
      detail: 'The endpoint rejected the key (HTTP 401/403). Check the key and try again.',
      checkedAt: '2026-12-11T12:00:00.000Z',
    };
    const { client } = stubClient(rejected);
    const cap = ioFor(home);
    const code = await runProvidersCommand({ roots: rootsFor(home), args: ['test', 'omniroute'], json: false, client }, cap.io);
    assert.equal(code, EXIT_FAILURE, cap.err.join(''));
    const text = cap.out.join('');
    assert.match(text, /The endpoint rejected the key \(HTTP 401\/403\)\. Check the key and try again\./);
    assert.match(text, /\(devweft key add omniroute\)/);
    assert.match(text, /7 ms/);
  });
});

test('providers test without a controller reports unreachable (exit 4)', async () => {
  await withTempHome(async (home) => {
    const cap = ioFor(home);
    const code = await runProvidersCommand({ roots: rootsFor(home), args: ['test', 'openai'], json: false }, cap.io);
    assert.equal(code, EXIT_UNREACHABLE, cap.err.join(''));
  });
});

test('providers usage errors exit 2 before connecting', async () => {
  await withTempHome(async (home) => {
    const { client, calls } = stubClient(okBody);
    for (const args of [[], ['bogus'], ['test'], ['test', 'openai', 'extra'], ['test', 'openai', '--nope']]) {
      const cap = ioFor(home);
      const code = await runProvidersCommand({ roots: rootsFor(home), args, json: false, client }, cap.io);
      assert.equal(code, EXIT_USAGE, `args ${JSON.stringify(args)}: ${cap.err.join('')}`);
      assert.match(cap.err.join(''), /Usage: devweft providers test/);
    }
    assert.equal(calls.length, 0, 'no request issued for usage errors');
  });
});
