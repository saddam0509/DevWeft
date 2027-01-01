import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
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
  const home = mkdtempSync(join(tmpdir(), 'devweft-checks-'));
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

// project-checks: GET/PUT stored checks and GET detect on the checks routes.

function withStore(run: (f: Fixture, repo: string) => Promise<void>): Promise<void> {
  return (async () => {
    const f = await setup();
    const repo = join(f.home, 'repo');
    mkdirSync(repo);
    try {
      await run(f, repo);
    } finally {
      await teardown(f);
    }
  })();
}

const register = (f: Fixture, id: string, repo: string): Promise<Resp> =>
  request(f.port, 'POST', '/v1/projects', { token: f.token, body: { id, repositoryPath: repo, create: true } });
const checks = (f: Fixture, id: string, method = 'GET', body?: unknown, detect = false): Promise<Resp> =>
  request(f.port, method, `/v1/projects/${id}/checks${detect ? '/detect' : ''}`, { token: f.token, body });

test('checks GET/PUT round trip: stores and returns confirmed state', async () => {
  await withStore(async (f, repo) => {
    assert.equal((await register(f, 'p', repo)).status, 201);

    const initial = await checks(f, 'p');
    assert.equal(initial.status, 200);
    assert.deepEqual(initial.json, { checks: [], confirmedAt: null, timeoutMs: 600000, aiReview: false });

    const put = await checks(f, 'p', 'PUT', {
      checks: [{ name: 'lint', command: ['pnpm', 'run', 'lint'] }],
      timeoutMs: 300000,
      aiReview: true,
    });
    assert.equal(put.status, 200);
    assert.deepEqual(put.json.checks, [{ name: 'lint', command: ['pnpm', 'run', 'lint'] }]);
    assert.equal(put.json.aiReview, true);
    assert.equal(put.json.timeoutMs, 300000);
    assert.ok(typeof put.json.confirmedAt === 'number' && put.json.confirmedAt > 0, 'confirmedAt set on new list');

    const again = await checks(f, 'p');
    assert.equal(again.status, 200);
    assert.deepEqual(again.json.checks, [{ name: 'lint', command: ['pnpm', 'run', 'lint'] }]);
    assert.equal(again.json.aiReview, true);

    // Re-storing an identical list keeps the existing confirmedAt.
    const same = await checks(f, 'p', 'PUT', {
      checks: [{ name: 'lint', command: ['pnpm', 'run', 'lint'] }],
      timeoutMs: 300000,
      aiReview: true,
    });
    assert.equal(same.status, 200);
    assert.equal(same.json.confirmedAt, put.json.confirmedAt, 'unchanged list keeps confirmedAt');

    // Changing the list updates confirmedAt.
    const changed = await checks(f, 'p', 'PUT', {
      checks: [{ name: 'test', command: ['pnpm', 'test'] }],
      timeoutMs: 300000,
      aiReview: true,
    });
    assert.equal(changed.status, 200);
    assert.notEqual(changed.json.confirmedAt, put.json.confirmedAt, 'changed list bumps confirmedAt');

    // Empty list clears confirmedAt.
    const cleared = await checks(f, 'p', 'PUT', { checks: [], timeoutMs: 300000, aiReview: true });
    assert.equal(cleared.status, 200);
    assert.equal(cleared.json.confirmedAt, null, 'empty list clears confirmedAt');
  });
});

test('checks PUT: unknown project returns 404', async () => {
  await withStore(async (_f, _repo) => {
    const res = await checks(_f, 'nope', 'PUT', { checks: [], timeoutMs: 600000, aiReview: false });
    assert.equal(res.status, 404);
  });
});

test('checks PUT: strict validation rejects invalid bodies', async () => {
  await withStore(async (f, repo) => {
    assert.equal((await register(f, 'p', repo)).status, 201);

    const bad = (body: unknown): Promise<Resp> => checks(f, 'p', 'PUT', body);
    assert.equal((await bad({ checks: [], timeoutMs: 10000, aiReview: false })).status, 200);

    assert.equal((await bad({ checks: undefined, timeoutMs: 600000, aiReview: false })).status, 400);
    assert.equal((await bad({ checks: 'nope', timeoutMs: 600000, aiReview: false })).status, 400);
    // too many items
    const many = Array.from({ length: 9 }, () => ({ name: 'lint' as const, command: ['x'] }));
    assert.equal((await bad({ checks: many, timeoutMs: 600000, aiReview: false })).status, 400);
    // duplicate names
    const dups = [{ name: 'lint', command: ['x'] }, { name: 'lint', command: ['y'] }];
    assert.equal((await bad({ checks: dups, timeoutMs: 600000, aiReview: false })).status, 400);
    // invalid name
    assert.equal((await bad({ checks: [{ name: 'fmt', command: ['x'] }], timeoutMs: 600000, aiReview: false })).status, 400);
    // empty command
    assert.equal((await bad({ checks: [{ name: 'lint', command: [] }], timeoutMs: 600000, aiReview: false })).status, 400);
    // too many command args
    const bigCmd = [{ name: 'lint', command: Array.from({ length: 33 }, () => 'x') }];
    assert.equal((await bad({ checks: bigCmd, timeoutMs: 600000, aiReview: false })).status, 400);
    // command string too long
    const longCmd = [{ name: 'lint', command: ['x'.repeat(501)] }];
    assert.equal((await bad({ checks: longCmd, timeoutMs: 600000, aiReview: false })).status, 400);
    // empty command string
    const emptyCmd = [{ name: 'lint', command: [''] }];
    assert.equal((await bad({ checks: emptyCmd, timeoutMs: 600000, aiReview: false })).status, 400);
    // timeout out of range
    assert.equal((await bad({ checks: [], timeoutMs: 9999, aiReview: false })).status, 400);
    assert.equal((await bad({ checks: [], timeoutMs: 3600001, aiReview: false })).status, 400);
    // aiReview not boolean
    assert.equal((await bad({ checks: [], timeoutMs: 600000, aiReview: 'yes' })).status, 400);
    // missing fields
    assert.equal((await bad({})).status, 400);
  });
});

test('checks detect: returns proposed checks from the repo', async () => {
  await withStore(async (f, repo) => {
    assert.equal((await register(f, 'p', repo)).status, 201);
    writeFileSync(join(repo, 'package.json'), JSON.stringify({ scripts: { test: 'vitest run', lint: 'eslint .' } }), 'utf8');

    const det = await checks(f, 'p', 'GET', undefined, true);
    assert.equal(det.status, 200);
    const proposed = det.json.proposed as { name: string; command: string[] }[];
    assert.ok(proposed.some((c) => c.name === 'test'), 'test detected');
    assert.ok(proposed.some((c) => c.name === 'lint'), 'lint detected');
  });
});

test('checks detect: unknown project returns 404', async () => {
  await withStore(async (_f, _repo) => {
    assert.equal((await checks(_f, 'nope', 'GET', undefined, true)).status, 404);
  });
});

test('checks detect: missing repository path returns 409 repository-missing', async () => {
  await withStore(async (f, repo) => {
    assert.equal((await register(f, 'p', repo)).status, 201);
    // Remove the repo path after registration so the store row remains but the path is gone.
    rmSync(repo, { recursive: true, force: true });
    const det = await checks(f, 'p', 'GET', undefined, true);
    assert.equal(det.status, 409);
    assert.equal((det.json as any).error.code, 'repository-missing');
  });
});

test('checks PUT: drops unknown keys and the event names checks without their commands', async () => {
  await withStore(async (f, repo) => {
    assert.equal((await register(f, 'p', repo)).status, 201);
    const put = await checks(f, 'p', 'PUT', {
      checks: [{ name: 'test', command: ['npm', 'test', '--secret-flag'], extra: 'x' }],
      timeoutMs: 600000,
      aiReview: false,
    });
    assert.equal(put.status, 200);
    assert.deepEqual(put.json.checks, [{ name: 'test', command: ['npm', 'test', '--secret-flag'] }]);
    const ev = f.store.listEvents().filter((e) => e.kind === 'project-checks-changed');
    assert.equal(ev.length, 1);
    const text = JSON.stringify(ev[0]?.payload);
    assert.ok(!text.includes('secret-flag') && !text.includes('npm'), text);
    assert.deepEqual(ev[0]?.payload, { names: ['test'], aiReview: false });
    const frac = await checks(f, 'p', 'PUT', { checks: [], timeoutMs: 600000.5, aiReview: false });
    assert.equal(frac.status, 400);
  });
});
