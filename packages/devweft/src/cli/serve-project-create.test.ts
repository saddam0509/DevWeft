import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import http from 'node:http';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { createApiServer, requireBearerToken } from '../api/index.ts';
import type { ApiServer } from '../api/index.ts';
import { loadConfig } from '../config/index.ts';
import { Platform } from '../platform/index.ts';
import type { DataRoots } from '../platform/index.ts';
import { ServeHandler } from './serve.ts';

interface Resp {
  status: number;
  body: string;
  json: Record<string, unknown>;
}

function request(
  port: number,
  method: string,
  path: string,
  options: { token?: string; body?: unknown } = {},
): Promise<Resp> {
  return new Promise((resolve, reject) => {
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const req = http.request(
      {
        host: '127.0.0.1',
        port,
        method,
        path,
        headers: {
          host: `127.0.0.1:${port}`,
          ...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
          ...(payload !== undefined ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(payload) } : {}),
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
    if (payload !== undefined) req.write(payload);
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
  const home = mkdtempSync(join(tmpdir(), 'devweft-api-roles-'));
  const roots = Platform.paths({ home, env: {}, cwd: home });
  Platform.ensureRoots(roots);
  writeFileSync(join(roots.config, 'config.json'), '{"$schema":"urn:devweft:schema:config:v1"}\n', 'utf8');
  const store = openStore(join(roots.data, 'devweft.db'));
  const config = loadConfig({ userFile: join(roots.config, 'config.json') });
  const handler = new ServeHandler(store, config, 'cli', roots.data, roots.config);
  const tokenFile = join(roots.config, 'api-token');
  const server = createApiServer({
    store,
    tokenFile,
    handlers: handler,
  });
  const { port } = await server.listen();
  const token = requireBearerToken(tokenFile);
  return { home, roots, store, handler, server, port, token };
}

async function teardown(f: Fixture): Promise<void> {
  await f.server.close();
  // Windows keeps open SQLite files locked and the background graphify build
  // started at registration keeps the new repo as its cwd for about 2 s.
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

// project-start-from-scratch (DW-009, DW-015): `POST /v1/projects` with
// `create: true` makes the folder, runs `git init` and gives the repository
// one empty first commit, so a new project starts without a manual git step.
// Without the flag, a missing or non-git path is still refused as before.

function git(cwd: string, ...args: string[]): string {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8' });
  assert.equal(r.status, 0, `git ${args.join(' ')}: ${r.stderr}`);
  return r.stdout.trim();
}

test('create:true makes the folder, a first commit on the target branch, and registers the project', async () => {
  const f = await setup();
  try {
    const path = join(f.home, 'fresh-app');
    const res = await request(f.port, 'POST', '/v1/projects', { token: f.token, body: { id: 'fresh', repositoryPath: path, targetBranch: 'trunk', create: true, openspec: false } });
    assert.equal(res.status, 201, res.body);
    assert.equal(git(path, 'rev-parse', '--abbrev-ref', 'HEAD'), 'trunk');
    assert.equal(git(path, 'rev-list', '--count', 'HEAD'), '1');
    assert.equal(f.store.getProject('fresh')?.targetBranch, 'trunk');
    // sequential-drafted-tasks: the first commit holds a starter .gitignore.
    const ignore = git(path, 'show', 'HEAD:.gitignore');
    assert.match(ignore, /^__pycache__\/$/m);
    assert.match(ignore, /^node_modules\/$/m);
    assert.equal(git(path, 'status', '--porcelain'), '');
  } finally { await teardown(f); }
});

test('create:true on an existing non-git folder keeps its files and adds only the first commit', async () => {
  const f = await setup();
  try {
    const path = join(f.home, 'old-code');
    mkdirSync(path);
    writeFileSync(join(path, 'main.py'), 'print(1)\n');
    const res = await request(f.port, 'POST', '/v1/projects', { token: f.token, body: { id: 'old', repositoryPath: path, create: true, openspec: false } });
    assert.equal(res.status, 201, res.body);
    assert.equal(git(path, 'rev-list', '--count', 'HEAD'), '1');
    assert.equal(git(path, 'status', '--porcelain'), '?? main.py', 'file stays untracked: nothing is staged for the user');
  } finally { await teardown(f); }
});

test('create:true keeps a folder\'s own .gitignore unchanged and unstaged', async () => {
  const f = await setup();
  try {
    const path = join(f.home, 'own-ignore');
    mkdirSync(path);
    writeFileSync(join(path, '.gitignore'), 'mine\n');
    const res = await request(f.port, 'POST', '/v1/projects', { token: f.token, body: { id: 'own', repositoryPath: path, create: true, openspec: false } });
    assert.equal(res.status, 201, res.body);
    assert.equal(readFileSync(join(path, '.gitignore'), 'utf8'), 'mine\n');
    assert.equal(git(path, 'status', '--porcelain'), '?? .gitignore');
  } finally { await teardown(f); }
});

test('create:true on an existing repository does not add a commit', async () => {
  const f = await setup();
  try {
    const path = join(f.home, 'have');
    mkdirSync(path);
    git(path, 'init', '-q', '-b', 'main');
    git(path, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '--allow-empty', '-qm', 'mine');
    const res = await request(f.port, 'POST', '/v1/projects', { token: f.token, body: { id: 'have', repositoryPath: path, create: true } });
    assert.equal(res.status, 201, res.body);
    assert.equal(git(path, 'rev-list', '--count', 'HEAD'), '1');
    assert.equal(git(path, 'log', '-1', '--format=%s'), 'mine');
    assert.equal(existsSync(join(path, '.gitignore')), false, 'an existing repository gets no .gitignore');
  } finally { await teardown(f); }
});

test('without create a missing folder and a non-git folder are still refused, and nothing is made', async () => {
  const f = await setup();
  try {
    const missing = join(f.home, 'nope');
    const a = await request(f.port, 'POST', '/v1/projects', { token: f.token, body: { id: 'a', repositoryPath: missing } });
    assert.equal(a.status, 400);
    assert.equal(existsSync(missing), false);
    const plain = join(f.home, 'plain');
    mkdirSync(plain);
    const b = await request(f.port, 'POST', '/v1/projects', { token: f.token, body: { id: 'b', repositoryPath: plain } });
    assert.equal(b.status, 400);
    assert.equal(existsSync(join(plain, '.git')), false);
    assert.equal(f.store.listProjects().length, 0);
  } finally { await teardown(f); }
});

test('create:true refuses a missing parent, a bad branch and a duplicate id, and leaves nothing behind', async () => {
  const f = await setup();
  try {
    const deep = join(f.home, 'no-parent', 'app');
    const a = await request(f.port, 'POST', '/v1/projects', { token: f.token, body: { id: 'a', repositoryPath: deep, create: true } });
    assert.equal(a.status, 400);
    assert.match(String(JSON.stringify(a.json)), /parent folder/);
    assert.equal(existsSync(join(f.home, 'no-parent')), false);
    const badBranch = join(f.home, 'bb');
    const b = await request(f.port, 'POST', '/v1/projects', { token: f.token, body: { id: 'b', repositoryPath: badBranch, targetBranch: 'x..y', create: true } });
    assert.equal(b.status, 400);
    assert.equal(existsSync(badBranch), false);
    const ok = await request(f.port, 'POST', '/v1/projects', { token: f.token, body: { id: 'dup', repositoryPath: join(f.home, 'one'), create: true } });
    assert.equal(ok.status, 201, ok.body);
    const dupPath = join(f.home, 'two');
    const dup = await request(f.port, 'POST', '/v1/projects', { token: f.token, body: { id: 'dup', repositoryPath: dupPath, create: true } });
    assert.equal(dup.status, 409);
    assert.equal(existsSync(dupPath), false, 'a refused duplicate creates no folder');
  } finally { await teardown(f); }
});

test('without --target-branch the repo\'s default branch is detected and recorded', async () => {
  const f = await setup();
  try {
    // Create a repo with a non-main default branch (e.g. 'develop')
    const repoPath = join(f.home, 'repo-with-develop');
    mkdirSync(repoPath);
    // Initialize with 'develop' as the default branch
    const initResult = spawnSync('git', ['init', '-q', '--initial-branch=develop'], { cwd: repoPath });
    assert.equal(initResult.status, 0, `git init failed: ${initResult.stderr}`);
    // Make an initial commit
    const commitResult = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '--allow-empty', '-qm', 'init'], { cwd: repoPath });
    assert.equal(commitResult.status, 0, `git commit failed: ${commitResult.stderr}`);
    // Verify the default branch is 'develop'
    const branchResult = spawnSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: repoPath, encoding: 'utf8' });
    assert.equal(branchResult.status, 0, `git rev-parse failed: ${branchResult.stderr}`);
    const branch = branchResult.stdout.trim();
    assert.equal(branch, 'develop', `Expected 'develop' but got '${branch}'`);
    // Register the project WITHOUT specifying targetBranch
    const res = await request(f.port, 'POST', '/v1/projects', { token: f.token, body: { id: 'repo-dev', repositoryPath: repoPath } });
    assert.equal(res.status, 201, res.body);
    // The recorded targetBranch should be 'develop' (detected from repo), not 'main'
    const recordedBranch = f.store.getProject('repo-dev')?.targetBranch;
    assert.equal(recordedBranch, 'develop', `Expected 'develop' but got '${recordedBranch}'`);
  } finally { await teardown(f); }
});

test('registering and removing a project emits events so live clients (web, TUI) refresh their project lists', async () => {
  const f = await setup();
  try {
    const path = join(f.home, 'live-app');
    const res = await request(f.port, 'POST', '/v1/projects', { token: f.token, body: { id: 'live', repositoryPath: path, create: true } });
    assert.equal(res.status, 201, res.body);
    const gone = await request(f.port, 'DELETE', '/v1/projects/live', { token: f.token });
    assert.equal(gone.status, 200, gone.body);
    const kinds = f.store.listEvents({}).filter((e) => e.kind.startsWith('project-')).map((e) => [e.kind, (e.payload as { id?: string }).id]);
    assert.deepEqual(kinds, [['project-registered', 'live'], ['project-removed', 'live']]);
  } finally { await teardown(f); }
});

test('project creation accepts autoIntegrate and validates it first', async () => {
  const f = await setup();
  try {
    const path = join(f.home, 'auto-app');
    const add = (autoIntegrate: unknown) => request(f.port, 'POST', '/v1/projects', { token: f.token, body: { id: 'fresh', repositoryPath: path, create: true, openspec: false, autoIntegrate } });
    assert.equal((await add('yes')).status, 400);
    assert.equal(existsSync(path), false);
    assert.equal(f.store.getProject('fresh'), null);
    const ok = await add(true);
    assert.equal(ok.status, 201, ok.body);
    assert.equal(f.store.listEvents({ projectId: 'fresh' }).filter((e) => e.kind === 'auto-integrate-changed').length, 1);
    assert.deepEqual((await request(f.port, 'GET', '/v1/projects/fresh/auto-integrate', { token: f.token })).json, { enabled: true });
    assert.deepEqual((await request(f.port, 'POST', '/v1/projects/fresh/auto-integrate/disable', { token: f.token, body: {} })).json, { enabled: false });
  } finally { await teardown(f); }
});
