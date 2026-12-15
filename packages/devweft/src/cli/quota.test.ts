import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import http from 'node:http';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { createApiServer, requireBearerToken } from '../api/index.ts';
import type { ApiServer, Principal } from '../api/index.ts';
import { Platform } from '../platform/index.ts';
import type { DataRoots } from '../platform/index.ts';
import { addAccount, recordSignIn, recordLimitPause } from '../accounts/index.ts';
import type { QuotaViewRow } from '../accounts/index.ts';
import { ServeHandler } from './serve.ts';
import { runQuotaCommand } from './quota.ts';
import type { QuotaApiClient } from './quota.ts';
import { EXIT_OK, EXIT_FAILURE, EXIT_USAGE, EXIT_NOT_ADMITTED, EXIT_UNREACHABLE } from './client.ts';
import type { ClientOutcome } from './client.ts';
import type { CliIo } from './index.ts';

// M2-09 (design decision 4): `devweft quota [--json]` is a loopback client
// only — it never opens the store, and unknown quota is printed as
// "unknown", never a number. The running controller owns the store
// (ADR-017); admission (`read` scope) runs server-side before the route.

const NOW = 1_800_000_000_000;

interface Resp {
  status: number;
  body: string;
  json: Record<string, unknown>;
}

function request(
  port: number,
  method: string,
  path: string,
  options: { token?: string } = {},
): Promise<Resp> {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        host: '127.0.0.1',
        port,
        method,
        path,
        headers: {
          host: `127.0.0.1:${port}`,
          ...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
        },
      },
      (res) => {
        let data = '';
        res.on('data', (c: Buffer) => { data += c.toString('utf8'); });
        res.on('end', () => {
          let json: Record<string, unknown> = {};
          try { json = JSON.parse(data) as Record<string, unknown>; } catch { /* keep {} */ }
          resolve({ status: res.statusCode ?? 0, body: data, json });
        });
      },
    );
    req.on('error', reject);
    req.end();
  });
}

interface Fixture {
  home: string;
  roots: DataRoots;
  store: Store;
  handler: ServeHandler;
  server: ApiServer;
  port: number;
  token: string;
}

async function setup(): Promise<Fixture> {
  const home = mkdtempSync(join(tmpdir(), 'devweft-quota-serve-'));
  const roots = Platform.paths({ home, env: {}, cwd: home });
  Platform.ensureRoots(roots);
  const store = openStore(join(roots.data, 'devweft.db'));
  const handler = new ServeHandler(store, { get: () => [] } as never, 'cli', roots.data);
  const tokenFile = join(roots.config, 'api-token');
  const server = createApiServer({ store, tokenFile, handlers: handler, quota: handler.quotaSeam() });
  const { port } = await server.listen();
  const token = requireBearerToken(tokenFile);
  return { home, roots, store, handler, server, port, token };
}

async function teardown(f: Fixture): Promise<void> {
  await f.server.close();
  f.store.close();
  rmSync(f.home, { recursive: true, force: true });
}

function ioFor(home: string): { io: CliIo; out: string[]; err: string[] } {
  const out: string[] = [];
  const err: string[] = [];
  const io: CliIo = {
    stdout: (t) => { out.push(t); },
    stderr: (t) => { err.push(t); },
    prompt: async () => '',
    cwd: home,
    env: { DEVWEFT_HOME: home },
  };
  return { io, out, err };
}

interface QuotaBody {
  rows: QuotaViewRow[];
  total: number;
}

function stubClient(body: QuotaBody | { fail: ClientOutcome<never> }): { client: QuotaApiClient; calls: string[] } {
  const calls: string[] = [];
  const client: QuotaApiClient = {
    async request<T>(method: string, path: string): Promise<ClientOutcome<T>> {
      calls.push(`${method} ${path}`);
      if ('fail' in body) return body.fail as ClientOutcome<T>;
      const url = new URL(path, 'http://loopback.invalid');
      const limit = Number(url.searchParams.get('limit') ?? '25');
      const offset = Number(url.searchParams.get('offset') ?? '0');
      return { ok: true, value: { rows: body.rows.slice(offset, offset + limit), total: body.total } as T };
    },
  };
  return { client, calls };
}

const sampleBody: QuotaBody = {
  rows: [
    {
      id: 'acct-1',
      provider: 'acme',
      signedIn: true,
      signedInAt: NOW - 3_600_000,
      availability: { state: 'limit-paused', pausedUntil: NOW + 7_200_000, resetSource: 'official-store' },
      attemptsLast24h: 3,
      remaining: { state: 'unknown', reason: 'no-reader' },
    },
    {
      id: 'acct-2',
      provider: 'beta',
      signedIn: true,
      signedInAt: NOW - 60_000,
      availability: { state: 'available' },
      attemptsLast24h: 0,
      remaining: { state: 'reported', remaining: 42, unit: 'credits', window: 'daily', at: NOW - 5_000, source: 'beta-official' },
    },
  ],
  total: 2,
};

test('human rendering shows one line per account with unknown as text, never a number', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-quota-cli-'));
  try {
    const { io, out, err } = ioFor(home);
    const { client, calls } = stubClient(sampleBody);
    const code = await runQuotaCommand({ roots: Platform.paths({ home, env: {}, cwd: home }), args: [], json: false, client }, io);
    assert.equal(code, EXIT_OK);
    assert.deepEqual(err, []);
    assert.deepEqual(calls, ['GET /v1/quota?limit=100&offset=0']);
    const text = out.join('');
    assert.match(text, /acct-1/);
    assert.match(text, /acme/);
    assert.match(text, /limit-paused/);
    assert.match(text, /official-store/);
    assert.match(text, /42 credits/);
    // The unknown row inlines the settled word and shows no invented figure:
    // the only remaining figure on the page is beta's reported 42.
    assert.match(text, /unknown/);
    assert.equal((text.match(/42/g) ?? []).length, 1, text);
  } finally { rmSync(home, { recursive: true, force: true }); }
});

test('--json emits one object per line with the unknown state structured', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-quota-cli-'));
  try {
    const { io, out } = ioFor(home);
    const { client } = stubClient(sampleBody);
    const code = await runQuotaCommand({ roots: Platform.paths({ home, env: {}, cwd: home }), args: [], json: true, client }, io);
    assert.equal(code, EXIT_OK);
    const lines = out.join('').trim().split('\n').filter(Boolean);
    assert.equal(lines.length, 2);
    const first = JSON.parse(lines[0] as string) as Record<string, unknown>;
    assert.equal(first.id, 'acct-1');
    assert.deepEqual(first.remaining, { state: 'unknown', reason: 'no-reader' });
    const second = JSON.parse(lines[1] as string) as Record<string, unknown>;
    assert.equal(((second.remaining ?? {}) as Record<string, unknown>).state, 'reported');
    assert.equal(((second.remaining ?? {}) as Record<string, unknown>).remaining, 42);
  } finally { rmSync(home, { recursive: true, force: true }); }
});

test('empty quota prints "(no accounts)"', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-quota-cli-'));
  try {
    const { io, out } = ioFor(home);
    const { client } = stubClient({ rows: [], total: 0 });
    const code = await runQuotaCommand({ roots: Platform.paths({ home, env: {}, cwd: home }), args: [], json: false, client }, io);
    assert.equal(code, EXIT_OK);
    assert.match(out.join(''), /\(no accounts\)/);
  } finally { rmSync(home, { recursive: true, force: true }); }
});

test('unexpected arguments are usage errors and never reach the API', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-quota-cli-'));
  try {
    const { io, out, err } = ioFor(home);
    const { client, calls } = stubClient(sampleBody);
    const code = await runQuotaCommand({ roots: Platform.paths({ home, env: {}, cwd: home }), args: ['acct-1'], json: false, client }, io);
    assert.equal(code, EXIT_USAGE);
    assert.deepEqual(calls, []);
    assert.equal(out.join(''), '');
    assert.match(err.join(''), /Usage: devweft quota/);
  } finally { rmSync(home, { recursive: true, force: true }); }
});

test('client failures pass their exit codes through', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-quota-cli-'));
  try {
    const cases: Array<[ClientOutcome<never>, number]> = [
      [{ ok: false, exitCode: EXIT_NOT_ADMITTED, message: 'not admitted' }, EXIT_NOT_ADMITTED],
      [{ ok: false, exitCode: EXIT_UNREACHABLE, message: 'controller unreachable' }, EXIT_UNREACHABLE],
      [{ ok: false, exitCode: EXIT_FAILURE, message: 'boom' }, EXIT_FAILURE],
    ];
    for (const [fail, expected] of cases) {
      const { io, err } = ioFor(home);
      const { client } = stubClient({ fail });
      const code = await runQuotaCommand({ roots: Platform.paths({ home, env: {}, cwd: home }), args: [], json: false, client }, io);
      assert.equal(code, expected);
      assert.match(err.join(''), /devweft quota:/);
    }
  } finally { rmSync(home, { recursive: true, force: true }); }
});

test('GET /v1/quota returns the view for a read-scope principal (scenario: Quota view is read-only)', async () => {
  const f = await setup();
  try {
    addAccount(f.store, { id: 'acct-1', provider: 'acme' });
    recordSignIn(f.store, 'acct-1', NOW - 3_600_000);
    recordLimitPause(f.store, 'acct-1', NOW + 7_200_000, 'official-store');
    f.store.appendEvent({ kind: 'attempt-launched', actor: 'scheduler', payload: { owner: 'acme/m1' } });

    const accountsBefore = f.store.listAccounts();
    const pauseBefore = f.store.getLimitPause('acct-1');
    const eventsBefore = f.store.listEvents();

    const res = await request(f.port, 'GET', '/v1/quota', { token: f.token });
    assert.equal(res.status, 200, res.body);
    const quota = (res.json.rows ?? []) as Array<Record<string, unknown>>;
    assert.equal(quota.length, 1);
    assert.equal(quota[0]?.provider, 'acme');
    assert.deepEqual(quota[0]?.availability, { state: 'limit-paused', pausedUntil: NOW + 7_200_000, resetSource: 'official-store' });
    assert.deepEqual(quota[0]?.remaining, { state: 'unknown', reason: 'no-reader' });
    assert.equal(quota[0]?.attemptsLast24h, 1);

    // Read-only: nothing changed.
    assert.deepEqual(f.store.listAccounts(), accountsBefore);
    assert.deepEqual(f.store.getLimitPause('acct-1'), pauseBefore);
    assert.deepEqual(f.store.listEvents(), eventsBefore);
  } finally { await teardown(f); }
});

test('GET /v1/quota refuses an unauthenticated request', async () => {
  const f = await setup();
  try {
    const res = await request(f.port, 'GET', '/v1/quota');
    assert.equal(res.status, 401);
    assert.equal(((res.json.error ?? {}) as Record<string, unknown>).code, 'unauthenticated');
  } finally { await teardown(f); }
});

test('handler quota view uses the handler readers', async () => {
  const f = await setup();
  try {
    addAccount(f.store, { id: 'acct-1', provider: 'acme' });
    f.handler.withQuotaReaders([{
      provider: 'acme',
      name: 'acme-official',
      async read() { return { remaining: 7, unit: 'credits', at: NOW }; },
    }]);

    const res = await request(f.port, 'GET', '/v1/quota', { token: f.token });
    assert.equal(res.status, 200, res.body);
    const quota = (res.json.rows ?? []) as Array<Record<string, unknown>>;
    const remaining = quota[0]?.remaining as Record<string, unknown>;
    assert.equal(remaining.state, 'reported');
    assert.equal(remaining.remaining, 7);
    assert.equal(remaining.source, 'acme-official');
  } finally { await teardown(f); }
});

test('devweft quota runs end to end through the loopback API', async () => {
  const f = await setup();
  try {
    addAccount(f.store, { id: 'acct-1', provider: 'acme' });
    recordLimitPause(f.store, 'acct-1', NOW + 7_200_000, 'official-store');

    const { io, out, err } = ioFor(f.home);
    const code = await runQuotaCommand({ roots: f.roots, args: [], json: false, host: '127.0.0.1', port: f.port }, io);
    assert.equal(code, EXIT_OK, err.join(''));
    const text = out.join('');
    assert.match(text, /acct-1/);
    assert.match(text, /limit-paused/);
    assert.match(text, /unknown/);
  } finally { await teardown(f); }
});

test('devweft quota with no controller running is unreachable, never a store fallback', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-quota-cli-'));
  try {
    const { io, out, err } = ioFor(home);
    // No livedata.json and no port override: discovery fails before any dial.
    const code = await runQuotaCommand({ roots: Platform.paths({ home, env: {}, cwd: home }), args: [], json: false }, io);
    assert.equal(code, EXIT_UNREACHABLE);
    assert.equal(out.join(''), '');
    assert.match(err.join(''), /devweft quota:/);
  } finally { rmSync(home, { recursive: true, force: true }); }
});

// Retained so the read-scope principal shape stays imported for readers of
// this file; the HTTP tests above exercise admission end to end.
const _principal: Principal = { kind: 'cli', id: 'cli', scopes: ['read'] };
void _principal;
