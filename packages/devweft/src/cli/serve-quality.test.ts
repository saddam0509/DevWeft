import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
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
import { onlyPonytailEdit } from '../execution/index.ts';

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
  const home = mkdtempSync(join(tmpdir(), 'devweft-quality-'));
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
  f.store.close();
  rmSync(f.home, { recursive: true, force: true });
}

// default-quality-stack: OpenSpec/Ponytail on registration, the quality routes,
// and Graphify detect/build/install against fake binaries on a temporary PATH.

function fake(bin: string, name: string, script: string): void {
  writeFileSync(join(bin, name), `#!/bin/sh\n${script}\n`, { mode: 0o755 });
}

function git(cwd: string, ...args: string[]): string {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout.trim();
}

async function withFakePath(run: (f: Fixture, bin: string, repo: string) => Promise<void>): Promise<void> {
  const oldPath = process.env.PATH;
  const f = await setup();
  const bin = join(f.home, 'bin');
  const repo = join(f.home, 'repo');
  mkdirSync(bin);
  mkdirSync(repo);
  process.env.PATH = `${bin}:/usr/bin:/bin`;
  fake(bin, 'openspec', 'if [ "$1" = "--version" ]; then echo 2.4.2; else mkdir -p openspec; fi');
  try {
    await run(f, bin, repo);
  } finally {
    process.env.PATH = oldPath;
    await teardown(f);
  }
}

const register = (f: Fixture, id: string, repo: string, extra: Record<string, unknown> = {}): Promise<Resp> =>
  request(f.port, 'POST', '/v1/projects', { token: f.token, body: { id, repositoryPath: repo, create: true, ...extra } });
const quality = (f: Fixture, id: string, method = 'GET', body?: unknown): Promise<Resp> =>
  request(f.port, method, `/v1/projects/${id}/quality`, { token: f.token, body });

test('registration initialises OpenSpec and writes Ponytail once; levels follow PUT', async () => {
  await withFakePath(async (f, _bin, repo) => {
    writeFileSync(join(repo, 'AGENTS.md'), '# Mine\n');
    assert.equal((await register(f, 'p', repo)).status, 201);
    assert.ok(existsSync(join(repo, 'openspec')));
    const agents = () => readFileSync(join(repo, 'AGENTS.md'), 'utf8');
    assert.match(agents(), /^# Mine\n/);
    assert.match(agents(), /Ponytail full/);
    assert.match(agents(), /DietrichGebert/);
    assert.ok(existsSync(join(repo, '.claude/skills/ponytail/SKILL.md')));
    assert.ok(existsSync(join(repo, '.opencode/skills/ponytail/SKILL.md')));
    const first = await quality(f, 'p');
    assert.deepEqual(first.json, {
      openspec: { installed: true, version: '2.4.2', initialised: true },
      graphify: { installed: false, version: null, graphAgeMs: null },
      ponytail: { level: 'full', installed: true },
      trainingConsent: false,
    });

    const ultra = await quality(f, 'p', 'PUT', { ponytail: 'ultra' });
    assert.deepEqual(ultra.json.ponytail, { level: 'ultra', installed: true });
    await quality(f, 'p', 'PUT', { ponytail: 'ultra' });
    assert.equal(agents().match(/devweft:ponytail start/g)?.length, 1);
    assert.match(agents(), /Ponytail ultra/);

    const off = await quality(f, 'p', 'PUT', { ponytail: 'off' });
    assert.deepEqual(off.json.ponytail, { level: 'off', installed: false });
    assert.equal(agents(), '# Mine\n\n');
    assert.ok(!existsSync(join(repo, '.claude/skills/ponytail/SKILL.md')));
    assert.equal(f.store.getPonytailLevel('p'), 'off');

    assert.equal((await quality(f, 'p', 'PUT', { ponytail: 'max' })).status, 400);
    assert.equal((await quality(f, 'p', 'PUT', { graphify: 'build' })).status, 409);
    assert.equal((await quality(f, 'nope')).status, 404);
  });
});

test('registration leaves a committed project clean for git, spec sync and merge', async () => {
  await withFakePath(async (f, _bin, repo) => {
    git(repo, 'init', '-q', '-b', 'main');
    writeFileSync(join(repo, 'AGENTS.md'), '# Mine\n');
    git(repo, 'add', '.');
    git(repo, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'init');
    assert.equal((await register(f, 'p', repo)).status, 201);
    assert.equal(git(repo, 'status', '--porcelain', '--untracked-files=all'), 'M AGENTS.md');
    assert.equal(onlyPonytailEdit(repo), true);
    writeFileSync(join(repo, 'AGENTS.md'), '# Edited by me\n', { flag: 'a' });
    assert.equal(onlyPonytailEdit(repo), false);
  });
});

test('openspec opt-out; a failing init only warns; symlinked AGENTS.md is not written through', async () => {
  await withFakePath(async (f, bin, repo) => {
    assert.equal((await register(f, 'a', repo, { openspec: false })).status, 201);
    assert.ok(!existsSync(join(repo, 'openspec')));

    const other = join(f.home, 'other');
    mkdirSync(other);
    const outside = join(f.home, 'outside.md');
    writeFileSync(outside, 'keep\n');
    symlinkSync(outside, join(other, 'AGENTS.md'));
    fake(bin, 'openspec', 'exit 1');
    const res = await register(f, 'b', other);
    // the fake is bypassed once the pinned dependency is installed
    assert.equal(res.status, 201);
    assert.ok((res.json.warnings as string[]).some((w) => /symlink/.test(w)));
    assert.equal(readFileSync(outside, 'utf8'), 'keep\n');
  });
});

test('graphify installs only on request (pipx, else uv) and builds with `update .`', async () => {
  await withFakePath(async (f, bin, repo) => {
    assert.equal((await register(f, 'p', repo)).status, 201);
    const install = () => request(f.port, 'POST', '/v1/setup/quality/graphify/install', { token: f.token, body: {} });
    assert.equal((await install()).status, 409);
    const graphify = 'if [ "$1" = "--version" ]; then echo "graphify 9.9.9"; else mkdir -p graphify-out; echo "$@" > graphify-out/graph.json; fi';
    fake(bin, 'uv', `echo "uv $@"`);
    assert.equal((await install()).json.tool, 'uv');
    fake(bin, 'pipx', `echo "pipx $@"`);
    const done = await install();
    assert.equal(done.json.tool, 'pipx');
    assert.equal(done.json.output, 'pipx install graphifyy');

    fake(bin, 'graphify', graphify);
    const built = await quality(f, 'p', 'PUT', { graphify: 'build' });
    assert.equal(built.status, 200);
    const state = built.json.graphify as { installed: boolean; version: string; graphAgeMs: number };
    assert.equal(state.installed, true);
    assert.equal(state.version, '9.9.9');
    assert.ok(state.graphAgeMs >= 0);
    assert.equal(readFileSync(join(repo, 'graphify-out/graph.json'), 'utf8'), 'update .\n');
  });
});

test('training consent: off by default, set once at registration or later by PUT, and read by router workers', async () => {
  await withFakePath(async (f, _bin, repo) => {
    assert.equal((await register(f, 'p', repo)).status, 201);
    assert.equal((await quality(f, 'p')).json['trainingConsent'], false, 'off by default');
    assert.equal((await quality(f, 'p', 'PUT', { trainingConsent: 'yes' })).status, 400);
    const put = await quality(f, 'p', 'PUT', { trainingConsent: true });
    assert.equal(put.status, 200);
    assert.equal((await quality(f, 'p')).json['trainingConsent'], true);
    f.store.insertTask({ id: 't1', projectId: 'p', status: 'draft' });
    assert.equal(f.handler.trainingConsentForTask('t1'), true);
    assert.equal(f.handler.trainingConsentForTask('missing'), false, 'unknown task fails closed');
    const repo2 = join(f.home, 'repo2');
    mkdirSync(repo2);
    assert.equal((await register(f, 'q', repo2, { trainingConsent: true })).status, 201);
    assert.equal(f.store.getTrainingConsent('q'), true, 'asked once at setup');
    assert.equal((await register(f, 'r', join(f.home, 'repo3'), { trainingConsent: 1 })).status, 400);
  });
});
