import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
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
  const home = mkdtempSync(join(tmpdir(), 'devweft-api-templates-'));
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
    taskTemplates: handler.taskTemplatesSeam(),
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

function auditKinds(store: Store): string[] {
  return store.listEvents({ limit: 200 }).map((e) => e.kind).filter((k) => k.startsWith('task-template-'));
}

// custom-task-templates (DW-009, DW-021): users add, change and remove
// their own task templates over the loopback API; bundled ones stay fixed.

const tpl = (id: string, extra: Record<string, unknown> = {}) => ({
  id, title: 'Release notes', description: 'Write notes', objective: 'Summarise changes', acceptanceCriteria: 'Notes list every change', ...extra,
});

test('a created template is listed after the bundled ones and read back by id', async () => {
  const f = await setup();
  try {
    const made = await request(f.port, 'POST', '/v1/task-templates', { token: f.token, body: tpl('release-notes') });
    assert.equal(made.status, 201, made.body);
    const list = await request(f.port, 'GET', '/v1/task-templates', { token: f.token });
    const rows = (list.json.rows ?? []) as Array<{ id: string; source: string }>;
    assert.deepEqual(rows.map((r) => r.id), ['bugfix', 'feature', 'docs', 'investigate', 'release-notes']);
    assert.equal(rows[4]?.source, 'user');
    const one = await request(f.port, 'GET', '/v1/task-templates/release-notes', { token: f.token });
    assert.equal(one.status, 200);
    assert.equal((one.json.template as { title: string }).title, 'Release notes');
    assert.equal(existsSync(join(f.roots.data, 'task-templates.json')), true);
    assert.deepEqual(auditKinds(f.store), ['task-template-created']);
  } finally { await teardown(f); }
});

test('bundled templates cannot be replaced, changed or removed; duplicates and bad shapes are refused', async () => {
  const f = await setup();
  try {
    assert.equal((await request(f.port, 'POST', '/v1/task-templates', { token: f.token, body: tpl('bugfix') })).status, 409);
    assert.equal((await request(f.port, 'PUT', '/v1/task-templates/feature', { token: f.token, body: tpl('feature') })).status, 409);
    assert.equal((await request(f.port, 'DELETE', '/v1/task-templates/docs', { token: f.token })).status, 409);
    assert.equal((await request(f.port, 'POST', '/v1/task-templates', { token: f.token, body: tpl('Bad Id') })).status, 400);
    assert.equal((await request(f.port, 'POST', '/v1/task-templates', { token: f.token, body: tpl('ok1') })).status, 201);
    assert.equal((await request(f.port, 'POST', '/v1/task-templates', { token: f.token, body: tpl('ok1') })).status, 409);
    assert.equal((await request(f.port, 'PUT', '/v1/task-templates/ghost', { token: f.token, body: tpl('ghost') })).status, 404);
    assert.equal((await request(f.port, 'DELETE', '/v1/task-templates/ghost', { token: f.token })).status, 404);
  } finally { await teardown(f); }
});

test('update raises the version; delete removes the template', async () => {
  const f = await setup();
  try {
    await request(f.port, 'POST', '/v1/task-templates', { token: f.token, body: tpl('mine') });
    const up = await request(f.port, 'PUT', '/v1/task-templates/mine', { token: f.token, body: tpl('mine', { title: 'Changed' }) });
    assert.equal(up.status, 200, up.body);
    assert.equal((up.json.template as { version: number; title: string }).version, 2);
    assert.equal((up.json.template as { title: string }).title, 'Changed');
    assert.equal((await request(f.port, 'DELETE', '/v1/task-templates/mine', { token: f.token })).status, 200);
    assert.deepEqual(auditKinds(f.store), ['task-template-created', 'task-template-updated', 'task-template-removed']);
    assert.equal((await request(f.port, 'GET', '/v1/task-templates/mine', { token: f.token })).status, 404);
  } finally { await teardown(f); }
});

test('writes need a token; a wrong token is refused and nothing is saved', async () => {
  const f = await setup();
  try {
    const none = await request(f.port, 'POST', '/v1/task-templates', { body: tpl('sneaky') });
    assert.equal(none.status, 401);
    const bad = await request(f.port, 'POST', '/v1/task-templates', { token: 'wrong', body: tpl('sneaky') });
    assert.equal(bad.status, 401);
    assert.equal(existsSync(join(f.roots.data, 'task-templates.json')), false);
  } finally { await teardown(f); }
});
