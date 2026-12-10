import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runCli } from './index.ts';
import type { CliIo } from './index.ts';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { createApiServer, requireBearerToken } from '../api/index.ts';
import type { ApiServer } from '../api/index.ts';
import { loadConfig } from '../config/index.ts';
import { Platform } from '../platform/index.ts';
import type { DataRoots } from '../platform/index.ts';
import { ServeHandler } from './serve.ts';
import { runAccountCommand } from './accounts.ts';
import type { AccountApiClient } from './accounts.ts';
import type { ClientOutcome } from './client.ts';
import { EXIT_UNREACHABLE } from './client.ts';
import type { AccountStatus } from '../accounts/index.ts';

// M2-03 correction (ADR-017 single writer): the account CLI is a loopback
// client. These tests run a real in-process controller (store + ServeHandler
// + API server on an ephemeral loopback port) and drive the CLI against it
// through livedata.json discovery in a temp DEVWEFT_HOME — never opening
// the store from the CLI side.

interface Captured {
  out: string[];
  err: string[];
  io: CliIo;
}

function fakeIo(home: string): Captured {
  const out: string[] = [];
  const err: string[] = [];
  const io: CliIo = {
    stdout: (text: string) => { out.push(text); },
    stderr: (text: string) => { err.push(text); },
    cwd: home,
    env: { ...process.env, DEVWEFT_HOME: home },
    prompt: async () => '',
  };
  return { out, err, io };
}

interface Fixture {
  home: string;
  roots: DataRoots;
  store: Store;
  server: ApiServer;
  port: number;
}

async function setupLive(): Promise<Fixture> {
  const home = mkdtempSync(join(tmpdir(), 'devweft-account-cli-'));
  const roots = Platform.paths({ home, env: {}, cwd: home });
  Platform.ensureRoots(roots);
  writeFileSync(join(roots.config, 'config.json'), '{"$schema":"urn:devweft:schema:config:v1"}\n', 'utf8');
  const store = openStore(join(roots.data, 'devweft.db'));
  const config = loadConfig({ userFile: join(roots.config, 'config.json') });
  const handler = new ServeHandler(store, config, 'cli', roots.data);
  const tokenFile = join(roots.config, 'api-token');
  requireBearerToken(tokenFile);
  const server = createApiServer({ store, tokenFile, handlers: handler });
  const { port } = await server.listen();
  writeFileSync(join(roots.data, 'livedata.json'), JSON.stringify({ port, pid: process.pid }) + '\n', { mode: 0o600 });
  return { home, roots, store, server, port };
}

async function teardown(f: Fixture): Promise<void> {
  await f.server.close();
  f.store.close();
  rmSync(f.home, { recursive: true, force: true });
}

async function run(home: string, args: string[]): Promise<{ code: number; out: string; err: string }> {
  const cap = fakeIo(home);
  const { code } = await runCli(args, cap.io);
  return { code, out: cap.out.join(''), err: cap.err.join('') };
}

test('account add then status shows provider, signedIn and no credential material (scenario: Account CLI reports sign-in state only)', async () => {
  const f = await setupLive();
  try {
    const added = await run(f.home, ['account', 'add', '--id', 'acct-1', '--provider', 'acme']);
    assert.equal(added.code, 0, added.err);
    assert.match(added.out, /acct-1/);
    assert.match(added.out, /acme/);

    const status = await run(f.home, ['account', 'status', '--id', 'acct-1']);
    assert.equal(status.code, 0, status.err);
    assert.match(status.out, /provider: acme/);
    assert.match(status.out, /signedIn: false/);
    assert.ok(!/token|secret|password|api[-_ ]?key|credential/i.test(status.out), status.out);
  } finally {
    await teardown(f);
  }
});

test('account sign-in records native sign-in state; sign-out clears it (scenario: Subscription account used via runner sign-in)', async () => {
  const f = await setupLive();
  try {
    await run(f.home, ['account', 'add', '--id', 'acct-1', '--provider', 'acme']);
    const signedIn = await run(f.home, ['account', 'sign-in', '--id', 'acct-1']);
    assert.equal(signedIn.code, 0, signedIn.err);
    const status = await run(f.home, ['account', 'status', '--id', 'acct-1']);
    assert.match(status.out, /signedIn: true/);
    assert.match(status.out, /signedInAt: \d+/);

    const signedOut = await run(f.home, ['account', 'sign-out', '--id', 'acct-1']);
    assert.equal(signedOut.code, 0, signedOut.err);
    const after = await run(f.home, ['account', 'status', '--id', 'acct-1']);
    assert.match(after.out, /signedIn: false/);
  } finally {
    await teardown(f);
  }
});

test('account pause records limit_pauses state visible in status; clear-pause removes it (scenario: Paused account waits for reset)', async () => {
  const f = await setupLive();
  try {
    await run(f.home, ['account', 'add', '--id', 'acct-1', '--provider', 'acme']);
    const paused = await run(f.home, ['account', 'pause', '--id', 'acct-1', '--until', '1893456000000', '--source', 'official-store']);
    assert.equal(paused.code, 0, paused.err);
    const status = await run(f.home, ['account', 'status', '--id', 'acct-1']);
    assert.match(status.out, /pausedUntil: 1893456000000/);
    assert.match(status.out, /resetSource: official-store/);

    const cleared = await run(f.home, ['account', 'clear-pause', '--id', 'acct-1']);
    assert.equal(cleared.code, 0, cleared.err);
    const after = await run(f.home, ['account', 'status', '--id', 'acct-1']);
    assert.match(after.out, /pausedUntil: none/);
  } finally {
    await teardown(f);
  }
});

test('pause accepts an ISO timestamp and rejects an unparseable one', async () => {
  const f = await setupLive();
  try {
    await run(f.home, ['account', 'add', '--id', 'acct-1', '--provider', 'acme']);
    const ok = await run(f.home, ['account', 'pause', '--id', 'acct-1', '--until', '2030-01-01T00:00:00.000Z', '--source', 'official-store']);
    assert.equal(ok.code, 0, ok.err);
    const bad = await run(f.home, ['account', 'pause', '--id', 'acct-1', '--until', 'not-a-date', '--source', 'official-store']);
    assert.equal(bad.code, 1, bad.out);
    assert.match(bad.err, /epoch|ISO|timestamp/i);
  } finally {
    await teardown(f);
  }
});

test('credential-shaped flags are refused as usage errors and store nothing (scenario: Credentials never written to the store)', async () => {
  const f = await setupLive();
  try {
    for (const flag of ['--token', '--api-key', '--password', '--secret', '--credential']) {
      const res = await run(f.home, ['account', 'add', '--id', 'acct-1', '--provider', 'acme', flag, 'hunter2']);
      assert.equal(res.code, 2, `${flag}: ${res.out} ${res.err}`);
    }
    const status = await run(f.home, ['account', 'status', '--id', 'acct-1']);
    assert.equal(status.code, 1, 'refused adds must not create the account');
    assert.equal(f.store.getAccount('acct-1'), null);
  } finally {
    await teardown(f);
  }
});

test('account list shows accounts and filters by provider; --json emits one object per line', async () => {
  const f = await setupLive();
  try {
    await run(f.home, ['account', 'add', '--id', 'a1', '--provider', 'acme']);
    await run(f.home, ['account', 'add', '--id', 'a2', '--provider', 'beta']);
    const all = await run(f.home, ['account', 'list']);
    assert.equal(all.code, 0, all.err);
    assert.match(all.out, /a1/);
    assert.match(all.out, /a2/);
    const filtered = await run(f.home, ['account', 'list', '--provider', 'beta']);
    assert.match(filtered.out, /a2/);
    assert.ok(!filtered.out.includes('a1'), filtered.out);

    const json = await run(f.home, ['account', 'status', '--id', 'a1', '--json']);
    assert.equal(json.code, 0, json.err);
    const lines = json.out.trim().split('\n').filter(Boolean);
    assert.equal(lines.length, 1);
    const parsed = JSON.parse(lines[0] as string) as Record<string, unknown>;
    assert.equal(parsed.id, 'a1');
    assert.equal(parsed.provider, 'acme');
    assert.equal(parsed.signedIn, false);
    assert.ok(!('token' in parsed) && !('apiKey' in parsed) && !('password' in parsed));
  } finally {
    await teardown(f);
  }
});

test('unknown account, duplicate add and missing flags fail with documented codes', async () => {
  const f = await setupLive();
  try {
    const missing = await run(f.home, ['account', 'status', '--id', 'ghost']);
    assert.equal(missing.code, 1);
    assert.match(missing.err, /unknown account/);

    await run(f.home, ['account', 'add', '--id', 'a1', '--provider', 'acme']);
    const dup = await run(f.home, ['account', 'add', '--id', 'a1', '--provider', 'acme']);
    assert.equal(dup.code, 1);
    assert.match(dup.err, /already exists/);

    const noFlags = await run(f.home, ['account', 'add']);
    assert.equal(noFlags.code, 2);
    const noSub = await run(f.home, ['account']);
    assert.equal(noSub.code, 2);
    const bogus = await run(f.home, ['account', 'frobnicate']);
    assert.equal(bogus.code, 2);
  } finally {
    await teardown(f);
  }
});

test('without a running controller the CLI fails unreachable and writes no store (scenario: controller not running)', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-account-offline-'));
  try {
    const res = await run(home, ['account', 'add', '--id', 'acct-1', '--provider', 'acme']);
    assert.equal(res.code, EXIT_UNREACHABLE, res.err);
    assert.match(res.err, /controller unreachable/);
    assert.match(res.err, /devweft serve/);
    // The CLI never created a store or data root files of its own.
    assert.equal(existsSync(join(home, 'data', 'devweft.db')), false);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('CLI maps a stub not-admitted outcome to exit 3 without rendering (stub client seam)', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-account-stub-'));
  try {
    const seen: Array<{ method: string; path: string; body?: unknown }> = [];
    const stub: AccountApiClient = {
      async request<T>(method: string, path: string, body?: unknown): Promise<ClientOutcome<T>> {
        seen.push({ method, path, body });
        return { ok: false, exitCode: 3, message: 'principal lacks the required scope' } as ClientOutcome<T>;
      },
    };
    const cap = fakeIo(home);
    const code = await runAccountCommand(
      { roots: { config: home, data: home, logs: home, cache: home }, args: ['sign-out', '--id', 'a1'], json: false, client: stub },
      cap.io,
    );
    assert.equal(code, 3);
    assert.match(cap.err.join(''), /lacks the required scope/);
    assert.equal(cap.out.join(''), '');
    assert.deepEqual(seen, [{ method: 'POST', path: '/v1/accounts/a1/commands', body: { command: 'sign-out' } }]);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('CLI renders a stub account status as data (stub client seam)', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-account-stub2-'));
  try {
    const account: AccountStatus = { id: 'a1', provider: 'acme', signedIn: true, signedInAt: 1_700_000_000_000, pausedUntil: null, resetSource: null };
    const stub: AccountApiClient = {
      async request<T>(): Promise<ClientOutcome<T>> {
        return { ok: true, value: { account } as T };
      },
    };
    const cap = fakeIo(home);
    const code = await runAccountCommand(
      { roots: { config: home, data: home, logs: home, cache: home }, args: ['status', '--id', 'a1'], json: false, client: stub },
      cap.io,
    );
    assert.equal(code, 0);
    assert.match(cap.out.join(''), /signedIn: true/);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});
