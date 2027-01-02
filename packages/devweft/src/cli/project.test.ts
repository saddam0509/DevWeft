import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { createApiServer, requireBearerToken } from '../api/index.ts';
import type { ApiServer } from '../api/index.ts';
import { loadConfig } from '../config/index.ts';
import { Platform } from '../platform/index.ts';
import type { DataRoots } from '../platform/index.ts';
import { ServeHandler } from './serve.ts';
import { runProjectCommand } from './project.ts';
import { runCatalogueCommand } from './catalogue.ts';
import { runSkillCommand } from './skill.ts';
import { runPluginCommand } from './plugin.ts';
import type { ClientOutcome } from './client.ts';
import { LoopbackClient } from './client.ts';
import type { CliIo } from './index.ts';

// M8-04 (items 1, 4, 5): project registration CLI + API, catalogue-missing
// guidance, and empty-list markers. The controller half runs in-process
// (store + ServeHandler + loopback API) exactly like skill.test.ts; the
// CLI half drives the real LoopbackClient discovery (livedata.json) or an
// injected stub. No network beyond loopback on ephemeral ports.

const gitMissing = spawnSync('git', ['--version'], { encoding: 'utf8' }).error !== undefined;

interface Capture {
  out: string[];
  err: string[];
  io: CliIo;
}

function captureIo(cwd: string): Capture {
  const out: string[] = [];
  const err: string[] = [];
  const io: CliIo = {
    stdout: (s: string) => { out.push(s); },
    stderr: (s: string) => { err.push(s); },
    cwd,
    env: {},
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
  port: number;
  token: string;
}

async function setup(): Promise<Fixture> {
  const home = mkdtempSync(join(tmpdir(), 'devweft-project-cli-'));
  const roots = Platform.paths({ home, env: {}, cwd: home });
  Platform.ensureRoots(roots);
  writeFileSync(join(roots.config, 'config.json'), '{"$schema":"urn:devweft:schema:config:v1"}\n', 'utf8');
  const store = openStore(join(roots.data, 'devweft.db'));
  const config = loadConfig({ userFile: join(roots.config, 'config.json') });
  const handler = new ServeHandler(store, config, 'cli', roots.data);
  const tokenFile = join(roots.config, 'api-token');
  const server = createApiServer({ store, tokenFile, handlers: handler });
  const { port } = await server.listen();
  const token = requireBearerToken(tokenFile);
  writeFileSync(join(roots.data, 'livedata.json'), JSON.stringify({ port, pid: process.pid }), 'utf8');
  return { home, roots, store, handler, server, port, token };
}

async function teardown(f: Fixture): Promise<void> {
  await f.server.close();
  // Windows keeps open SQLite files locked and cannot remove a directory
  // that a running process uses as its cwd: project registration starts a
  // background graphify build that finishes about 2 s later. Close the
  // index and store, then retry the removal until the build exits.
  f.handler.closeKnowledgeIndex();
  f.store.close();
  for (let attempt = 0; ; attempt++) {
    try {
      rmSync(f.home, { recursive: true, force: true });
      return;
    } catch (err) {
      if (process.platform !== 'win32' || attempt >= 40) throw err;
      await new Promise((r) => setTimeout(r, 250));
    }
  }
}

/** A scratch git work tree (one commit on main), or null when git is missing. */
function makeGitRepo(parent: string): string | null {
  if (gitMissing) return null;
  const repo = join(parent, 'repo');
  mkdirSync(repo, { recursive: true });
  const git = (args: string[]) => {
    const r = spawnSync('git', args, { cwd: repo, encoding: 'utf8' });
    assert.equal(r.status, 0, `git ${args.join(' ')}: ${r.stderr}`);
  };
  git(['init', '-q', '-b', 'main']);
  git(['config', 'user.email', 't@example.invalid']);
  git(['config', 'user.name', 't']);
  writeFileSync(join(repo, 'README.md'), 'hello\n', 'utf8');
  git(['add', 'README.md']);
  git(['commit', '-qm', 'init']);
  return repo;
}

test('project add prints onboarding choices and runs none (scenario: Add prints onboarding choices and runs none)', async () => {
  const f = await setup();
  try {
    const repo = makeGitRepo(f.home);
    if (repo === null) return; // git missing: skip with the probe above
    const cap = captureIo(repo);
    const code = await runProjectCommand({ roots: f.roots, args: ['add', 'alpha', repo], json: false }, cap.io);
    assert.equal(code, 0);
    const out = cap.out.join('');
    assert.match(out, /alpha/, 'project line printed');
    assert.match(out, /skip\|analyse\|import\|manual/, 'the four onboarding choices are offered');
    assert.match(out, /devweft onboard --project alpha/, 'choices name the onboard command');
    // Nothing ran: no tasks were created by the add itself.
    assert.deepEqual(f.store.listTasks('alpha'), [], 'add creates no tasks');
    // M8-04 review prep: the stored path is the canonical realpath (a
    // symlinked alias or ".." segment never reaches the registry).
    assert.equal(f.store.getProject('alpha')?.repositoryPath, realpathSync(repo));
    assert.equal(f.store.getProject('alpha')?.targetBranch, 'main', 'target branch defaults to main');
  } finally {
    await teardown(f);
  }
});

test('project add refuses a non-git path (scenario: Invalid project refused)', async () => {
  const f = await setup();
  try {
    const plain = join(f.home, 'plain');
    mkdirSync(plain, { recursive: true });
    const cap = captureIo(plain);
    const code = await runProjectCommand({ roots: f.roots, args: ['add', 'alpha', plain], json: false }, cap.io);
    assert.equal(code, 1);
    assert.match(cap.err.join(''), /git work tree/i);
    assert.equal(f.store.getProject('alpha'), null, 'nothing registered');
  } finally {
    await teardown(f);
  }
});

test('project add refuses a duplicate id and an invalid slug (scenario: Invalid project refused)', async () => {
  const f = await setup();
  try {
    const repo = makeGitRepo(f.home);
    if (repo === null) return;
    const cap1 = captureIo(repo);
    assert.equal(await runProjectCommand({ roots: f.roots, args: ['add', 'alpha', repo], json: false }, cap1.io), 0);
    const cap2 = captureIo(repo);
    assert.equal(await runProjectCommand({ roots: f.roots, args: ['add', 'alpha', repo], json: false }, cap2.io), 1, 'duplicate refused');
    assert.match(cap2.err.join(''), /already registered/i);
    const cap3 = captureIo(repo);
    assert.equal(await runProjectCommand({ roots: f.roots, args: ['add', '../evil', repo], json: false }, cap3.io), 1, 'invalid slug refused');
    assert.match(cap3.err.join(''), /invalid project id/i);
  } finally {
    await teardown(f);
  }
});

test('project add --create starts a project in a folder that does not exist yet (project-start-from-scratch)', async () => {
  const f = await setup();
  try {
    const fresh = join(f.home, 'brand-new');
    const refused = captureIo(f.home);
    assert.notEqual(await runProjectCommand({ roots: f.roots, args: ['add', 'fresh', fresh], json: false }, refused.io), 0, 'no --create: still refused');
    assert.equal(existsSync(fresh), false);
    const add = captureIo(f.home);
    assert.equal(await runProjectCommand({ roots: f.roots, args: ['add', 'fresh', fresh, '--create'], json: false }, add.io), 0, add.err.join(''));
    assert.equal(f.store.getProject('fresh')?.targetBranch, 'main');
    assert.equal(existsSync(join(fresh, '.git')), true);
  } finally {
    await teardown(f);
  }
});

test('project list shows registered projects (scenario: Registered project is listed)', async () => {
  const f = await setup();
  try {
    const repo = makeGitRepo(f.home);
    if (repo === null) return;
    const add = captureIo(repo);
    assert.equal(await runProjectCommand({ roots: f.roots, args: ['add', 'alpha', repo, '--target-branch', 'develop'], json: false }, add.io), 0);
    const cap = captureIo(repo);
    assert.equal(await runProjectCommand({ roots: f.roots, args: ['list'], json: false }, cap.io), 0);
    const out = cap.out.join('');
    assert.match(out, /alpha/);
    assert.match(out, /develop/, 'target branch shown');
    assert.equal(f.store.getProject('alpha')?.targetBranch, 'develop');
  } finally {
    await teardown(f);
  }
});

test('project remove refuses while a non-terminal task exists (scenario: Remove refuses non-terminal tasks)', async () => {
  const f = await setup();
  try {
    const repo = makeGitRepo(f.home);
    if (repo === null) return;
    const add = captureIo(repo);
    assert.equal(await runProjectCommand({ roots: f.roots, args: ['add', 'alpha', repo], json: false }, add.io), 0);
    f.store.insertTask({ id: 't1', projectId: 'alpha', title: 'T', objective: 'O', acceptanceCriteria: 'A', status: 'ready' });
    const cap = captureIo(repo);
    const code = await runProjectCommand({ roots: f.roots, args: ['remove', 'alpha'], json: false }, cap.io);
    assert.equal(code, 1);
    assert.match(cap.err.join(''), /non-terminal|still has/i);
    assert.ok(f.store.getProject('alpha'), 'project remains registered');
  } finally {
    await teardown(f);
  }
});

test('project remove succeeds with no live tasks and unauthenticated writes are refused', async () => {
  const f = await setup();
  try {
    const repo = makeGitRepo(f.home);
    if (repo === null) return;
    const add = captureIo(repo);
    assert.equal(await runProjectCommand({ roots: f.roots, args: ['add', 'alpha', repo], json: false }, add.io), 0);

    // Unauthenticated registration is refused at the admission gate.
    const noauth = await fetch(`http://127.0.0.1:${f.port}/v1/projects`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', host: `127.0.0.1:${f.port}` },
      body: JSON.stringify({ id: 'beta', repositoryPath: repo }),
    });
    assert.equal(noauth.status, 401);
    assert.equal(f.store.getProject('beta'), null);

    const cap = captureIo(repo);
    assert.equal(await runProjectCommand({ roots: f.roots, args: ['remove', 'alpha'], json: false }, cap.io), 0);
    assert.match(cap.out.join(''), /alpha/);
    assert.equal(f.store.getProject('alpha'), null);
  } finally {
    await teardown(f);
  }
});

test('project subcommand usage errors exit 2', async () => {
  const f = await setup();
  try {
    const cap = captureIo(f.home);
    assert.equal(await runProjectCommand({ roots: f.roots, args: ['bogus'], json: false }, cap.io), 2);
    const cap2 = captureIo(f.home);
    // ORC-22: one positional is now a path (id derived); three are a usage error.
    assert.equal(await runProjectCommand({ roots: f.roots, args: ['add', 'a', 'b', 'c'], json: false }, cap2.io), 2);
    const cap3 = captureIo(f.home);
    assert.equal(await runProjectCommand({ roots: f.roots, args: ['remove'], json: false }, cap3.io), 2);
  } finally {
    await teardown(f);
  }
});

// --- Item 4: catalogue guidance. The stub mirrors catalogue.test.ts. ---

function catalogueMissingClient(): LoopbackClient {
  const client = Object.create(LoopbackClient.prototype) as LoopbackClient;
  const request = async <T>(method: string, path: string): Promise<ClientOutcome<T>> => {
    if (method === 'GET' && path === '/v1/catalogue') {
      return { ok: false, exitCode: 1, message: 'catalogue missing' };
    }
    return { ok: false, exitCode: 1, message: `unexpected ${method} ${path}` };
  };
  (client as unknown as { request: typeof request }).request = request;
  return client;
}

test('provider list on a missing catalogue explains how to obtain one, exit 1 kept (scenario: Missing catalogue CLI failure explains how to obtain one)', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-cat-guide-'));
  const roots = Platform.paths({ home, env: { DEVWEFT_HOME: home }, cwd: home });
  try {
    for (const subject of ['provider', 'model'] as const) {
      const { io, err } = captureIo(home);
      const code = await runCatalogueCommand(
        { roots, json: false, subject, action: 'list', connect: async () => ({ ok: true, value: catalogueMissingClient() }) },
        io,
      );
      assert.equal(code, 1, `${subject} list keeps exit 1`);
      const text = err.join('');
      assert.match(text, /devweft catalogue refresh/, 'names the refresh command');
      assert.match(text, /catalogueRefresh/, 'names the opt-in key');
      assert.match(text, /catalogue-snapshot\.json/, 'names the real snapshot path');
      assert.ok(text.includes(join(roots.config, 'catalogue-snapshot.json')), 'prints the exact loader path');
    }
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

// --- Item 5: empty-list markers (stubbed clients, human output only). ---

function emptyListClient(pathname: string, key: string): { request: <T>(method: string, path: string) => Promise<ClientOutcome<T>> } {
  return {
    request: async <T>(method: string, path: string): Promise<ClientOutcome<T>> => {
      if (method === 'GET' && path.startsWith(pathname)) {
        return { ok: true, value: { rows: [], total: 0, [key]: [] } as unknown as T };
      }
      return { ok: false, exitCode: 1, message: `unexpected ${method} ${path}` };
    },
  };
}

test('skill list prints (no skills) when empty (scenario: Empty skill list prints a marker)', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-skill-empty-'));
  const roots = Platform.paths({ home, env: {}, cwd: home });
  try {
    const cap = captureIo(home);
    const code = await runSkillCommand(
      { roots, args: ['list'], json: false, client: emptyListClient('/v1/skills', 'skills') },
      cap.io,
    );
    assert.equal(code, 0);
    assert.equal(cap.out.join('').trim(), '(no skills)\nShowing 0 of 0.');

    const jsonCap = captureIo(home);
    const jsonCode = await runSkillCommand(
      { roots, args: ['list'], json: true, client: emptyListClient('/v1/skills', 'skills') },
      jsonCap.io,
    );
    assert.equal(jsonCode, 0);
    assert.equal(jsonCap.out.join('').trim(), '', '--json unchanged: no line');
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('plugin list prints (no plugins) when empty (scenario: Empty plugin list prints a marker)', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-plugin-empty-'));
  const roots = Platform.paths({ home, env: {}, cwd: home });
  try {
    const cap = captureIo(home);
    const code = await runPluginCommand(
      { roots, args: ['list'], json: false, client: emptyListClient('/v1/plugins', 'plugins') },
      cap.io,
    );
    assert.equal(code, 0);
    assert.equal(cap.out.join('').trim(), '(no plugins)\nShowing 0 of 0.');
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('project add via a symlinked alias stores the canonical real path (scenario: Registration stores a canonical repository path)', async () => {
  const f = await setup();
  try {
    const repo = makeGitRepo(f.home);
    if (repo === null) return; // git missing: skip with the probe above
    const alias = join(f.home, 'repo-alias');
    symlinkSync(repo, alias, 'dir');
    const cap = captureIo(alias);
    const code = await runProjectCommand({ roots: f.roots, args: ['add', 'alpha', alias], json: false }, cap.io);
    assert.equal(code, 0, cap.err.join(''));
    const stored = f.store.getProject('alpha')?.repositoryPath;
    assert.equal(stored, realpathSync(repo), 'stored path is the real target, not the alias');
    assert.notEqual(stored, alias, 'the alias spelling is not what was stored');
  } finally {
    await teardown(f);
  }
});

test('project ids colliding with Object.prototype members stay own-key safe (scenario: Registration stores a canonical repository path)', async () => {
  const f = await setup();
  try {
    const repo = makeGitRepo(f.home);
    if (repo === null) return; // git missing: skip with the probe above
    const cap = captureIo(repo);
    // "constructor" is a valid slug; on a plain record it would shadow
    // Object.prototype.constructor and unregistered ids like "toString"
    // would read back inherited functions as bogus repository paths.
    const code = await runProjectCommand({ roots: f.roots, args: ['add', 'constructor', repo], json: false }, cap.io);
    assert.equal(code, 0, cap.err.join(''));
    assert.equal(f.store.getProject('constructor')?.repositoryPath, realpathSync(repo));
    // Registry reads: the registered id resolves to its own value, and an
    // unregistered prototype-named id resolves to undefined — never to an
    // inherited Object.prototype member (the dispatcher would otherwise
    // treat a function as a repository path).
    const registry = (f.handler as unknown as { repositories: Record<string, string> }).repositories;
    assert.equal(registry['constructor'], realpathSync(repo));
    assert.equal(registry['toString'], undefined, 'unregistered id does not read through the prototype');
    assert.equal('toString' in registry, false, 'no inherited keys on the registry');
    assert.equal(Object.getPrototypeOf(registry), null, 'registry is a null-prototype record');
    const list = await runProjectCommand({ roots: f.roots, args: ['list'], json: false }, captureIo(repo).io);
    assert.equal(list, 0);
    const remove = await runProjectCommand({ roots: f.roots, args: ['remove', 'constructor'], json: false }, captureIo(repo).io);
    assert.equal(remove, 0);
    assert.equal(f.store.getProject('constructor'), null, 'removal of a prototype-named id works');
  } finally {
    await teardown(f);
  }
});

test('ORC-22: project add <path> derives the id from the folder name', async () => {
  const calls: Array<{ path: string; body: unknown }> = [];
  const client = {
    request: async <T>(_m: string, path: string, body?: unknown) => {
      calls.push({ path, body });
      return { ok: true as const, value: { project: { id: 'my-repo', repositoryPath: '/x/My Repo', targetBranch: 'main' } } as T };
    },
  };
  const out: string[] = [];
  const io = { stdout: (t: string) => { out.push(t); }, stderr: () => {}, cwd: '/', env: {}, prompt: async () => '' };
  const code = await runProjectCommand({ roots: {} as never, args: ['add', '/x/My Repo'], json: false, client: client as never }, io as never);
  assert.equal(code, 0);
  assert.equal((calls[0]?.body as { id?: string } | undefined)?.id, 'my-repo');
});

test('project add --allow-training and project training show/allow/deny (provider-eligibility: consent at setup)', async () => {
  const f = await setup();
  try {
    const repo = makeGitRepo(f.home);
    if (repo === null) return;
    const run = async (args: string[]): Promise<{ code: number; out: string }> => {
      const cap = captureIo(repo);
      const code = await runProjectCommand({ roots: f.roots, args, json: false }, cap.io);
      return { code, out: cap.out.join('') };
    };
    assert.equal((await run(['add', 'alpha', repo, '--allow-training'])).code, 0);
    assert.equal(f.store.getTrainingConsent('alpha'), true);
    assert.match((await run(['training', 'alpha'])).out, /may use free sources that train/);
    const deny = await run(['training', 'alpha', 'deny']);
    assert.equal(deny.code, 0);
    assert.match(deny.out, /only sources that never train/);
    assert.equal(f.store.getTrainingConsent('alpha'), false);
    assert.equal((await run(['training', 'alpha', 'maybe'])).code, 2);
  } finally {
    await teardown(f);
  }
});

test('project add --auto-integrate and project auto-integrate show/on/off', async () => {
  const f = await setup();
  try {
    const repo = makeGitRepo(f.home);
    if (repo === null) return;
    const run = async (args: string[]): Promise<{ code: number; out: string }> => {
      const cap = captureIo(repo);
      const code = await runProjectCommand({ roots: f.roots, args, json: false }, cap.io);
      return { code, out: cap.out.join('') };
    };
    assert.match((await run(['add', 'alpha', repo, '--auto-integrate'])).out, /alpha: auto-integrate on/);
    assert.equal(f.store.getAutoIntegrate('alpha'), true);
    assert.match((await run(['auto-integrate', 'alpha', 'off'])).out, /alpha: auto-integrate off/);
    assert.match((await run(['auto-integrate', 'alpha', 'on'])).out, /alpha: auto-integrate on/);
    assert.match((await run(['auto-integrate', 'alpha'])).out, /alpha: auto-integrate on/);
    assert.equal((await run(['auto-integrate', 'alpha', 'maybe'])).code, 2);
    assert.notEqual((await run(['auto-integrate', 'nope'])).code, 0);
  } finally {
    await teardown(f);
  }
});
