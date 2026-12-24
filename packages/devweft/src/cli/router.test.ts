import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Platform } from '../platform/index.ts';
import type { DataRoots } from '../platform/index.ts';
import { EXIT_OK, EXIT_FAILURE, EXIT_USAGE } from './client.ts';
import type { ClientOutcome } from './client.ts';
import { runRouterCommand } from './router.ts';
import type { RouterApiClient } from './router.ts';
import type { CliIo } from './index.ts';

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

function withTempHome(fn: (home: string) => Promise<void>): Promise<void> {
  const home = mkdtempSync(join(tmpdir(), 'devweft-router-cli-'));
  return fn(home).finally(() => rmSync(home, { recursive: true, force: true }));
}

const SOURCES: RouterSourceView[] = [
  {
    id: 'kilo',
    label: 'Kilo',
    tier: 'builtin',
    auth: 'none',
    enabled: true,
    connected: true,
    status: 'ready',
    consentNeeded: true,
    consented: false,
    consentReasons: ['free models may train on prompts'],
    terms: 'Kilo terms',
    warning: null,
    limitsNote: '50 requests a day',
    verifiedOn: null,
    limits: { rpd: 50, tpd: null },
    usageToday: { requests: 3, tokens: 120 },
    priority: null,
    coolingUntil: null,
    lockReason: null,
    modelCount: 5,
  },
  {
    id: 'groq',
    label: 'Groq',
    tier: 'builtin',
    auth: 'bearer-key',
    enabled: true,
    connected: true,
    status: 'needs-key',
    consentNeeded: false,
    consented: true,
    consentReasons: [],
    terms: 'Groq terms',
    warning: null,
    limitsNote: 'small TPM',
    verifiedOn: '2026-01-01',
    limits: { rpd: null, tpd: null },
    usageToday: { requests: 0, tokens: 0 },
    priority: null,
    coolingUntil: null,
    lockReason: null,
    modelCount: null,
  },
];

interface RouterSourceView {
  id: string;
  label: string;
  tier: string;
  auth: string;
  enabled: boolean;
  connected: boolean;
  status: string;
  consentNeeded: boolean;
  consented: boolean;
  consentReasons: string[];
  terms: string;
  warning: string | null;
  limitsNote: string;
  verifiedOn: string | null;
  limits: { rpd: number | null; tpd: number | null };
  usageToday: { requests: number; tokens: number };
  priority: number | null;
  coolingUntil: number | null;
  lockReason: string | null;
  modelCount: number | null;
}

test('router status on prints endpoint, masked token and order', async () => {
  await withTempHome(async (home) => {
    const calls: Array<{ method: string; path: string }> = [];
    const client: RouterApiClient = {
      async request<T>(method: string, path: string): Promise<ClientOutcome<T>> {
        calls.push({ method, path });
        if (path === '/v1/router/sources') return { ok: true, value: { mode: 'manual' } as T };
        if (path === '/v1/router/endpoint') {
          return { ok: true, value: { running: true, reason: null, baseUrl: 'http://127.0.0.1:42107', port: 42107, tokenMasked: 'abcd…ef01' } as T };
        }
        return { ok: false, exitCode: EXIT_FAILURE, message: 'nope' } as unknown as ClientOutcome<T>;
      },
    };
    const cap = ioFor(home);
    const code = await runRouterCommand({ roots: rootsFor(home), args: ['status'], json: false, client }, cap.io);
    assert.equal(code, EXIT_OK, cap.err.join(''));
    assert.deepEqual(calls, [{ method: 'GET', path: '/v1/router/sources' }, { method: 'GET', path: '/v1/router/endpoint' }]);
    const text = cap.out.join('');
    assert.match(text, /Free router: on at http:\/\/127\.0\.0\.1:42107/);
    assert.match(text, /Token: abcd…ef01 \(show it with: devweft router token\)/);
    assert.match(text, /Order: your order/);
    assert.ok(!text.includes('the-full-secret'));
  });
});

test('router status off prints reason, never the full token', async () => {
  await withTempHome(async (home) => {
    const calls: Array<{ method: string; path: string }> = [];
    const client: RouterApiClient = {
      async request<T>(method: string, path: string): Promise<ClientOutcome<T>> {
        calls.push({ method, path });
        if (path === '/v1/router/sources') return { ok: true, value: { mode: 'auto' } as T };
        return { ok: true, value: { running: false, reason: 'port 42107 already in use', baseUrl: 'http://127.0.0.1:42107', port: 42107, tokenMasked: null, token: 'the-full-secret' } as T };
      },
    };
    const cap = ioFor(home);
    const code = await runRouterCommand({ roots: rootsFor(home), args: ['status'], json: false, client }, cap.io);
    assert.equal(code, EXIT_OK, cap.err.join(''));
    assert.match(cap.out.join(''), /Free router: off — port 42107 already in use/);
    assert.match(cap.out.join(''), /Order: automatic/);
    assert.ok(!cap.out.join('').includes('the-full-secret'));
    assert.equal(cap.err.join(''), '');
  });
});

test('router status --json emits endpoint fields', async () => {
  await withTempHome(async (home) => {
    const client: RouterApiClient = {
      async request<T>(method: string, path: string): Promise<ClientOutcome<T>> {
        if (path === '/v1/router/sources') return { ok: true, value: { mode: 'auto' } as T };
        return { ok: true, value: { running: true, reason: null, baseUrl: 'http://127.0.0.1:42107', port: 42107, tokenMasked: 'abcd…ef01' } as T };
      },
    };
    const cap = ioFor(home);
    const code = await runRouterCommand({ roots: rootsFor(home), args: ['status', '--json'], json: true, client }, cap.io);
    assert.equal(code, EXIT_OK, cap.err.join(''));
    assert.deepEqual(JSON.parse(cap.out.join('')), { running: true, reason: null, baseUrl: 'http://127.0.0.1:42107', port: 42107, tokenMasked: 'abcd…ef01', mode: 'auto' });
  });
});

test('router sources prints one line per source with padded id and slot', async () => {
  await withTempHome(async (home) => {
    const calls: Array<{ method: string; path: string }> = [];
    const client: RouterApiClient = {
      async request<T>(method: string, path: string): Promise<ClientOutcome<T>> {
        calls.push({ method, path });
        return { ok: true, value: { mode: 'manual', sources: SOURCES } as T };
      },
    };
    const cap = ioFor(home);
    const code = await runRouterCommand({ roots: rootsFor(home), args: ['sources'], json: false, client }, cap.io);
    assert.equal(code, EXIT_OK, cap.err.join(''));
    assert.deepEqual(calls, [{ method: 'GET', path: '/v1/router/sources' }]);
    const text = cap.out.join('');
    assert.match(text, /kilo\s+Ready\s+3 requests today/);
    assert.match(text, /groq\s+Needs a key\s+0 requests today/);
  });
});

test('router sources --json emits the payload verbatim', async () => {
  await withTempHome(async (home) => {
    const client: RouterApiClient = {
      async request<T>(): Promise<ClientOutcome<T>> {
        return { ok: true, value: { mode: 'auto', sources: [] } as T };
      },
    };
    const cap = ioFor(home);
    const code = await runRouterCommand({ roots: rootsFor(home), args: ['sources', '--json'], json: true, client }, cap.io);
    assert.equal(code, EXIT_OK, cap.err.join(''));
    assert.deepEqual(JSON.parse(cap.out.join('')), { mode: 'auto', sources: [] });
  });
});

test('router enable/disable PUT once', async () => {
  await withTempHome(async (home) => {
    const calls: Array<{ method: string; path: string; body?: unknown }> = [];
    const client: RouterApiClient = {
      async request<T>(method: string, path: string, body?: unknown): Promise<ClientOutcome<T>> {
        calls.push({ method, path, body });
        return { ok: true, value: { ok: true } as T };
      },
    };
    const cap = ioFor(home);
    let code = await runRouterCommand({ roots: rootsFor(home), args: ['disable', 'groq'], json: false, client }, cap.io);
    assert.equal(code, EXIT_OK, cap.err.join(''));
    code = await runRouterCommand({ roots: rootsFor(home), args: ['enable', 'groq'], json: false, client }, cap.io);
    assert.equal(code, EXIT_OK, cap.err.join(''));
    assert.deepEqual(calls, [
      { method: 'PUT', path: '/v1/router/sources/groq', body: { enabled: false } },
      { method: 'PUT', path: '/v1/router/sources/groq', body: { enabled: true } },
    ]);
    assert.match(cap.out.join(''), /groq disabled/);
    assert.match(cap.out.join(''), /groq enabled/);
  });
});

test('router order auto and manual PUT the order', async () => {
  await withTempHome(async (home) => {
    const calls: Array<{ method: string; path: string; body?: unknown }> = [];
    const client: RouterApiClient = {
      async request<T>(method: string, path: string, body?: unknown): Promise<ClientOutcome<T>> {
        calls.push({ method, path, body });
        return { ok: true, value: { mode: (body as { mode?: string }).mode ?? 'auto' } as T };
      },
    };
    const cap = ioFor(home);
    let code = await runRouterCommand({ roots: rootsFor(home), args: ['order', 'auto'], json: false, client }, cap.io);
    assert.equal(code, EXIT_OK, cap.err.join(''));
    code = await runRouterCommand({ roots: rootsFor(home), args: ['order', 'kilo', 'groq'], json: false, client }, cap.io);
    assert.equal(code, EXIT_OK, cap.err.join(''));
    assert.deepEqual(calls, [
      { method: 'PUT', path: '/v1/router/order', body: { mode: 'auto' } },
      { method: 'PUT', path: '/v1/router/order', body: { mode: 'manual', order: ['kilo', 'groq'] } },
    ]);
    assert.match(cap.out.join(''), /order automatic/);
    assert.match(cap.out.join(''), /order manual/);
  });
});

test('router consent without --accept GETs and prints terms only', async () => {
  await withTempHome(async (home) => {
    const calls: Array<{ method: string; path: string; body?: unknown }> = [];
    const client: RouterApiClient = {
      async request<T>(method: string, path: string, body?: unknown): Promise<ClientOutcome<T>> {
        calls.push({ method, path, body });
        return { ok: true, value: { id: 'kilo', terms: 'Kilo terms', warning: 'warn me', consentReasons: ['reason a'], consented: false } as T };
      },
    };
    const cap = ioFor(home);
    const code = await runRouterCommand({ roots: rootsFor(home), args: ['consent', 'kilo'], json: false, client }, cap.io);
    assert.equal(code, EXIT_OK, cap.err.join(''));
    assert.deepEqual(calls, [{ method: 'GET', path: '/v1/router/sources/kilo', body: undefined }]);
    const text = cap.out.join('');
    assert.match(text, /Kilo terms/);
    assert.match(text, /warn me/);
    assert.match(text, /- reason a/);
    assert.match(text, /Run again with --accept to agree\./);
  });
});

test('router consent --accept PUTs consent:true; --revoke PUTs consent:false', async () => {
  await withTempHome(async (home) => {
    const calls: Array<{ method: string; path: string; body?: unknown }> = [];
    const client: RouterApiClient = {
      async request<T>(method: string, path: string, body?: unknown): Promise<ClientOutcome<T>> {
        calls.push({ method, path, body });
        return { ok: true, value: { ok: true } as T };
      },
    };
    const cap = ioFor(home);
    let code = await runRouterCommand({ roots: rootsFor(home), args: ['consent', 'kilo', '--accept'], json: false, client }, cap.io);
    assert.equal(code, EXIT_OK, cap.err.join(''));
    code = await runRouterCommand({ roots: rootsFor(home), args: ['consent', 'kilo', '--revoke'], json: false, client }, cap.io);
    assert.equal(code, EXIT_OK, cap.err.join(''));
    assert.deepEqual(calls, [
      { method: 'PUT', path: '/v1/router/sources/kilo', body: { consent: true } },
      { method: 'PUT', path: '/v1/router/sources/kilo', body: { consent: false } },
    ]);
  });
});

test('router connect PUTs keyId and accountId; missing key prints server message and hint', async () => {
  await withTempHome(async (home) => {
    const calls: Array<{ method: string; path: string; body?: unknown }> = [];
    const client: RouterApiClient = {
      async request<T>(method: string, path: string, body?: unknown): Promise<ClientOutcome<T>> {
        calls.push({ method, path, body });
        if (body && typeof body === 'object' && 'keyId' in body && body.keyId === 'missing') {
          return { ok: false, exitCode: EXIT_FAILURE, message: 'No key "missing" in the vault. Add it first.' };
        }
        return { ok: true, value: { ok: true } as T };
      },
    };
    const cap = ioFor(home);
    let code = await runRouterCommand({ roots: rootsFor(home), args: ['connect', 'groq', '--key', 'vault-key-1', '--account', 'acct-1'], json: false, client }, cap.io);
    assert.equal(code, EXIT_OK, cap.err.join(''));
    assert.deepEqual(calls, [{ method: 'PUT', path: '/v1/router/sources/groq', body: { keyId: 'vault-key-1', accountId: 'acct-1' } }]);
    assert.match(cap.out.join(''), /groq connected/);

    calls.length = 0;
    cap.out.length = 0;
    cap.err.length = 0;
    code = await runRouterCommand({ roots: rootsFor(home), args: ['connect', 'groq', '--key', 'missing'], json: false, client }, cap.io);
    assert.equal(code, EXIT_FAILURE, cap.err.join(''));
    assert.match(cap.err.join(''), /No key "missing" in the vault/);
    assert.match(cap.err.join(''), /Add the key first with: devweft keys add/);
  });
});

test('router connect without --key is a usage error before any request', async () => {
  await withTempHome(async (home) => {
    const calls: Array<{ method: string; path: string }> = [];
    const client: RouterApiClient = {
      async request<T>(method: string, path: string): Promise<ClientOutcome<T>> {
        calls.push({ method, path });
        return { ok: true, value: {} as T };
      },
    };
    const cap = ioFor(home);
    const code = await runRouterCommand({ roots: rootsFor(home), args: ['connect', 'groq'], json: false, client }, cap.io);
    assert.equal(code, EXIT_USAGE, cap.err.join(''));
    assert.match(cap.err.join(''), /connect requires --key/);
    assert.equal(calls.length, 0);
  });
});

test('router test ok prints model count and latency; failure exits 1', async () => {
  await withTempHome(async (home) => {
    const calls: Array<{ method: string; path: string }> = [];
    const client: RouterApiClient = {
      async request<T>(method: string, path: string): Promise<ClientOutcome<T>> {
        calls.push({ method, path });
        return { ok: true, value: { ok: true, latencyMs: 412, modelCount: 4, outcome: 'ok' } as T };
      },
    };
    const cap = ioFor(home);
    let code = await runRouterCommand({ roots: rootsFor(home), args: ['test', 'kilo'], json: false, client }, cap.io);
    assert.equal(code, EXIT_OK, cap.err.join(''));
    assert.deepEqual(calls, [{ method: 'POST', path: '/v1/router/test/kilo' }]);
    assert.match(cap.out.join(''), /OK: 4 free models, 412 ms/);

    calls.length = 0;
    cap.out.length = 0;
    const failingClient: RouterApiClient = {
      async request<T>(method: string, path: string): Promise<ClientOutcome<T>> {
        calls.push({ method, path });
        return { ok: true, value: { ok: false, latencyMs: 0, modelCount: 0, outcome: 'auth' } as T };
      },
    };
    code = await runRouterCommand({ roots: rootsFor(home), args: ['test', 'kilo'], json: false, client: failingClient }, cap.io);
    assert.equal(code, EXIT_FAILURE, cap.err.join(''));
    assert.match(cap.out.join(''), /Failed: auth/);
  });
});

test('router explain prints numbered list and left-out lines', async () => {
  await withTempHome(async (home) => {
    const client: RouterApiClient = {
      async request<T>(): Promise<ClientOutcome<T>> {
        return { ok: true, value: { ordered: [{ source: 'kilo', model: 'kilo-model', score: 0.83 }, { source: 'groq', model: 'groq-model', score: 0.7 }], excluded: [{ source: 'dsh', model: 'dsh-model', reason: 'locked' }] } as T };
      },
    };
    const cap = ioFor(home);
    const code = await runRouterCommand({ roots: rootsFor(home), args: ['explain'], json: false, client }, cap.io);
    assert.equal(code, EXIT_OK, cap.err.join(''));
    const text = cap.out.join('');
    assert.match(text, /1\. kilo\/kilo-model  score 0.83/);
    assert.match(text, /2\. groq\/groq-model  score 0.70/);
    assert.match(text, /Left out:/);
    assert.match(text, /dsh\/dsh-model — locked/);
  });
});

test('router token prints only the raw token; --rotate POSTs rotate first', async () => {
  await withTempHome(async (home) => {
    const calls: Array<{ method: string; path: string }> = [];
    const client: RouterApiClient = {
      async request<T>(method: string, path: string): Promise<ClientOutcome<T>> {
        calls.push({ method, path });
        if (path === '/v1/router/endpoint/token') return { ok: true, value: { token: 'the-raw-token' } as T };
        if (path === '/v1/router/endpoint/rotate') return { ok: true, value: { token: 'rotated-token' } as T };
        return { ok: false, exitCode: EXIT_FAILURE, message: 'nope' } as unknown as ClientOutcome<T>;
      },
    };
    const cap = ioFor(home);
    let code = await runRouterCommand({ roots: rootsFor(home), args: ['token'], json: false, client }, cap.io);
    assert.equal(code, EXIT_OK, cap.err.join(''));
    assert.deepEqual(calls, [{ method: 'GET', path: '/v1/router/endpoint/token' }]);
    assert.equal(cap.out.join(''), 'the-raw-token\n');

    calls.length = 0;
    cap.out.length = 0;
    code = await runRouterCommand({ roots: rootsFor(home), args: ['token', '--rotate'], json: false, client }, cap.io);
    assert.equal(code, EXIT_OK, cap.err.join(''));
    assert.deepEqual(calls, [{ method: 'POST', path: '/v1/router/endpoint/rotate' }]);
    assert.equal(cap.out.join(''), 'rotated-token\n');
  });
});

test('router usage errors exit 2 before connecting', async () => {
  await withTempHome(async (home) => {
    const calls: Array<{ method: string; path: string }> = [];
    const client: RouterApiClient = {
      async request<T>(method: string, path: string): Promise<ClientOutcome<T>> {
        calls.push({ method, path });
        return { ok: true, value: {} as T };
      },
    };
    for (const args of [['bogus'], ['status', 'extra'], ['enable'], ['enable', ''], ['disable'], ['order'], ['consent'], ['consent', 'kilo', '--accept', '--revoke'], ['connect', 'kilo'], ['test'], ['token', 'extra']]) {
      const cap = ioFor(home);
      const code = await runRouterCommand({ roots: rootsFor(home), args, json: false, client }, cap.io);
      assert.equal(code, EXIT_USAGE, `args ${JSON.stringify(args)}: ${cap.err.join('')}`);
      assert.match(cap.err.join(''), /Usage: devweft router/);
    }
    assert.equal(calls.length, 0, 'no request issued for usage errors');
  });
});

test('router server refusal prints verbatim with non-zero exit', async () => {
  await withTempHome(async (home) => {
    const client: RouterApiClient = {
      async request<T>(): Promise<ClientOutcome<T>> {
        return { ok: false, exitCode: 3, message: 'a human principal is required to attach a key' };
      },
    };
    const cap = ioFor(home);
    const code = await runRouterCommand({ roots: rootsFor(home), args: ['connect', 'groq', '--key', 'k'], json: false, client }, cap.io);
    assert.equal(code, 3, cap.err.join(''));
    assert.match(cap.err.join(''), /a human principal is required to attach a key/);
  });
});

test('router controller unreachable returns the client exit code', async () => {
  await withTempHome(async (home) => {
    const cap = ioFor(home);
    const code = await runRouterCommand({ roots: rootsFor(home), args: ['status'], json: false }, cap.io);
    assert.equal(code, 4, cap.err.join(''));
  });
});

test('router sources in your order lists sources the way they are tried', async () => {
  await withTempHome(async (home) => {
    const sources = [
      { ...SOURCES[0]!, id: 'kilo', priority: 1 },
      { ...SOURCES[0]!, id: 'groq', priority: null },
      { ...SOURCES[0]!, id: 'openrouter', priority: 0 },
    ];
    const client: RouterApiClient = {
      async request<T>(): Promise<ClientOutcome<T>> {
        return { ok: true, value: { mode: 'manual', sources } as T };
      },
    };
    const cap = ioFor(home);
    assert.equal(await runRouterCommand({ roots: rootsFor(home), args: ['sources'], json: false, client }, cap.io), EXIT_OK);
    const ids = cap.out.join('').trim().split('\n').map((l) => l.split(/\s+/)[0]);
    assert.deepEqual(ids, ['openrouter', 'kilo', 'groq']);
  });
});
