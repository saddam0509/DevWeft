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
import { runRolesCommand } from './roles.ts';
import type { RolesApiClient } from './roles.ts';
import type { ClientOutcome } from './client.ts';
import { EXIT_OK, EXIT_UNREACHABLE, EXIT_USAGE } from './client.ts';
import { defaultRolesConfig } from '../roles/index.ts';
import type { RolesConfig } from '../roles/index.ts';

// M9-04 (ADR-041 decision 6, DW-011): `devweft roles show|set|enable|
// disable|preview` is a loopback client only — never `openStore`. These
// tests run a real in-process controller (store + ServeHandler + API
// server on an ephemeral loopback port) and drive the CLI against it
// through livedata.json discovery; the injected-client tests pin the
// unreachable ⇒ exit 4 behaviour with no controller at all.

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
  handler: ServeHandler;
  server: ApiServer;
}

async function setupLive(): Promise<Fixture> {
  const home = mkdtempSync(join(tmpdir(), 'devweft-roles-cli-'));
  const roots = Platform.paths({ home, env: {}, cwd: home });
  Platform.ensureRoots(roots);
  writeFileSync(join(roots.config, 'config.json'), '{"$schema":"urn:devweft:schema:config:v1"}\n', 'utf8');
  const store = openStore(join(roots.data, 'devweft.db'));
  const config = loadConfig({ userFile: join(roots.config, 'config.json') });
  const handler = new ServeHandler(store, config, 'cli', roots.data, roots.config);
  const tokenFile = join(roots.config, 'api-token');
  requireBearerToken(tokenFile);
  const server = createApiServer({ store, tokenFile, handlers: handler, roles: handler.rolesSeam() });
  const { port } = await server.listen();
  writeFileSync(join(roots.data, 'livedata.json'), JSON.stringify({ port, pid: process.pid }) + '\n', { mode: 0o600 });
  return { home, roots, store, handler, server };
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

function coderAssignment(config: RolesConfig) {
  return config.assignments.find((a) => a.role === 'coder');
}

test('roles show renders the configuration; roles set writes a chain through the API', async () => {
  const f = await setupLive();
  try {
    const before = await run(f.home, ['roles', 'show']);
    assert.equal(before.code, 0, before.err);
    assert.match(before.out, /coder \[enabled\] \(ranked default\)/);

    const set = await run(f.home, ['roles', 'set', 'coder', 'acme/free-a', 'acme/paid-b', '--free-only']);
    assert.equal(set.code, 0, set.err);
    assert.match(set.out, /acme\/free-a, acme\/paid-b/);
    assert.match(set.out, /free-only/);

    const stored = f.handler.currentRoles();
    const coder = coderAssignment(stored);
    assert.deepEqual(coder?.chain, ['acme/free-a', 'acme/paid-b']);
    assert.equal(coder?.rules.freeOnly, true);
    assert.equal(coder?.enabled, true);

    const show = await run(f.home, ['roles', 'show']);
    assert.equal(show.code, 0, show.err);
    assert.match(show.out, /acme\/free-a/);
  } finally {
    await teardown(f);
  }
});

test('roles set applies --budget and --tools; roles enable/disable flip state', async () => {
  const f = await setupLive();
  try {
    const set = await run(f.home, ['roles', 'set', 'reviewer', 'acme/free-a', '--budget', '10', '--tools']);
    assert.equal(set.code, 0, set.err);
    let reviewer = f.handler.currentRoles().assignments.find((a) => a.role === 'reviewer');
    assert.equal(reviewer?.rules.budgetCeiling, 10);
    assert.equal(reviewer?.rules.requireToolCalls, true);

    const disable = await run(f.home, ['roles', 'disable', 'reviewer']);
    assert.equal(disable.code, 0, disable.err);
    reviewer = f.handler.currentRoles().assignments.find((a) => a.role === 'reviewer');
    assert.equal(reviewer?.enabled, false);

    const enable = await run(f.home, ['roles', 'enable', 'reviewer']);
    assert.equal(enable.code, 0, enable.err);
    reviewer = f.handler.currentRoles().assignments.find((a) => a.role === 'reviewer');
    assert.equal(reviewer?.enabled, true);
    // Chain preserved across enable/disable.
    assert.deepEqual(reviewer?.chain, ['acme/free-a']);
  } finally {
    await teardown(f);
  }
});

test('roles preview prints who would run now', async () => {
  const f = await setupLive();
  try {
    const preview = await run(f.home, ['roles', 'preview']);
    assert.equal(preview.code, 0, preview.err);
    assert.match(preview.out, /coder:/);
    assert.match(preview.out, /architect:/);
  } finally {
    await teardown(f);
  }
});

test('roles show --json emits one JSON object', async () => {
  const f = await setupLive();
  try {
    const show = await run(f.home, ['roles', 'show', '--json']);
    assert.equal(show.code, 0, show.err);
    const parsed = JSON.parse(show.out.trim()) as RolesConfig;
    assert.equal(parsed.version, 1);
    assert.equal(parsed.assignments.length, 6);
  } finally {
    await teardown(f);
  }
});

test('usage errors are exit 2 before any dial', async () => {
  const f = await setupLive();
  try {
    assert.equal((await run(f.home, ['roles'])).code, EXIT_USAGE);
    assert.equal((await run(f.home, ['roles', 'bogus'])).code, EXIT_USAGE);
    assert.equal((await run(f.home, ['roles', 'set', 'chief', 'acme/x'])).code, EXIT_USAGE);
    assert.equal((await run(f.home, ['roles', 'set', 'coder'])).code, EXIT_USAGE);
    assert.equal((await run(f.home, ['roles', 'set', 'coder', 'noslash'])).code, EXIT_USAGE);
    assert.equal((await run(f.home, ['roles', 'set', 'coder', 'acme/x', '--budget', '-1'])).code, EXIT_USAGE);
    assert.equal((await run(f.home, ['roles', 'disable'])).code, EXIT_USAGE);
    assert.equal((await run(f.home, ['roles', 'show', 'extra'])).code, EXIT_USAGE);
    // Nothing was written by any of the refused invocations.
    assert.deepEqual(f.handler.currentRoles(), defaultRolesConfig());
  } finally {
    await teardown(f);
  }
});

test('roles with no controller is unreachable (exit 4), never a store fallback', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-roles-dead-'));
  const roots = Platform.paths({ home, env: {}, cwd: home });
  try {
    const cap = fakeIo(home);
    const code = await runRolesCommand({ roots, args: ['show'], json: false }, cap.io);
    assert.equal(code, EXIT_UNREACHABLE);
    assert.match(cap.err.join(''), /controller unreachable/);
    // No store was opened: no database file appears under the data root.
    assert.equal(existsSync(join(roots.data, 'devweft.db')), false);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('injected unreachable client yields exit 4 for writes too', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-roles-inj-'));
  const roots = Platform.paths({ home, env: {}, cwd: home });
  try {
    const dead: RolesApiClient = {
      async request<T>(): Promise<ClientOutcome<T>> {
        return { ok: false, exitCode: EXIT_UNREACHABLE, message: 'controller unreachable: test double' } as ClientOutcome<T>;
      },
    };
    const cap = fakeIo(home);
    const code = await runRolesCommand({ roots, args: ['set', 'coder', 'acme/free-a'], json: false, client: dead }, cap.io);
    assert.equal(code, EXIT_UNREACHABLE);
    assert.equal(code, 4);
    assert.equal(EXIT_OK, 0);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});
