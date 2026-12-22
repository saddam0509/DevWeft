import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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

// M3-02 (knowledge-search spec, ADR-017/025): the controller owns one
// KnowledgeIndex (ServeHandler.knowledgeIndex()), wired into the API as
// the read-scope search seam and into the dispatcher for MCP. Empty,
// missing and corrupt indexes fail safe.

interface Resp {
  status: number;
  body: string;
  json: Record<string, unknown>;
}

function request(
  port: number,
  method: string,
  path: string,
  options: { token?: string } = {},
): Promise<Resp> {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        host: '127.0.0.1',
        port,
        method,
        path,
        headers: {
          host: `127.0.0.1:${port}`,
          ...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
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
    req.end();
  });
}

interface Fixture {
  home: string;
  roots: DataRoots;
  projectRoot: string;
  store: Store;
  handler: ServeHandler;
  server: ApiServer;
  port: number;
  token: string;
}

function writeProject(root: string, files: Record<string, string>): void {
  mkdirSync(root, { recursive: true });
  for (const [rel, content] of Object.entries(files)) {
    const abs = join(root, rel);
    mkdirSync(join(abs, '..'), { recursive: true });
    writeFileSync(abs, content);
  }
}

async function setup(opts: { sync?: boolean } = {}): Promise<Fixture> {
  const home = mkdtempSync(join(tmpdir(), 'devweft-serve-knowledge-'));
  const roots = Platform.paths({ home, env: {}, cwd: home });
  Platform.ensureRoots(roots);
  writeFileSync(join(roots.config, 'config.json'), '{"$schema":"urn:devweft:schema:config:v1"}\n', 'utf8');
  const projectRoot = join(home, 'project');
  writeProject(projectRoot, {
    'README.md': '# Alpha\n\nThe quokka routing guide.\n',
    'src/router.ts': 'export const quokka = "router dispatch helper";\n',
  });
  const store = openStore(join(roots.data, 'devweft.db'));
  const config = loadConfig({ userFile: join(roots.config, 'config.json') });
  const handler = new ServeHandler(store, config, 'cli', roots.data, roots.config, {
    repositories: { 'proj-a': projectRoot },
  });
  if (opts.sync !== false) {
    handler.knowledgeIndex().sync('proj-a');
  }
  const tokenFile = join(roots.config, 'api-token');
  const server = createApiServer({ store, tokenFile, handlers: handler, knowledge: handler.knowledgeSearchSeam() });
  const { port } = await server.listen();
  const token = requireBearerToken(tokenFile);
  return { home, roots, projectRoot, store, handler, server, port, token };
}

async function teardown(f: Fixture): Promise<void> {
  await f.server.close();
  f.handler.closeKnowledgeIndex();
  f.store.close();
  rmSync(f.home, { recursive: true, force: true });
}

test('handler owns one knowledge index: cached instance, fresh after close', async () => {
  const f = await setup();
  try {
    const first = f.handler.knowledgeIndex();
    assert.equal(f.handler.knowledgeIndex(), first, 'same cached instance');
    f.handler.closeKnowledgeIndex();
    const second = f.handler.knowledgeIndex();
    assert.notEqual(second, first, 'a fresh instance after close');
    // The fresh instance still serves the synced rows (files on disk).
    const rows = second.search({ projectId: 'proj-a', query: 'quokka' });
    assert.ok(rows.length >= 1);
  } finally { await teardown(f); }
});

test('search before first sync returns empty, never an error (scenario: Search before first sync)', async () => {
  const f = await setup({ sync: false });
  try {
    const res = await request(f.port, 'GET', '/v1/projects/proj-a/knowledge/search?q=quokka', { token: f.token });
    assert.equal(res.status, 200, res.body);
    assert.deepEqual(res.json.results, []);
    // Unknown project (no repository registered) also fails safe to empty.
    const unknown = await request(f.port, 'GET', '/v1/projects/nope/knowledge/search?q=quokka', { token: f.token });
    assert.equal(unknown.status, 200, unknown.body);
    assert.deepEqual(unknown.json.results, []);
  } finally { await teardown(f); }
});

test('search after corruption rebuilds, records the rebuild, returns no cross-project rows (scenario: Search after corruption triggers rebuild)', async () => {
  const f = await setup();
  try {
    // Sanity: works before corruption.
    const before = await request(f.port, 'GET', '/v1/projects/proj-a/knowledge/search?q=quokka', { token: f.token });
    assert.equal(before.status, 200, before.body);
    assert.ok(((before.json.results ?? []) as unknown[]).length >= 1, before.body);

    // Corrupt the index file on disk, then close the handler's cached
    // handles so the next open re-checks integrity.
    f.handler.closeKnowledgeIndex();
    const knowledgeDb = join(f.roots.data, 'projects');
    // Find the per-project knowledge.db (segment name is the module's own
    // sanitisation; locate by filename instead of pinning it).
    const { readdirSync } = await import('node:fs');
    const segment = readdirSync(knowledgeDb).find((n) => {
      try { readFileSync(join(knowledgeDb, n, 'knowledge.db')); return true; } catch { return false; }
    });
    assert.ok(segment, 'index file exists');
    writeFileSync(join(knowledgeDb, segment as string, 'knowledge.db'), 'this is not sqlite at all');

    const after = await request(f.port, 'GET', '/v1/projects/proj-a/knowledge/search?q=quokka', { token: f.token });
    assert.equal(after.status, 200, after.body);
    const rows = (after.json.results ?? []) as Array<Record<string, unknown>>;
    // Rebuilt from source before serving: the rows are back.
    assert.ok(rows.length >= 1, after.body);
    assert.ok(rows.every((r) => r.path === 'README.md' || r.path === 'src/router.ts'), after.body);

    // The rebuild was recorded as a store event.
    const events = f.store.listEvents({ projectId: 'proj-a' }).filter((e) => e.kind === 'knowledge.index-rebuilt');
    assert.equal(events.length, 1, JSON.stringify(f.store.listEvents({ projectId: 'proj-a' })));
  } finally { await teardown(f); }
});

test('rk20 F5: project registered via handler is indexed on registration (no manual sync)', async () => {
  const f = await setup({ sync: false });
  try {
    // Search before any registration-sync: honest never-synced state.
    const before = await request(f.port, 'GET', '/v1/projects/proj-a/knowledge/search?q=quokka', { token: f.token });
    assert.equal(before.status, 200, before.body);
    assert.deepEqual(before.json.results, []);
    assert.equal(before.json.synced, false, before.body);
    assert.equal(before.json.documents, 0, before.body);
    // Registration (the seed path used at serve start) indexes best-effort.
    // repos map holds proj-a from construction; re-registering syncs it.
    f.handler.registerProject('proj-a');
    const after = await request(f.port, 'GET', '/v1/projects/proj-a/knowledge/search?q=quokka', { token: f.token });
    assert.equal(after.status, 200, after.body);
    assert.equal(after.json.synced, true, after.body);
    assert.ok((after.json.documents as number) >= 1, after.body);
    const rows = (after.json.results ?? []) as Array<Record<string, unknown>>;
    assert.ok(rows.length >= 1, after.body);
    assert.ok(rows.some((r) => r.path === 'README.md'), after.body);
    // web-ux-pass-2: one event per registration, labelled startup (not manual).
    const synced = f.store.listEvents({ projectId: 'proj-a' }).filter((e) => e.kind === 'knowledge.synced');
    assert.equal(synced.length, 1);
    assert.equal((synced[0]!.payload as { reason?: string }).reason, 'startup');
  } finally { await teardown(f); }
});

test('rk20 F5: task completion syncs the project (newly committed word searchable)', async () => {
  const f = await setup({ sync: false });
  try {
    f.handler.registerProject('proj-a');
    // A new file lands in the repo AFTER registration sync.
    writeFileSync(join(f.projectRoot, 'NOTES.md'), '# Notes\n\nThe zanzibar protocol.\n');
    const before = await request(f.port, 'GET', '/v1/projects/proj-a/knowledge/search?q=zanzibar', { token: f.token });
    assert.equal(before.status, 200, before.body);
    assert.deepEqual(before.json.results, [], before.body);
    // Complete a task in the project: move it to awaiting-review, then
    // tick — the completion-sync pass must pick the new file up.
    f.handler.registerProject('proj-a');
    const controller = f.handler.controllerForDispatch();
    controller.createTask({ id: 'k-task', projectId: 'proj-a', objective: 'o', acceptanceCriteria: 'a' });
    f.store.updateTaskStatus('k-task', 'awaiting-review');
    f.store.appendEvent({
      projectId: 'proj-a',
      taskId: 'k-task',
      kind: 'transition',
      actor: 'scheduler',
      payload: { from: 'running', to: 'awaiting-review' },
    });
    f.handler.tick();
    const after = await request(f.port, 'GET', '/v1/projects/proj-a/knowledge/search?q=zanzibar', { token: f.token });
    assert.equal(after.status, 200, after.body);
    const rows = (after.json.results ?? []) as Array<Record<string, unknown>>;
    assert.ok(rows.some((r) => r.path === 'NOTES.md'), after.body);
    const synced = f.store.listEvents({ projectId: 'proj-a' }).filter((e) => e.kind === 'knowledge.synced');
    assert.ok(synced.some((e) => (e.payload as Record<string, unknown>).reason === 'task-completed'), JSON.stringify(synced.map((e) => e.payload)));
  } finally { await teardown(f); }
});

test('rk20 F5 review: watermark is incremental — quiet ticks do not re-sync, a later completion re-syncs', async () => {
  const f = await setup({ sync: false });
  try {
    f.handler.registerProject('proj-a');
    const controller = f.handler.controllerForDispatch();
    controller.createTask({ id: 'k-task-1', projectId: 'proj-a', objective: 'o', acceptanceCriteria: 'a' });
    f.store.updateTaskStatus('k-task-1', 'awaiting-review');
    f.store.appendEvent({
      projectId: 'proj-a', taskId: 'k-task-1', kind: 'transition', actor: 'scheduler',
      payload: { from: 'running', to: 'awaiting-review' },
    });
    f.handler.tick();
    const countSynced = () => f.store.listEvents({ projectId: 'proj-a' })
      .filter((e) => e.kind === 'knowledge.synced' && (e.payload as Record<string, unknown>).reason === 'task-completed').length;
    const afterFirst = countSynced();
    assert.equal(afterFirst, 1, 'first completion syncs once');
    // Quiet tick: no new transitions → no re-sync (watermark advanced).
    f.handler.tick();
    f.handler.tick();
    assert.equal(countSynced(), afterFirst);
    // A later completion syncs again and picks up the new file.
    writeFileSync(join(f.projectRoot, 'SECOND.md'), '# Second\n\nThe wombat file.\n');
    controller.createTask({ id: 'k-task-2', projectId: 'proj-a', objective: 'o', acceptanceCriteria: 'a' });
    f.store.updateTaskStatus('k-task-2', 'awaiting-review');
    f.store.appendEvent({
      projectId: 'proj-a', taskId: 'k-task-2', kind: 'transition', actor: 'scheduler',
      payload: { from: 'running', to: 'awaiting-review' },
    });
    f.handler.tick();
    assert.equal(countSynced(), afterFirst + 1);
    const res = await request(f.port, 'GET', '/v1/projects/proj-a/knowledge/search?q=wombat', { token: f.token });
    assert.equal(res.status, 200, res.body);
    const rows = (res.json.results ?? []) as Array<Record<string, unknown>>;
    assert.ok(rows.some((r) => r.path === 'SECOND.md'), res.body);
  } finally { await teardown(f); }
});

test('wired end-to-end: API search through the handler returns synced rows', async () => {
  const f = await setup();
  try {
    const res = await request(f.port, 'GET', '/v1/projects/proj-a/knowledge/search?q=quokka', { token: f.token });
    assert.equal(res.status, 200, res.body);
    assert.equal(res.json.source, 'data');
    const rows = (res.json.results ?? []) as Array<Record<string, unknown>>;
    assert.ok(rows.length >= 1, res.body);
  } finally { await teardown(f); }
});
