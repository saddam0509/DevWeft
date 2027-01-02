import { test } from 'node:test';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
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
import { runRemoteCommand } from './remote.ts';
import type { RemoteApiClient, RemoteView } from './remote.ts';
import type { ClientOutcome } from './client.ts';
import { EXIT_UNREACHABLE } from './client.ts';

// M4-01 (ADR-017 single writer): the remote CLI is a loopback client. These
// tests run a real in-process controller (store + ServeHandler + API server
// on an ephemeral loopback port) and drive the CLI against it through
// livedata.json discovery in a temp DEVWEFT_HOME — never opening the store
// from the CLI side. One test uses an injected stub client to assert the
// exact refusal plumbing without a server.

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
  bare: string;
  roots: DataRoots;
  store: Store;
  server: ApiServer;
  port: number;
}

async function setupLive(): Promise<Fixture> {
  const home = mkdtempSync(join(tmpdir(), 'devweft-remote-cli-'));
  const roots = Platform.paths({ home, env: {}, cwd: home });
  Platform.ensureRoots(roots);
  writeFileSync(join(roots.config, 'config.json'), '{"$schema":"urn:devweft:schema:config:v1"}\n', 'utf8');
  const store = openStore(join(roots.data, 'devweft.db'));
  const bare = join(home, 'remote.git');
  execFileSync('git', ['init', '-q', '--bare', bare]);
  store.addProject({ id: 'proj-a', repositoryPath: home, targetBranch: 'main' });
  const config = loadConfig({ userFile: join(roots.config, 'config.json') });
  const handler = new ServeHandler(store, config, 'cli', roots.data);
  const tokenFile = join(roots.config, 'api-token');
  requireBearerToken(tokenFile);
  const server = createApiServer({ store, tokenFile, handlers: handler });
  const { port } = await server.listen();
  writeFileSync(join(roots.data, 'livedata.json'), JSON.stringify({ port, pid: process.pid }) + '\n', { mode: 0o600 });
  return { home, bare, roots, store, server, port };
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

test('remote connect then status shows URL, scopes and auth method only (scenario: Human connects with approved scopes)', async () => {
  const f = await setupLive();
  try {
    const connected = await run(f.home, ['remote', 'connect', '--project', 'proj-a', '--url', f.bare, '--auth', 'gh', '--scopes', 'push-task']);
    assert.equal(connected.code, 0, connected.err);
    assert.match(connected.out, /proj-a/);
    assert.match(connected.out, /auth: gh/);
    assert.match(connected.out, /scopes: push-task/);

    const status = await run(f.home, ['remote', 'status', '--project', 'proj-a']);
    assert.equal(status.code, 0, status.err);
    assert.ok(status.out.includes(`url: ${f.bare}`), status.out);
    assert.ok(!/token|secret|password|api[-_ ]?key|credential/i.test(status.out), status.out);

    const stored = f.store.getRemote('proj-a');
    assert.deepEqual([...(stored?.scopes ?? [])], ['push-task']);
    assert.equal(stored?.auth, 'gh');
  } finally {
    await teardown(f);
  }
});

test('remote scopes replaces the approved set; disconnect removes the record', async () => {
  const f = await setupLive();
  try {
    await run(f.home, ['remote', 'connect', '--project', 'proj-a', '--url', f.bare, '--auth', 'credential-helper', '--scopes', 'push-task']);
    const widened = await run(f.home, ['remote', 'scopes', '--project', 'proj-a', '--scopes', 'push-task,push-ai']);
    assert.equal(widened.code, 0, widened.err);
    assert.match(widened.out, /push-ai/);
    assert.deepEqual([...(f.store.getRemote('proj-a')?.scopes ?? [])], ['push-task', 'push-ai']);

    const gone = await run(f.home, ['remote', 'disconnect', '--project', 'proj-a']);
    assert.equal(gone.code, 0, gone.err);
    assert.equal(f.store.getRemote('proj-a'), null);

    const status = await run(f.home, ['remote', 'status', '--project', 'proj-a']);
    assert.notEqual(status.code, 0);
  } finally {
    await teardown(f);
  }
});

test('remote settings is refused by the controller and changes nothing (scenario: Settings change refused before any remote call)', async () => {
  const f = await setupLive();
  try {
    await run(f.home, ['remote', 'connect', '--project', 'proj-a', '--url', f.bare, '--auth', 'gh', '--scopes', 'push-task']);
    const refused = await run(f.home, ['remote', 'settings', '--project', 'proj-a', '--setting', 'branch-protection']);
    assert.equal(refused.code, 3, `${refused.out}\n${refused.err}`);
    const row = f.store.getRemote('proj-a');
    assert.equal(row?.url, f.bare);
    assert.deepEqual([...(row?.scopes ?? [])], ['push-task']);
    const refusedEvents = f.store.listEvents({ limit: 100 }).filter((e) => e.kind === 'remote.settings-refused');
    assert.equal(refusedEvents.length, 1);
  } finally {
    await teardown(f);
  }
});

test('remote push with no remote reports the refusal and attempts nothing (scenario: Push refused with no remote)', async () => {
  const f = await setupLive();
  try {
    const res = await run(f.home, ['remote', 'push', '--project', 'proj-a', '--ref', 'task/t1-work', '--repo', '/tmp/anywhere']);
    assert.equal(res.code, 1, res.err);
    assert.match(res.err, /push refused: no-remote/);
    const issues = await run(f.home, ['--json', 'remote', 'issues', '--project', 'proj-a']);
    assert.equal(issues.code, 1);
    assert.deepEqual(JSON.parse(issues.out), { ok: false, reason: 'no-remote', issues: [] });
    const help = await run(f.home, ['remote', '--help']);
    assert.match(help.out, /--scopes/);
    assert.equal(f.store.listEvents({ limit: 100 }).filter((e) => e.kind === 'remote.push-refused').length, 1);
  } finally {
    await teardown(f);
  }
});

test('remote CLI with no live controller fails unreachable and never opens the store', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-remote-offline-'));
  try {
    const cap = fakeIo(home);
    const code = await runRemoteCommand({ roots: Platform.paths({ home, env: {}, cwd: home }), args: ['status', '--project', 'proj-a'], json: false }, cap.io);
    assert.equal(code, EXIT_UNREACHABLE);
    assert.match(cap.err.join(''), /controller unreachable/);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('credential-shaped flags are usage errors by construction (--token is not accepted)', async () => {
  const f = await setupLive();
  try {
    const res = await run(f.home, ['remote', 'connect', '--project', 'proj-a', '--url', f.bare, '--auth', 'keychain-token', '--token', 'ghp_secret']);
    assert.equal(res.code, 2, `${res.out}\n${res.err}`);
    assert.equal(f.store.getRemote('proj-a'), null);
  } finally {
    await teardown(f);
  }
});

test('injected stub client: settings refusal outcome and connect body carry no credential fields', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-remote-stub-'));
  try {
    const calls: Array<{ method: string; path: string; body?: unknown }> = [];
    const remote: RemoteView = {
      projectId: 'proj-a', url: '/tmp/proj-a.git', scopes: ['push-task'], auth: 'gh', keychainRef: null, createdAt: 1, updatedAt: 1,
    };
    const client: RemoteApiClient = {
      async request<T>(method: string, path: string, body?: unknown): Promise<ClientOutcome<T>> {
        calls.push({ method, path, body });
        if (path === '/v1/remotes' && method === 'POST') return { ok: true, value: { remote } as T };
        return { ok: false, exitCode: 3, message: 'repository settings changes are refused' };
      },
    };
    const cap = fakeIo(home);
    const connectCode = await runRemoteCommand(
      { roots: Platform.paths({ home, env: {}, cwd: home }), args: ['connect', '--project', 'proj-a', '--url', '/tmp/proj-a.git', '--auth', 'gh', '--scopes', 'push-task'], json: true, client },
      cap.io,
    );
    assert.equal(connectCode, 0);
    assert.equal(calls.length, 1);
    const sent = JSON.stringify(calls[0]?.body ?? {});
    assert.ok(!/token|password|apiKey|secret/i.test(sent), sent);

    const settingsCode = await runRemoteCommand(
      { roots: Platform.paths({ home, env: {}, cwd: home }), args: ['settings', '--project', 'proj-a', '--setting', 'ruleset'], json: false, client },
      cap.io,
    );
    assert.equal(settingsCode, 3);
    assert.match(cap.err.join(''), /refused/);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('failures show their detail and open-pr forwards title and body', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-remote-stub-'));
  try {
    const bodies: unknown[] = [];
    const client: RemoteApiClient = {
      async request<T>(_m: string, path: string, body?: unknown): Promise<ClientOutcome<T>> {
        bodies.push(body);
        return { ok: true, value: (path.endsWith('/push') ? { ok: false, kind: 'auth', detail: 'denied', attempts: 1 } : { ok: false, reason: 'gh-failed', detail: 'denied' }) as T };
      },
    };
    const roots = Platform.paths({ home, env: {}, cwd: home });
    for (const args of [['push', '--ref', 'ai/integration'], ['open-pr', '--branch', 'task/a-b', '--title', 'T', '--body', 'B'], ['issues'], ['comment', '--issue', '2', '--body', 'x']]) {
      const cap = fakeIo(home);
      assert.equal(await runRemoteCommand({ roots, args: [...args, '--project', 'p'], json: false, client }, cap.io), 1);
      assert.match(cap.err.join(''), /denied/);
    }
    assert.deepEqual(bodies[0], { ref: 'ai/integration' });
    assert.deepEqual(bodies[1], { op: 'open-pr', branch: 'task/a-b', title: 'T', body: 'B' });
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});
