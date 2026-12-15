// Task-template read routes (M11-04, DW-009/DW-024; ADR-018):
// admitted read-scoped callers list and fetch the bundled catalogue;
// unadmitted callers are refused before any catalogue bytes; an
// unwired seam answers 501; an unknown id answers 404. Same harness
// shape as catalogue-routes.test.ts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import http from 'node:http';
import { openStore } from '../store/index.ts';
import { getTemplate, listTemplates } from '../task-templates/index.ts';
import { createApiServer, requireBearerToken } from './index.ts';
import type { ApiServer, TaskTemplatesSeam } from './index.ts';

interface Resp { status: number; body: string }

function request(port: number, method: string, path: string, token?: string): Promise<Resp> {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        host: '127.0.0.1', port, method, path,
        headers: {
          host: `127.0.0.1:${port}`,
          ...(token !== undefined ? { authorization: `Bearer ${token}` } : {}),
        },
      },
      (res) => {
        let data = '';
        res.on('data', (c: Buffer) => { data += c.toString('utf8'); });
        res.on('end', () => resolve({ status: res.statusCode ?? 0, body: data }));
      },
    );
    req.on('error', reject);
    req.end();
  });
}

async function withServer(
  fn: (ctx: { port: number; token: string }) => Promise<void>,
  seam?: TaskTemplatesSeam,
): Promise<void> {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-api-templates-'));
  const tokenFile = join(dir, 'config', 'api-token');
  const token = requireBearerToken(tokenFile);
  const store = openStore(join(dir, 'devweft.db'));
  const server: ApiServer = createApiServer({
    store,
    tokenFile,
    ...(seam !== undefined ? { taskTemplates: seam } : {}),
  });
  const { port } = await server.listen();
  try {
    await fn({ port, token });
  } finally {
    await server.close();
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
}

const bundledSeam: TaskTemplatesSeam = {
  list: () => listTemplates(),
  get: (id: string) => getTemplate(id),
};

test('GET /v1/task-templates lists the bundled catalogue for an admitted caller (scenario: Admitted read lists templates)', async () => {
  await withServer(async ({ port, token }) => {
    const res = await request(port, 'GET', '/v1/task-templates', token);
    assert.equal(res.status, 200);
    const parsed = JSON.parse(res.body) as { rows: Array<{ id: string; title: string; description: string; objective: string; acceptanceCriteria: string }>; total: number };
    assert.equal(parsed.rows.length, 4);
    assert.equal(parsed.total, 4);
    const ids = parsed.rows.map((t) => t.id);
    assert.deepEqual(ids, ['bugfix', 'feature', 'docs', 'investigate']);
    for (const t of parsed.rows) {
      assert.ok(t.title.length > 0, `${t.id} title`);
      assert.ok(t.description.length > 0, `${t.id} description`);
      assert.ok(t.objective.length > 0, `${t.id} objective`);
      assert.ok(t.acceptanceCriteria.length > 0, `${t.id} acceptanceCriteria`);
    }
  }, bundledSeam);
});

test('GET /v1/task-templates?project= returns the bundled list (reserved filter)', async () => {
  await withServer(async ({ port, token }) => {
    const res = await request(port, 'GET', '/v1/task-templates?project=demo', token);
    assert.equal(res.status, 200);
    const parsed = JSON.parse(res.body) as { rows: Array<{ id: string }> };
    assert.equal(parsed.rows.length, 4);
  }, bundledSeam);
});

test('GET /v1/task-templates/:id returns one template; unknown id is a not-found envelope (scenario: Unknown template id is refused)', async () => {
  await withServer(async ({ port, token }) => {
    const ok = await request(port, 'GET', '/v1/task-templates/bugfix', token);
    assert.equal(ok.status, 200);
    const parsed = JSON.parse(ok.body) as { template: { id: string; objective: string } };
    assert.equal(parsed.template.id, 'bugfix');
    assert.ok(parsed.template.objective.length > 0);

    const missing = await request(port, 'GET', '/v1/task-templates/nope', token);
    assert.equal(missing.status, 404);
    assert.match(missing.body, /not-found/);
    assert.match(missing.body, /unknown task template/);
    assert.match(missing.body, /nope/);
  }, bundledSeam);
});

test('GET /v1/task-templates without credentials is refused before any catalogue bytes (scenario: Unadmitted read is refused)', async () => {
  await withServer(async ({ port }) => {
    const res = await request(port, 'GET', '/v1/task-templates');
    assert.equal(res.status, 401);
    assert.match(res.body, /unauthenticated/);
    assert.doesNotMatch(res.body, /bugfix/);
    assert.doesNotMatch(res.body, /templates/);
  }, bundledSeam);
});

test('GET /v1/task-templates without a wired seam answers 501 not-implemented', async () => {
  await withServer(async ({ port, token }) => {
    const res = await request(port, 'GET', '/v1/task-templates', token);
    assert.equal(res.status, 501);
    assert.match(res.body, /not-implemented/);
  });
});
