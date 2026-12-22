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
      assert.match(cap.err.join(''), /Usage: devweft providers list\|add\|remove\|enable\|disable\|test/);
    }
    assert.equal(calls.length, 0, 'no request issued for usage errors');
  });
});

// B02: `--kind` validation — unknown kind refused at CLI with hint (exit 2)
// before any controller call; valid kinds pass through verbatim; default
// is `known` without a base URL, else `custom`.
test('providers add --kind unknown exits 2 before connecting', async () => {
  await withTempHome(async (home) => {
    const { client, calls } = stubClient(okBody);
    const cap = ioFor(home);
    const code = await runProvidersCommand(
      { roots: rootsFor(home), args: ['add', 'acme', '--kind', 'bogus'], json: false, client },
      cap.io,
    );
    assert.equal(code, EXIT_USAGE, cap.err.join(''));
    assert.match(cap.err.join(''), /unknown --kind/);
    assert.match(cap.err.join(''), /Valid kinds: known, custom, local/);
    assert.equal(calls.length, 0, 'no request for unknown --kind');
  });
});

test('providers add accepts valid kinds verbatim', async () => {
  await withTempHome(async (home) => {
    for (const kind of ['known', 'custom', 'local']) {
      const calls: Array<{ method: string; path: string; body?: unknown }> = [];
      const client: ProvidersApiClient = {
        async request<T>(_m: string, _p: string, body?: unknown): Promise<ClientOutcome<T>> {
          calls.push({ method: _m, path: _p, body });
          return { ok: true, value: { provider: { id: 'acme', kind, displayName: null, enabled: false, createdAt: 1, updatedAt: 1 } } as T };
        },
      };
      const cap = ioFor(home);
      const code = await runProvidersCommand(
        { roots: rootsFor(home), args: ['add', 'acme', '--kind', kind], json: false, client },
        cap.io,
      );
      assert.equal(code, EXIT_OK, `${kind}: ${cap.err.join('')}`);
      assert.deepEqual(calls[0]?.body, { id: 'acme', kind });
    }
  });
});

test('providers add defaults --kind to known without --base-url', async () => {
  await withTempHome(async (home) => {
    const calls: Array<{ body?: unknown }> = [];
    const client: ProvidersApiClient = {
      async request<T>(_m: string, _p: string, body?: unknown): Promise<ClientOutcome<T>> {
        calls.push({ body });
        return { ok: true, value: { provider: { id: 'acme', kind: 'known', displayName: null, enabled: false, createdAt: 1, updatedAt: 1 } } as T };
      },
    };
    const cap = ioFor(home);
    const code = await runProvidersCommand(
      { roots: rootsFor(home), args: ['add', 'acme'], json: false, client },
      cap.io,
    );
    assert.equal(code, EXIT_OK, cap.err.join(''));
    assert.deepEqual(calls[0]?.body, { id: 'acme', kind: 'known' });
  });
});

// R-U02b (UF-14): `providers list` renders the shared registry records;
// enable/disable post the shared routes exactly once; a server refusal
// prints its detail verbatim and exits with the client's code.
test('providers list renders registry rows with state words and running counts', async () => {
  await withTempHome(async (home) => {
    const calls: Array<{ method: string; path: string }> = [];
    const client: ProvidersApiClient = {
      async request<T>(method: string, path: string): Promise<ClientOutcome<T>> {
        calls.push({ method, path });
        return {
          ok: true,
          value: {
            // R-U01b contract: {rows,total} pages of 100 (requestAllPages).
            rows: [
              { id: 'acme', kind: 'custom', displayName: 'Acme', baseUrl: 'https://api.acme.example/v1', models: ['m1', 'm2'], enabled: true, createdAt: 1, updatedAt: 1 },
              { id: 'beta', kind: 'custom', displayName: null, baseUrl: 'https://beta.example/v1', enabled: false, runningOnDisabledCount: 2, createdAt: 1, updatedAt: 1 },
            ],
            total: 2,
          } as T,
        };
      },
    };
    const cap = ioFor(home);
    const code = await runProvidersCommand({ roots: rootsFor(home), args: ['list'], json: false, client }, cap.io);
    assert.equal(code, EXIT_OK, cap.err.join(''));
    assert.deepEqual(calls, [{ method: 'GET', path: '/v1/providers?limit=100&offset=0' }]);
    const text = cap.out.join('');
    assert.match(text, /acme\s+custom\s+enabled/);
    assert.match(text, /models=m1,m2/);
    assert.match(text, /beta\s+custom\s+disabled \(2 running\)/);
  });
});

test('providers enable/disable post once; refusal prints the server detail', async () => {
  await withTempHome(async (home) => {
    const calls: Array<{ method: string; path: string }> = [];
    let n = 0;
    const client: ProvidersApiClient = {
      async request<T>(method: string, path: string): Promise<ClientOutcome<T>> {
        calls.push({ method, path });
        n += 1;
        if (n === 1) {
          return { ok: true, value: { provider: { id: 'acme', kind: 'custom', displayName: null, enabled: false, createdAt: 1, updatedAt: 1 } } as T };
        }
        return { ok: false, exitCode: 3, message: 'a human principal is required to enable a provider' };
      },
    };
    const cap = ioFor(home);
    const code = await runProvidersCommand({ roots: rootsFor(home), args: ['disable', 'acme'], json: false, client }, cap.io);
    assert.equal(code, EXIT_OK, cap.err.join(''));
    assert.match(cap.out.join(''), /acme disabled/);
    const cap2 = ioFor(home);
    const code2 = await runProvidersCommand({ roots: rootsFor(home), args: ['enable', 'acme'], json: false, client }, cap2.io);
    assert.equal(code2, 3);
    assert.match(cap2.err.join(''), /human principal is required/);
    assert.deepEqual(calls, [
      { method: 'POST', path: '/v1/providers/acme/disable' },
      { method: 'POST', path: '/v1/providers/acme/enable' },
    ]);
  });
});

// `providers add|remove` (cli-register-provider-agent): the CLI posts the
// same body as the web form and leaves every check to the controller.
test('providers add posts the web-form body; --model repeats; kind defaults from --base-url', async () => {
  await withTempHome(async (home) => {
    const calls: Array<{ method: string; path: string; body?: unknown }> = [];
    const client: ProvidersApiClient = {
      async request<T>(method: string, path: string, body?: unknown): Promise<ClientOutcome<T>> {
        calls.push({ method, path, body });
        return { ok: true, value: { provider: { id: 'acme', kind: 'custom', displayName: null, enabled: false, createdAt: 1, updatedAt: 1 } } as T };
      },
    };
    const cap = ioFor(home);
    const code = await runProvidersCommand({
      roots: rootsFor(home),
      args: ['add', 'acme', '--base-url', 'https://api.acme.example/v1', '--key', 'acme-key', '--model', 'a-1', '--model', 'a-2', '--name', 'Acme'],
      json: false,
      client,
    }, cap.io);
    assert.equal(code, EXIT_OK, cap.err.join(''));
    assert.deepEqual(calls, [{
      method: 'POST',
      path: '/v1/providers',
      body: { id: 'acme', kind: 'custom', displayName: 'Acme', baseUrl: 'https://api.acme.example/v1', keyId: 'acme-key', models: ['a-1', 'a-2'] },
    }]);
    assert.match(cap.out.join(''), /registered acme\s+custom\s+disabled/);
    assert.match(cap.out.join(''), /providers enable acme/);
  });
});

test('providers add without --base-url or --kind registers a known provider; a controller refusal prints verbatim', async () => {
  await withTempHome(async (home) => {
    const calls: Array<{ body?: unknown }> = [];
    const client: ProvidersApiClient = {
      async request<T>(_m: string, _p: string, body?: unknown): Promise<ClientOutcome<T>> {
        calls.push({ body });
        return { ok: false, exitCode: EXIT_FAILURE, message: 'custom provider needs baseUrl' } as ClientOutcome<T>;
      },
    };
    const cap = ioFor(home);
    const code = await runProvidersCommand({ roots: rootsFor(home), args: ['add', 'openai'], json: false, client }, cap.io);
    assert.equal(code, EXIT_FAILURE);
    assert.deepEqual(calls[0]?.body, { id: 'openai', kind: 'known' });
    assert.match(cap.err.join(''), /custom provider needs baseUrl/);
  });
});

test('providers add without an id is a usage error before any request; remove sends DELETE', async () => {
  await withTempHome(async (home) => {
    const calls: Array<{ method: string; path: string }> = [];
    const client: ProvidersApiClient = {
      async request<T>(method: string, path: string): Promise<ClientOutcome<T>> {
        calls.push({ method, path });
        return { ok: true, value: {} as T };
      },
    };
    const bad = ioFor(home);
    assert.equal(await runProvidersCommand({ roots: rootsFor(home), args: ['add'], json: false, client }, bad.io), EXIT_USAGE);
    assert.deepEqual(calls, []);
    const cap = ioFor(home);
    assert.equal(await runProvidersCommand({ roots: rootsFor(home), args: ['remove', 'acme'], json: false, client }, cap.io), EXIT_OK);
    assert.deepEqual(calls, [{ method: 'DELETE', path: '/v1/providers/acme' }]);
    assert.match(cap.out.join(''), /removed acme/);
  });
});
