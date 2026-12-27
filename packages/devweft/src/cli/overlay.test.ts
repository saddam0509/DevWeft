import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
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
import { runOverlayCommand } from './overlay.ts';
import { EXIT_OK, EXIT_UNREACHABLE, EXIT_USAGE } from './client.ts';

// M9-05 (#88, ADR-041 decision 3): `devweft overlay add` is a loopback
// client only. Without `--yes` it asks `I reviewed this evidence
// (y/N)` and refuses unless the answer starts with y; the prompt
// happens before any dial. With `--yes` (or an affirmative answer) it
// POSTs the entry with acknowledged:true. No controller ⇒ exit 4.

interface Captured {
  out: string[];
  err: string[];
  io: CliIo;
  answers: string[];
}

function fakeIo(home: string, answers: string[] = []): Captured {
  const out: string[] = [];
  const err: string[] = [];
  const questions: string[] = [];
  const queue = [...answers];
  const io: CliIo = {
    stdout: (text: string) => { out.push(text); },
    stderr: (text: string) => { err.push(text); },
    cwd: home,
    env: { ...process.env, DEVWEFT_HOME: home },
    prompt: async (question: string) => {
      questions.push(question);
      return queue.shift() ?? '';
    },
  };
  return { out, err, io, answers: questions };
}

interface Fixture {
  home: string;
  roots: DataRoots;
  handler: ServeHandler;
  server: ApiServer;
  store: ReturnType<typeof openStore>;
}

async function setupLive(): Promise<Fixture> {
  const home = mkdtempSync(join(tmpdir(), 'devweft-overlay-cli-'));
  const roots = Platform.paths({ home, env: {}, cwd: home });
  Platform.ensureRoots(roots);
  writeFileSync(join(roots.config, 'config.json'), '{"$schema":"urn:devweft:schema:config:v1"}\n', 'utf8');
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
  return { home, roots, handler, server, store };
}

async function teardown(f: Fixture): Promise<void> {
  await f.server.close();
  // Windows keeps open SQLite files locked, so close before removing.
  f.handler.closeKnowledgeIndex();
  f.store.close();
  rmSync(f.home, { recursive: true, force: true, maxRetries: 40, retryDelay: 100 });
}

const ADD_ARGS = [
  'add', 'acme/coder-x',
  '--access', 'local',
  '--cost-input', '0', '--cost-output', '0',
  '--context', '128000',
  '--tools',
  '--evidence', 'checked the local docs',
];

test('overlay add without --yes asks and refuses when declined (exit 2, no dial)', async () => {
  const f = await setupLive();
  try {
    const cap = fakeIo(f.home, ['n']);
    const { code } = await runCli(['overlay', ...ADD_ARGS], cap.io);
    assert.equal(code, EXIT_USAGE);
    assert.match(cap.answers[0] ?? '', /I reviewed this evidence \(y\/N\)/);
    assert.equal(existsSync(join(f.roots.config, 'reviewed-overlay.json')), false);
  } finally {
    await teardown(f);
  }
});

test('overlay add with an affirmative answer writes the entry owner-only', async () => {
  const f = await setupLive();
  try {
    const cap = fakeIo(f.home, ['y']);
    const { code } = await runCli(['overlay', ...ADD_ARGS], cap.io);
    assert.equal(code, EXIT_OK, cap.err.join(''));
    const path = join(f.roots.config, 'reviewed-overlay.json');
    assert.equal((statSync(path).mode & 0o777).toString(8), '600');
    const loaded = loadReviewedOverlay(path);
    assert.equal(loaded.refused, undefined);
    assert.equal(loaded.entries.length, 1);
    assert.equal(loaded.entries[0]?.provider, 'acme');
    assert.equal(loaded.entries[0]?.reviewedAt, '2026-12-11T10:00:00.000Z');
    assert.deepEqual(f.handler.reviewOverlayKeys(), ['acme/coder-x']);
  } finally {
    await teardown(f);
  }
});

test('overlay add --yes skips the prompt and writes', async () => {
  const f = await setupLive();
  try {
    const cap = fakeIo(f.home, []);
    const { code } = await runCli(['overlay', ...ADD_ARGS, '--yes'], cap.io);
    assert.equal(code, EXIT_OK, cap.err.join(''));
    assert.equal(cap.answers.length, 0, 'no prompt with --yes');
    assert.equal(loadReviewedOverlay(join(f.roots.config, 'reviewed-overlay.json')).entries.length, 1);
  } finally {
    await teardown(f);
  }
});

test('overlay add validates arguments before any prompt or dial', async () => {
  const f = await setupLive();
  try {
    const cap = fakeIo(f.home, ['y']);
    const { code } = await runCli(['overlay', 'add', 'no-slash', '--access', 'local', '--evidence', 'x'], cap.io);
    assert.equal(code, EXIT_USAGE);
    assert.equal(cap.answers.length, 0);
    assert.equal(existsSync(join(f.roots.config, 'reviewed-overlay.json')), false);
  } finally {
    await teardown(f);
  }
});

test('overlay add with no controller is unreachable (exit 4) but still asks first', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-overlay-dead-'));
  try {
    const roots = Platform.paths({ home, env: {}, cwd: home });
    Platform.ensureRoots(roots);
    const cap = fakeIo(home, ['y']);
    const code = await runOverlayCommand(
      { roots, args: ADD_ARGS, json: false },
      cap.io,
    );
    assert.equal(code, EXIT_UNREACHABLE);
    assert.match(cap.answers[0] ?? '', /I reviewed this evidence/);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('overlay add --trains-on-prompts no writes trainsOnPrompts:false into the reviewed entry (F2)', async () => {
  const f = await setupLive();
  try {
    const cap = fakeIo(f.home, []);
    const { code } = await runCli(['overlay', ...ADD_ARGS, '--trains-on-prompts', 'no', '--yes'], cap.io);
    assert.equal(code, EXIT_OK, cap.err.join(''));
    const loaded = loadReviewedOverlay(join(f.roots.config, 'reviewed-overlay.json'));
    assert.equal(loaded.refused, undefined);
    assert.equal(loaded.entries[0]?.trainsOnPrompts, false);
  } finally {
    await teardown(f);
  }
});

test('overlay add --trains-on-prompts yes writes trainsOnPrompts:true; unknown leaves it absent (F2)', async () => {
  const f = await setupLive();
  try {
    const capYes = fakeIo(f.home, []);
    const yes = await runCli(['overlay', ...ADD_ARGS, '--trains-on-prompts', 'yes', '--yes'], capYes.io);
    assert.equal(yes.code, EXIT_OK, capYes.err.join(''));
    let loaded = loadReviewedOverlay(join(f.roots.config, 'reviewed-overlay.json'));
    assert.equal(loaded.entries[0]?.trainsOnPrompts, true);
    const capUnknown = fakeIo(f.home, []);
    const unknown = await runCli(['overlay', ...ADD_ARGS, '--trains-on-prompts', 'unknown', '--yes'], capUnknown.io);
    assert.equal(unknown.code, EXIT_OK, capUnknown.err.join(''));
    loaded = loadReviewedOverlay(join(f.roots.config, 'reviewed-overlay.json'));
    assert.equal(loaded.entries[0]?.trainsOnPrompts, undefined, 'unknown keeps the field absent (training-consent-missing retained)');
  } finally {
    await teardown(f);
  }
});

test('overlay add --trains-on-prompts with a bad value is a usage error before any dial (F2)', async () => {
  const f = await setupLive();
  try {
    const cap = fakeIo(f.home, ['y']);
    const { code } = await runCli(['overlay', ...ADD_ARGS, '--trains-on-prompts', 'maybe'], cap.io);
    assert.equal(code, EXIT_USAGE);
    assert.equal(cap.answers.length, 0);
    assert.equal(existsSync(join(f.roots.config, 'reviewed-overlay.json')), false);
  } finally {
    await teardown(f);
  }
});

test('overlay add surfaces a server refusal (gateway access class is refused at validation)', async () => {
  const f = await setupLive();
  try {
    const cap = fakeIo(f.home, ['y']);
    const { code } = await runCli([
      'overlay', 'add', 'acme/gw',
      '--access', 'gateway',
      '--cost-input', '0', '--cost-output', '0',
      '--context', '32000',
      '--evidence', 'claimed gateway',
    ], cap.io);
    assert.equal(code, EXIT_USAGE, cap.err.join(''));
    assert.equal(existsSync(join(f.roots.config, 'reviewed-overlay.json')), false);
  } finally {
    await teardown(f);
  }
});
