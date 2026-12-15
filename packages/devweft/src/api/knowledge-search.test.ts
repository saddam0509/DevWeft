import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import http from 'node:http';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { createKnowledgeIndex } from '../knowledge/index.ts';
import type { KnowledgeIndex } from '../knowledge/index.ts';
import { createApiServer, requireBearerToken } from './index.ts';
import type { ApiServer } from './index.ts';

// M3-02 (knowledge-search spec, ADR-025/018): GET
// /v1/projects/:id/knowledge/search is read-scope admitted, returns the
// { path, kind, snippet, score } rows labelled as data, bounded by limit,
// kind-filtered, and fails safe (empty / 503 / 501), never crossing projects.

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
  dir: string;
  projectA: string;
  projectB: string;
  store: Store;
  index: KnowledgeIndex;
  server: ApiServer;
  port: number;
  token: string;
  cleanup(): void;
}

function writeProject(root: string, files: Record<string, string>): void {
  mkdirSync(root, { recursive: true });
  for (const [rel, content] of Object.entries(files)) {
    const abs = join(root, rel);
    mkdirSync(join(abs, '..'), { recursive: true });
    writeFileSync(abs, content);
  }
}

async function setup(opts: { withSeam?: boolean } = {}): Promise<Fixture> {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-knowledge-search-api-'));
  const projectA = join(dir, 'project-a');
  const projectB = join(dir, 'project-b');
  writeProject(projectA, {
    'README.md': '# Alpha\n\nThe quokka routing guide explains project dispatch.\n',
    'src/router.ts': 'export const quokka = "router dispatch helper";\n',
    'src/other.ts': 'export const quokkaHelper = "secondary quokka utilities";\n',
  });
  writeProject(projectB, {
    'README.md': '# Beta\n\nOnly project B mentions zanzibar here.\n',
  });
  const roots = new Map<string, string>([['proj-a', projectA], ['proj-b', projectB]]);
  const index = createKnowledgeIndex({
    dataRoot: join(dir, 'data'),
    projectRoot: (id) => roots.get(id),
  });
  index.sync('proj-a');
  index.sync('proj-b');
  const store = openStore(join(dir, 'store.db'));
  const tokenFile = join(dir, 'api-token');
  const server = createApiServer({
    store,
    tokenFile,
    ...(opts.withSeam === false ? {} : { knowledge: index }),
  });
  const { port } = await server.listen();
  const token = requireBearerToken(tokenFile);
  return {
    dir, projectA, projectB, store, index, server, port, token,
    cleanup() {
      index.close();
      store.close();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

async function teardown(f: Fixture): Promise<void> {
  await f.server.close();
  f.cleanup();
}

function resultsOf(res: Resp): Array<Record<string, unknown>> {
  return (res.json.results ?? []) as Array<Record<string, unknown>>;
}

test('search returns contract-shaped project rows (scenario: Results carry the contract shape)', async () => {
  const f = await setup();
  try {
    const res = await request(f.port, 'GET', '/v1/projects/proj-a/knowledge/search?q=quokka', { token: f.token });
    assert.equal(res.status, 200, res.body);
    assert.equal(res.json.projectId, 'proj-a');
    const rows = resultsOf(res);
    assert.ok(rows.length >= 2, res.body);
    for (const row of rows) {
      assert.equal(typeof row.path, 'string');
      assert.ok(['doc', 'spec', 'adr', 'task', 'code'].includes(row.kind as string), JSON.stringify(row));
      assert.equal(typeof row.snippet, 'string');
      assert.equal(typeof row.score, 'number');
    }
    const byPath = new Map(rows.map((r) => [r.path, r]));
    assert.equal(byPath.get('README.md')?.kind, 'doc');
    assert.equal(byPath.get('src/router.ts')?.kind, 'code');
    // Descending score order.
    const scores = rows.map((r) => r.score as number);
    assert.deepEqual(scores, [...scores].sort((a, b) => b - a));
  } finally { await teardown(f); }
});

test('limit bounds the result count (scenario: Limit bounds the result count)', async () => {
  const f = await setup();
  try {
    const res = await request(f.port, 'GET', '/v1/projects/proj-a/knowledge/search?q=quokka&limit=1', { token: f.token });
    assert.equal(res.status, 200, res.body);
    const rows = resultsOf(res);
    assert.equal(rows.length, 1, res.body);
    // The single row is the top-scored one.
    const all = await request(f.port, 'GET', '/v1/projects/proj-a/knowledge/search?q=quokka', { token: f.token });
    const top = resultsOf(all)[0];
    assert.equal(rows[0]?.path, top?.path);
    assert.equal(rows[0]?.score, top?.score);
  } finally { await teardown(f); }
});

test('rows/total agree with limit and offset paging (web-ui-consistency 3.15, UF-05)', async () => {
  const f = await setup();
  try {
    const all = await request(f.port, 'GET', '/v1/projects/proj-a/knowledge/search?q=quokka', { token: f.token });
    assert.equal(all.status, 200, all.body);
    const allRows = resultsOf(all);
    assert.ok(allRows.length >= 2, all.body);
    // The `{rows, total}` contract rides alongside `results`.
    const contractRows = all.json.rows as Array<Record<string, unknown>>;
    assert.equal(contractRows.length, allRows.length);
    assert.equal(all.json.total, allRows.length);
    assert.deepEqual(
      contractRows.map((r) => r.path),
      allRows.map((r) => r.path),
    );
    // Second page of 1 starts at the second-ranked hit.
    const second = await request(f.port, 'GET', '/v1/projects/proj-a/knowledge/search?q=quokka&limit=1&offset=1', { token: f.token });
    assert.equal(second.status, 200, second.body);
    assert.equal((second.json.rows as Array<Record<string, unknown>>).length, 1);
    assert.equal((second.json.rows as Array<Record<string, unknown>>)[0]?.path, allRows[1]?.path);
    assert.equal(second.json.total, allRows.length);
    // Past the end: empty rows, true total, never an error.
    const pastEnd = await request(f.port, 'GET', '/v1/projects/proj-a/knowledge/search?q=quokka&offset=999', { token: f.token });
    assert.equal(pastEnd.status, 200, pastEnd.body);
    assert.deepEqual(pastEnd.json.rows, []);
    assert.equal(pastEnd.json.total, allRows.length);
    // Malformed offset is refused in the error envelope, like limit.
    const badOffset = await request(f.port, 'GET', '/v1/projects/proj-a/knowledge/search?q=quokka&offset=-1', { token: f.token });
    assert.equal(badOffset.status, 400, badOffset.body);
    const badOffsetText = await request(f.port, 'GET', '/v1/projects/proj-a/knowledge/search?q=quokka&offset=abc', { token: f.token });
    assert.equal(badOffsetText.status, 400, badOffsetText.body);
    // Kind filter composes: total counts the filtered set only.
    const docs = await request(f.port, 'GET', '/v1/projects/proj-a/knowledge/search?q=quokka&kind=doc', { token: f.token });
    assert.equal(docs.status, 200, docs.body);
    const docRows = docs.json.rows as Array<Record<string, unknown>>;
    assert.ok(docRows.every((r) => r.kind === 'doc'), docs.body);
    assert.equal(docs.json.total, docRows.length);
  } finally { await teardown(f); }
});

test('no match returns an empty list (scenario: No match returns an empty list)', async () => {
  const f = await setup();
  try {
    const res = await request(f.port, 'GET', '/v1/projects/proj-a/knowledge/search?q=nonexistenttermzz', { token: f.token });
    assert.equal(res.status, 200, res.body);
    assert.deepEqual(resultsOf(res), []);
  } finally { await teardown(f); }
});

test('search does not leak another project (scenario: MCP search does not leak another project)', async () => {
  const f = await setup();
  try {
    // 'zanzibar' exists only in project B; searching project A for it is empty.
    const res = await request(f.port, 'GET', '/v1/projects/proj-a/knowledge/search?q=zanzibar', { token: f.token });
    assert.equal(res.status, 200, res.body);
    assert.deepEqual(resultsOf(res), []);
    const other = await request(f.port, 'GET', '/v1/projects/proj-b/knowledge/search?q=zanzibar', { token: f.token });
    assert.equal(other.status, 200, other.body);
    assert.ok(resultsOf(other).length >= 1, other.body);
  } finally { await teardown(f); }
});

test('missing q is a bad request and invalid kind is refused', async () => {
  const f = await setup();
  try {
    const missing = await request(f.port, 'GET', '/v1/projects/proj-a/knowledge/search', { token: f.token });
    assert.equal(missing.status, 400, missing.body);
    const badKind = await request(f.port, 'GET', '/v1/projects/proj-a/knowledge/search?q=quokka&kind=banana', { token: f.token });
    assert.equal(badKind.status, 400, badKind.body);
    const badLimit = await request(f.port, 'GET', '/v1/projects/proj-a/knowledge/search?q=quokka&limit=abc', { token: f.token });
    assert.equal(badLimit.status, 400, badLimit.body);
  } finally { await teardown(f); }
});

test('kind filter narrows to one kind', async () => {
  const f = await setup();
  try {
    const docs = await request(f.port, 'GET', '/v1/projects/proj-a/knowledge/search?q=quokka&kind=doc', { token: f.token });
    assert.equal(docs.status, 200, docs.body);
    const rows = resultsOf(docs);
    assert.ok(rows.length >= 1, docs.body);
    assert.ok(rows.every((r) => r.kind === 'doc'), docs.body);
    const code = await request(f.port, 'GET', '/v1/projects/proj-a/knowledge/search?q=quokka&kind=code', { token: f.token });
    assert.equal(code.status, 200, code.body);
    assert.ok(resultsOf(code).every((r) => r.kind === 'code'), code.body);
  } finally { await teardown(f); }
});

test('result payload carries a data label (scenario: Result payload carries a data label)', async () => {
  const f = await setup();
  try {
    const res = await request(f.port, 'GET', '/v1/projects/proj-a/knowledge/search?q=quokka', { token: f.token });
    assert.equal(res.status, 200, res.body);
    assert.equal(res.json.source, 'data');
  } finally { await teardown(f); }
});

test('caller without admission is denied and no content is disclosed (scenario: Caller without read scope is denied)', async () => {
  const f = await setup();
  try {
    const noToken = await request(f.port, 'GET', '/v1/projects/proj-a/knowledge/search?q=quokka');
    assert.equal(noToken.status, 401, noToken.body);
    assert.ok(!noToken.body.includes('quokka'), noToken.body);
    assert.ok(!noToken.body.includes('README'), noToken.body);
    const wrong = await request(f.port, 'GET', '/v1/projects/proj-a/knowledge/search?q=quokka', { token: 'not-the-token' });
    assert.equal(wrong.status, 401, wrong.body);
    assert.ok(!wrong.body.includes('quokka'), wrong.body);
  } finally { await teardown(f); }
});

test('caller with read scope is admitted (scenario: Caller with read scope is admitted)', async () => {
  const f = await setup();
  try {
    const res = await request(f.port, 'GET', '/v1/projects/proj-a/knowledge/search?q=quokka', { token: f.token });
    assert.equal(res.status, 200, res.body);
    assert.ok(resultsOf(res).length >= 1, res.body);
  } finally { await teardown(f); }
});

test('unwired knowledge seam answers 501 not-implemented', async () => {
  const f = await setup({ withSeam: false });
  try {
    const res = await request(f.port, 'GET', '/v1/projects/proj-a/knowledge/search?q=quokka', { token: f.token });
    assert.equal(res.status, 501, res.body);
  } finally { await teardown(f); }
});

test('a failing search seam answers 503, never a crash and never rows', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-knowledge-search-fail-'));
  const tokenFile = join(dir, 'api-token');
  const store = openStore(join(dir, 'store.db'));
  const server = createApiServer({
    store,
    tokenFile,
    knowledge: {
      search() { throw new Error('index exploded'); },
    },
  });
  const { port } = await server.listen();
  const token = requireBearerToken(tokenFile);
  try {
    const res = await request(port, 'GET', '/v1/projects/proj-a/knowledge/search?q=quokka', { token });
    assert.equal(res.status, 503, res.body);
    assert.ok(!res.body.includes('quokka'), res.body);
    assert.equal(((res.json.error ?? {}) as Record<string, unknown>).code, 'knowledge-unavailable');
  } finally {
    await server.close();
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
