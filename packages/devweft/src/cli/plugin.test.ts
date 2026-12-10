import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { createApiServer, requireBearerToken } from '../api/index.ts';
import type { ApiServer } from '../api/index.ts';
import { loadConfig } from '../config/index.ts';
import { Platform } from '../platform/index.ts';
import type { DataRoots } from '../platform/index.ts';
import { landPlugin } from '../plugins/index.ts';
import type { PluginHost } from '../plugins/index.ts';
import { ServeHandler } from './serve.ts';
import { runPluginCommand } from './plugin.ts';
import type { PluginApiClient } from './plugin.ts';
import type { ClientOutcome } from './client.ts';
import { EXIT_UNREACHABLE } from './client.ts';
import type { CliIo } from './index.ts';

// M7-02b (ADR-017 single writer, ADR-018/034): `devweft plugin` is a
// loopback client. These tests run a real in-process controller (store +
// ServeHandler + loopback API) and drive the CLI through LoopbackClient
// discovery — the CLI never opens the store. `show` and `approve` print the
// approval description verbatim; approving a plugin that declares origins
// requires --acknowledge-full-network.

interface Capture {
  out: string[];
  err: string[];
  io: CliIo;
}

function captureIo(): Capture {
  const out: string[] = [];
  const err: string[] = [];
  const io: CliIo = {
    stdout: (s: string) => { out.push(s); },
    stderr: (s: string) => { err.push(s); },
    cwd: process.cwd(),
    env: {},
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
  stoppedNames: string[];
}

/** Recording stub PluginHost for the revocation stop path. */
function stubHost(stoppedNames: string[]): PluginHost {
  return {
    registerManifest(manifestInput: unknown): never {
      void manifestInput;
      throw new Error('stub host does not register manifests');
    },
    async start(manifestInput: unknown): Promise<never> {
      void manifestInput;
      throw new Error('stub host does not start plugins');
    },
    portStatus(port) {
      return { port, available: false, state: 'never-started' as const };
    },
    async stopPlugin(name: string): Promise<boolean> {
      stoppedNames.push(name);
      return true;
    },
  };
}

async function setup(): Promise<Fixture> {
  const home = mkdtempSync(join(tmpdir(), 'devweft-plugin-cli-'));
  const roots = Platform.paths({ home, env: {}, cwd: home });
  Platform.ensureRoots(roots);
  writeFileSync(join(roots.config, 'config.json'), '{"$schema":"urn:devweft:schema:config:v1"}\n', 'utf8');
  const store = openStore(join(roots.data, 'devweft.db'));
  const config = loadConfig({ userFile: join(roots.config, 'config.json') });
  const stoppedNames: string[] = [];
  const handler = new ServeHandler(store, config, 'cli', roots.data, undefined, {
    pluginHost: stubHost(stoppedNames),
  });
  const tokenFile = join(roots.config, 'api-token');
  const server = createApiServer({ store, tokenFile, handlers: handler });
  const { port } = await server.listen();
  requireBearerToken(tokenFile);
  // livedata.json discovery is what LoopbackClient.connect reads.
  writeFileSync(join(roots.data, 'livedata.json'), JSON.stringify({ port, pid: process.pid }), 'utf8');
  return { home, roots, store, server, port, stoppedNames };
}

async function teardown(f: Fixture): Promise<void> {
  await f.server.close();
  f.store.close();
  rmSync(f.home, { recursive: true, force: true });
}

interface PluginFixtureOpts {
  origins?: string[];
  name?: string;
  port?: string;
}

/** Write a plugin source folder; returns its path. */
function makePluginFolder(f: Fixture, opts: PluginFixtureOpts = {}): string {
  const counter = `${opts.name ?? 'demo-plugin'}-${Math.floor(Math.random() * 1e9)}`;
  const src = join(f.home, counter);
  mkdirSync(src, { recursive: true });
  const manifest = {
    name: opts.name ?? 'demo-plugin',
    version: '1.0.0',
    licence: 'Apache-2.0',
    port: opts.port ?? 'SkillScanner',
    protocol: '1.x',
    entry: [process.execPath, join(f.home, 'entry.mjs'), 'echo'],
    capabilities: {
      paths: { read: [f.home], write: [] },
      origins: opts.origins ?? [],
      maxMemoryMb: 256,
      maxTimeMs: 2000,
    },
  };
  writeFileSync(join(src, 'devweft-plugin.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  writeFileSync(join(src, 'LICENSE'), 'MIT License\n');
  return src;
}

/** Land an inspected plugin intake directly in the controller store. */
function landInspected(f: Fixture, intakeId: string, opts: PluginFixtureOpts = {}): void {
  const src = makePluginFolder(f, opts);
  landPlugin(f.store, { dataRoot: f.roots.data, sourceDir: src, intakeId, actor: 'test' });
}

test('plugin CLI add, list and show through the loopback controller; show prints the approval text verbatim', async () => {
  const f = await setup();
  try {
    const src = makePluginFolder(f, { origins: ['https://example.com'] });
    const addCap = captureIo();
    const addCode = await runPluginCommand({ roots: f.roots, args: ['add', src], json: true }, addCap.io);
    assert.equal(addCode, 0, addCap.err.join(''));
    const added = JSON.parse(addCap.out.join('')) as Record<string, unknown>;
    const intakeId = added.intakeId as string;
    assert.equal(typeof intakeId, 'string');
    const row = f.store.getSkillIntake(intakeId);
    assert.equal(row?.kind, 'plugin');
    assert.ok(row?.treeDigest, 'digest pinned by the inspection');
    assert.equal(f.store.listSkillApprovals(intakeId).length, 0, 'nothing approved at landing');

    const listCap = captureIo();
    assert.equal(await runPluginCommand({ roots: f.roots, args: ['list'], json: true }, listCap.io), 0, listCap.err.join(''));
    assert.ok(listCap.out.join('').includes(intakeId), listCap.out.join(''));

    const showCap = captureIo();
    assert.equal(
      await runPluginCommand({ roots: f.roots, args: ['show', '--id', intakeId], json: false }, showCap.io),
      0,
      showCap.err.join(''),
    );
    const shown = showCap.out.join('');
    // The approval description text verbatim, including the full-network disclosure.
    assert.match(shown, /Plugin: demo-plugin 1\.0\.0/);
    assert.match(shown, /Port: SkillScanner/);
    assert.match(shown, /maxMemoryMb=256/);
    assert.match(shown, /WARNING: DevWeft cannot restrict network to the declared origins/);
    assert.match(shown, /full network access/);

    const showJsonCap = captureIo();
    assert.equal(
      await runPluginCommand({ roots: f.roots, args: ['show', '--id', intakeId], json: true }, showJsonCap.io),
      0,
      showJsonCap.err.join(''),
    );
    const shownJson = JSON.parse(showJsonCap.out.join('')) as Record<string, unknown>;
    assert.equal(shownJson.fullNetwork, true);
    assert.deepEqual(shownJson.origins, ['https://example.com']);
  } finally {
    await teardown(f);
  }
});

test('plugin CLI approve prints the description first; origins need --acknowledge-full-network (non-zero, no state change without it)', async () => {
  const f = await setup();
  try {
    landInspected(f, 'cli-origins', { origins: ['https://example.com'] });

    const refusedCap = captureIo();
    const refusedCode = await runPluginCommand(
      { roots: f.roots, args: ['approve', '--id', 'cli-origins'], json: false },
      refusedCap.io,
    );
    assert.notEqual(refusedCode, 0, 'approving an origins plugin without the flag exits non-zero');
    const refusedText = `${refusedCap.out.join('')}\n${refusedCap.err.join('')}`;
    assert.match(refusedText, /WARNING: DevWeft cannot restrict network to the declared origins/);
    assert.match(refusedText, /full network access/);
    assert.equal(f.store.listSkillApprovals('cli-origins').length, 0, 'no approval recorded');
    assert.notEqual(f.store.getSkillIntake('cli-origins')?.status, 'approved');

    const okCap = captureIo();
    const okCode = await runPluginCommand(
      { roots: f.roots, args: ['approve', '--id', 'cli-origins', '--acknowledge-full-network'], json: false },
      okCap.io,
    );
    assert.equal(okCode, 0, okCap.err.join(''));
    // The description was shown before the approval POST.
    assert.match(okCap.out.join(''), /WARNING: DevWeft cannot restrict network to the declared origins/);
    assert.equal(f.store.getSkillIntake('cli-origins')?.status, 'approved');
    assert.equal(f.store.listSkillApprovals('cli-origins').length, 1);

    // A no-origins plugin approves without the flag.
    landInspected(f, 'cli-clean', { name: 'clean-plugin', port: 'KnowledgeIndex' });
    const cleanCap = captureIo();
    const cleanCode = await runPluginCommand(
      { roots: f.roots, args: ['approve', '--id', 'cli-clean'], json: true },
      cleanCap.io,
    );
    assert.equal(cleanCode, 0, cleanCap.err.join(''));
    assert.equal(f.store.getSkillIntake('cli-clean')?.status, 'approved');
  } finally {
    await teardown(f);
  }
});

test('plugin CLI reject and revoke through the loopback controller', async () => {
  const f = await setup();
  try {
    landInspected(f, 'cli-reject');
    const rejectCap = captureIo();
    assert.equal(
      await runPluginCommand({ roots: f.roots, args: ['reject', '--id', 'cli-reject'], json: true }, rejectCap.io),
      0,
      rejectCap.err.join(''),
    );
    assert.equal(f.store.listSkillApprovals('cli-reject').length, 0, 'reject writes no approval row');

    landInspected(f, 'cli-revoke', { name: 'revoke-me', port: 'BrowserEngine' });
    const approveCap = captureIo();
    assert.equal(
      await runPluginCommand({ roots: f.roots, args: ['approve', '--id', 'cli-revoke'], json: true }, approveCap.io),
      0,
      approveCap.err.join(''),
    );
    assert.equal(f.store.getSkillIntake('cli-revoke')?.status, 'approved');

    const revokeCap = captureIo();
    assert.equal(
      await runPluginCommand({ roots: f.roots, args: ['revoke', '--id', 'cli-revoke'], json: true }, revokeCap.io),
      0,
      revokeCap.err.join(''),
    );
    assert.equal(f.store.getSkillIntake('cli-revoke')?.status, 'revoked');
    assert.deepEqual(f.stoppedNames, ['revoke-me'], 'host stop path invoked through the controller');
  } finally {
    await teardown(f);
  }
});

test('plugin CLI without a running controller reports unreachable (exit 4), never a store fallback', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-plugin-cli-down-'));
  const roots = Platform.paths({ home, env: {}, cwd: home });
  Platform.ensureRoots(roots);
  try {
    const cap = captureIo();
    const code = await runPluginCommand({ roots, args: ['list'], json: false }, cap.io);
    assert.equal(code, EXIT_UNREACHABLE);
    assert.match(cap.err.join(''), /unreachable/);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('plugin CLI unknown subcommand and missing --id are usage errors', async () => {
  const client: PluginApiClient = {
    async request<T>(): Promise<ClientOutcome<T>> {
      throw new Error('must not be called');
    },
  };
  const badCap = captureIo();
  const badCode = await runPluginCommand(
    { roots: Platform.paths({ home: '/tmp', env: {}, cwd: '/tmp' }), args: ['frobnicate'], json: false, client },
    badCap.io,
  );
  assert.equal(badCode, 2);
  assert.match(badCap.err.join(''), /Usage: devweft plugin/);

  const missingCap = captureIo();
  const missingCode = await runPluginCommand(
    { roots: Platform.paths({ home: '/tmp', env: {}, cwd: '/tmp' }), args: ['approve'], json: false, client },
    missingCap.io,
  );
  assert.equal(missingCode, 2);
  assert.match(missingCap.err.join(''), /--id <intake-id> is required/);
});
