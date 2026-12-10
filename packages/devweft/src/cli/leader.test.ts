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
import { runLeaderCommand } from './leader.ts';
import type { LeaderApiClient, LeadershipView } from './leader.ts';
import type { ClientOutcome } from './client.ts';
import { EXIT_UNREACHABLE } from './client.ts';

// M2-08b (task 2.3, DW-007): `devweft leader show|set|auto` is a loopback
// client only. These tests run a real in-process controller (store +
// ServeHandler + API server on an ephemeral loopback port) and drive the
// CLI against it through livedata.json discovery — never opening the store
// from the CLI side.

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
  const home = mkdtempSync(join(tmpdir(), 'devweft-leader-cli-'));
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

test('leader set stores named candidates and show reads them back (scenario: Human sets named candidates)', async () => {
  const f = await setupLive();
  try {
    const set = await run(f.home, ['leader', 'set', '--project', 'p1', 'acme/arch-a/acct-1', 'acme/arch-b/acct-1']);
    assert.equal(set.code, 0, set.err);
    assert.match(set.out, /acme\/arch-a\/acct-1/);
    assert.match(set.out, /acme\/arch-b\/acct-1/);
    assert.deepEqual(f.store.getLeadershipConfig('p1')?.candidateIds, ['acme/arch-a/acct-1', 'acme/arch-b/acct-1']);
    const events = f.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'leadership.configured');
    assert.equal(events.length, 1);

    const show = await run(f.home, ['leader', 'show', '--project', 'p1']);
    assert.equal(show.code, 0, show.err);
    assert.match(show.out, /p1/);
    assert.match(show.out, /acme\/arch-a\/acct-1/);
    assert.match(show.out, /acme\/arch-b\/acct-1/);

    const showJson = await run(f.home, ['leader', 'show', '--project', 'p1', '--json']);
    assert.equal(showJson.code, 0, showJson.err);
    const lines = showJson.out.trim().split('\n').filter(Boolean);
    assert.equal(lines.length, 1);
    const parsed = JSON.parse(lines[0] as string) as LeadershipView;
    assert.equal(parsed.projectId, 'p1');
    assert.deepEqual(parsed.candidateIds, ['acme/arch-a/acct-1', 'acme/arch-b/acct-1']);
  } finally {
    await teardown(f);
  }
});

test('leader auto switches a project back to automatic selection', async () => {
  const f = await setupLive();
  try {
    await run(f.home, ['leader', 'set', '--project', 'p1', 'acme/arch-a/acct-1']);
    const auto = await run(f.home, ['leader', 'auto', '--project', 'p1']);
    assert.equal(auto.code, 0, auto.err);
    assert.match(auto.out, /automatic/i);
    assert.equal(f.store.getLeadershipConfig('p1')?.candidateIds, null);

    const show = await run(f.home, ['leader', 'show', '--project', 'p1']);
    assert.equal(show.code, 0, show.err);
    assert.match(show.out, /automatic/i);
  } finally {
    await teardown(f);
  }
});

test('leader show reports the current holder and vacancy', async () => {
  const f = await setupLive();
  try {
    // No config and no candidates: automatic mode, vacant.
    const vacant = await run(f.home, ['leader', 'show', '--project', 'p1', '--json']);
    assert.equal(vacant.code, 0, vacant.err);
    const parsed = JSON.parse(vacant.out.trim()) as LeadershipView;
    assert.equal(parsed.candidateIds, null);
    assert.equal(parsed.holder, null);

    // A stored lease shows through the same route.
    f.store.setLeadershipConfig({ projectId: 'p1', candidateIds: ['acme/arch-a/acct-1'], leaseTtlMs: 600_000 });
    f.store.acquireLeadershipLease({ projectId: 'p1', holder: 'acme/arch-a/acct-1', ttlMs: 600_000 });
    const held = await run(f.home, ['leader', 'show', '--project', 'p1', '--json']);
    assert.equal(held.code, 0, held.err);
    const heldParsed = JSON.parse(held.out.trim()) as LeadershipView;
    assert.equal(heldParsed.holder, 'acme/arch-a/acct-1');
    assert.equal(typeof heldParsed.token, 'number');

    const human = await run(f.home, ['leader', 'show', '--project', 'p1']);
    assert.equal(human.code, 0, human.err);
    assert.match(human.out, /acme\/arch-a\/acct-1/);
  } finally {
    await teardown(f);
  }
});

test('leader without a controller reports unreachable and opens no store (scenario: Leader CLI without a controller)', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-leader-offline-'));
  try {
    const res = await run(home, ['leader', 'show', '--project', 'p1']);
    assert.equal(res.code, EXIT_UNREACHABLE, res.err);
    assert.match(res.err, /controller unreachable/);
    assert.match(res.err, /devweft serve/);
    assert.equal(existsSync(join(home, 'data', 'devweft.db')), false);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('leader usage errors exit 2 without contacting a controller', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-leader-usage-'));
  try {
    const noSub = await run(home, ['leader']);
    assert.equal(noSub.code, 2);
    const bogus = await run(home, ['leader', 'frobnicate', '--project', 'p1']);
    assert.equal(bogus.code, 2);
    const noProject = await run(home, ['leader', 'show']);
    assert.equal(noProject.code, 2);
    const noCandidates = await run(home, ['leader', 'set', '--project', 'p1']);
    assert.equal(noCandidates.code, 2);
    const dup = await run(home, ['leader', 'set', '--project', 'p1', 'acme/a/acct-1', 'acme/a/acct-1']);
    assert.equal(dup.code, 2);
    const credFlag = await run(home, ['leader', 'set', '--project', 'p1', '--token', 'hunter2']);
    assert.equal(credFlag.code, 2);
    assert.equal(existsSync(join(home, 'data', 'devweft.db')), false);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('CLI maps a stub not-admitted outcome to exit 3 without rendering (stub client seam)', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-leader-stub-'));
  try {
    const seen: Array<{ method: string; path: string; body?: unknown }> = [];
    const stub: LeaderApiClient = {
      async request<T>(method: string, path: string, body?: unknown): Promise<ClientOutcome<T>> {
        seen.push({ method, path, body });
        return { ok: false, exitCode: 3, message: 'principal lacks the required scope' } as ClientOutcome<T>;
      },
    };
    const cap = fakeIo(home);
    const code = await runLeaderCommand(
      { roots: { config: home, data: home, logs: home, cache: home }, args: ['set', '--project', 'p1', 'acme/a/acct-1'], json: false, client: stub },
      cap.io,
    );
    assert.equal(code, 3);
    assert.match(cap.err.join(''), /lacks the required scope/);
    assert.equal(cap.out.join(''), '');
    assert.deepEqual(seen, [{
      method: 'POST',
      path: '/v1/projects/p1/leadership',
      body: { candidateIds: ['acme/a/acct-1'] },
    }]);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('CLI renders a stub leadership view as data (stub client seam)', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-leader-stub2-'));
  try {
    const view: LeadershipView = {
      projectId: 'p1',
      candidateIds: ['acme/a/acct-1', 'acme/b/acct-2'],
      minHoldMs: 300_000,
      leaseTtlMs: 60_000,
      holder: 'acme/a/acct-1',
      token: 7,
      expiry: 1_700_000_300_000,
    };
    const stub: LeaderApiClient = {
      async request<T>(): Promise<ClientOutcome<T>> {
        // GET returns the view flat (unlike the wrapped POST response).
        return { ok: true, value: view as T };
      },
    };
    const cap = fakeIo(home);
    const code = await runLeaderCommand(
      { roots: { config: home, data: home, logs: home, cache: home }, args: ['show', '--project', 'p1'], json: false, client: stub },
      cap.io,
    );
    assert.equal(code, 0);
    assert.match(cap.out.join(''), /acme\/a\/acct-1/);
    assert.match(cap.out.join(''), /acme\/b\/acct-2/);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});
