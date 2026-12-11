import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runCli } from './index.ts';
import type { CliIo } from './index.ts';
import { openStore } from '../store/index.ts';
import { createApiServer, requireBearerToken } from '../api/index.ts';
import type { ApiServer } from '../api/index.ts';
import { loadConfig } from '../config/index.ts';
import { loadReviewedOverlay } from '../models/index.ts';
import { Platform } from '../platform/index.ts';
import type { DataRoots } from '../platform/index.ts';
import { ServeHandler } from './serve.ts';
import { validateRecipe } from '../recipes/index.ts';
import { EXIT_OK, EXIT_UNREACHABLE, EXIT_USAGE } from './client.ts';

// M9-05 (#88, ADR-041 decision 4): `devweft recipe
// list|show|plan|apply|import|export` is a loopback client only.
// Apply plans first and carries the returned planId; overlay entries
// are written only with --confirm-overlay. Export carries no secrets.
// No controller ⇒ exit 4.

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
  handler: ServeHandler;
  server: ApiServer;
}

async function setupLive(): Promise<Fixture> {
  const home = mkdtempSync(join(tmpdir(), 'devweft-recipe-cli-'));
  const roots = Platform.paths({ home, env: {}, cwd: home });
  Platform.ensureRoots(roots);
  writeFileSync(join(roots.config, 'config.json'), '{"$schema":"urn:devweft:schema:config:v1","spendPolicy":"budget"}\n', 'utf8');
  const store = openStore(join(roots.data, 'devweft.db'));
  const config = loadConfig({ userFile: join(roots.config, 'config.json') });
  const handler = new ServeHandler(store, config, 'cli', roots.data, roots.config, {
    now: () => Date.parse('2026-12-11T10:00:00Z'),
  });
  const tokenFile = join(roots.config, 'api-token');
  requireBearerToken(tokenFile);
  const server = createApiServer({
    store,
    tokenFile,
    handlers: handler,
    roles: handler.rolesSeam(),
    recipes: handler.recipesSeam(),
  });
  const { port } = await server.listen();
  writeFileSync(join(roots.data, 'livedata.json'), JSON.stringify({ port, pid: process.pid }) + '\n', { mode: 0o600 });
  return { home, roots, handler, server };
}

async function teardown(f: Fixture): Promise<void> {
  await f.server.close();
  rmSync(f.home, { recursive: true, force: true });
}

async function run(home: string, args: string[]): Promise<{ code: number; out: string; err: string }> {
  const cap = fakeIo(home);
  const { code } = await runCli(args, cap.io);
  return { code, out: cap.out.join(''), err: cap.err.join('') };
}

test('recipe list and show render the bundled recipes', async () => {
  const f = await setupLive();
  try {
    const list = await run(f.home, ['recipe', 'list']);
    assert.equal(list.code, EXIT_OK, list.err);
    for (const id of ['free-student', 'offline-private', 'omniroute-gateway', 'magpie-gateway', 'subscription-power-user']) {
      assert.match(list.out, new RegExp(id));
    }
    const show = await run(f.home, ['recipe', 'show', 'omniroute-gateway']);
    assert.equal(show.code, EXIT_OK, show.err);
    assert.match(show.out, /omniroute-gateway/);
    assert.match(show.out, /coding-free-fallback/);

    const missing = await run(f.home, ['recipe', 'show', 'nope']);
    // Server 404 maps to the standard failure exit (1) through the client.
    assert.equal(missing.code, 1);
  } finally {
    await teardown(f);
  }
});

test('recipe plan prints changes and missing items without writing', async () => {
  const f = await setupLive();
  try {
    const configPath = join(f.roots.config, 'config.json');
    const before = readFileSync(configPath, 'utf8');
    const plan = await run(f.home, ['recipe', 'plan', 'offline-private']);
    assert.equal(plan.code, EXIT_OK, plan.err);
    assert.match(plan.out, /spendPolicy/);
    assert.equal(readFileSync(configPath, 'utf8'), before);
    assert.equal(existsSync(join(f.roots.config, 'reviewed-overlay.json')), false);
  } finally {
    await teardown(f);
  }
});

test('recipe apply plans then applies; overlay written only with --confirm-overlay', async () => {
  const f = await setupLive();
  try {
    const plain = await run(f.home, ['recipe', 'apply', 'offline-private']);
    assert.equal(plain.code, EXIT_OK, plain.err);
    const config = JSON.parse(readFileSync(join(f.roots.config, 'config.json'), 'utf8')) as Record<string, unknown>;
    assert.equal(config.spendPolicy, 'free-only');
    assert.equal(existsSync(join(f.roots.config, 'reviewed-overlay.json')), false, 'no overlay without the flag');

    const confirmed = await run(f.home, ['recipe', 'apply', 'offline-private', '--confirm-overlay']);
    assert.equal(confirmed.code, EXIT_OK, confirmed.err);
    const loaded = loadReviewedOverlay(join(f.roots.config, 'reviewed-overlay.json'));
    assert.equal(loaded.refused, undefined);
    assert.deepEqual(loaded.entries.map((e) => `${e.provider}/${e.model}`).sort(), ['lmstudio/local-model', 'ollama/llama3.1']);
  } finally {
    await teardown(f);
  }
});

test('recipe import loads a file and export writes a secret-free recipe', async () => {
  const f = await setupLive();
  try {
    const src = JSON.parse(readFileSync(join(import.meta.dirname, '..', '..', 'recipes', 'magpie-gateway.json'), 'utf8')) as Record<string, unknown>;
    // The bundled copy is importable as-is; rename to avoid clobbering.
    const copy = { ...(src as object), id: 'magpie-copy' } as Record<string, unknown>;
    const importPath = join(f.home, 'import.json');
    writeFileSync(importPath, JSON.stringify(copy, null, 2) + '\n', 'utf8');
    const imported = await run(f.home, ['recipe', 'import', importPath]);
    assert.equal(imported.code, EXIT_OK, imported.err);
    assert.match(imported.out, /magpie-copy/);

    const outPath = join(f.home, 'export.json');
    const exported = await run(f.home, ['recipe', 'export', '--out', outPath]);
    assert.equal(exported.code, EXIT_OK, exported.err);
    const text = readFileSync(outPath, 'utf8');
    const recipe = JSON.parse(text) as Record<string, unknown>;
    assert.deepEqual(validateRecipe(recipe), []);
    assert.doesNotMatch(text, /"[^"]*(token|password|credential|api[-_]?key)[^"]*"\s*:/i);
  } finally {
    await teardown(f);
  }
});

test('recipe import refuses an invalid file', async () => {
  const f = await setupLive();
  try {
    const badPath = join(f.home, 'bad.json');
    writeFileSync(badPath, JSON.stringify({ id: 'bad', bogus: 1 }) + '\n', 'utf8');
    const res = await run(f.home, ['recipe', 'import', badPath]);
    assert.equal(res.code, 1);
    assert.match(res.err, /invalid recipe/);
  } finally {
    await teardown(f);
  }
});

test('recipe commands with no controller are unreachable (exit 4)', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-recipe-dead-'));
  try {
    const roots = Platform.paths({ home, env: {}, cwd: home });
    Platform.ensureRoots(roots);
    const cap = fakeIo(home);
    const { code } = await runCli(['recipe', 'list'], cap.io);
    assert.equal(code, EXIT_UNREACHABLE);
    assert.equal(roots.config !== '', true);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('recipe usage errors exit 2 before any dial', async () => {
  const f = await setupLive();
  try {
    const noSub = await run(f.home, ['recipe']);
    assert.equal(noSub.code, EXIT_USAGE);
    const noId = await run(f.home, ['recipe', 'show']);
    assert.equal(noId.code, EXIT_USAGE);
    const badSub = await run(f.home, ['recipe', 'explode', 'x']);
    assert.equal(badSub.code, EXIT_USAGE);
  } finally {
    await teardown(f);
  }
});
