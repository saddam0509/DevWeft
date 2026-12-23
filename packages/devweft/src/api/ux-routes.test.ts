// Route contracts for the UX audit changes: fs/browse, ideation/* and
// projects/:id/readiness. Seams carry business logic; unwired ⇒ 501; no token ⇒ 401.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import http from 'node:http';
import { openStore } from '../store/index.ts';
import { createApiServer, requireBearerToken } from './index.ts';
import type { ApiServer, FsBrowseSeam, IdeationSeam, ReadinessSeam } from './index.ts';

function request(port: number, method: string, path: string, token?: string, body?: unknown): Promise<{ status: number; json: Record<string, unknown> }> {
  return new Promise((resolve, reject) => {
    const payload = body === undefined ? null : JSON.stringify(body);
    const req = http.request(
      {
        host: '127.0.0.1',
        port,
        method,
        path,
        headers: {
          ...(token ? { authorization: `Bearer ${token}` } : {}),
          ...(payload !== null ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(payload) } : {}),
        },
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          resolve({ status: res.statusCode ?? 0, json: text === '' ? {} : JSON.parse(text) as Record<string, unknown> });
        });
      },
    );
    req.on('error', reject);
    if (payload !== null) req.write(payload);
    req.end();
  });
}

async function setup(seams: { fsBrowse?: FsBrowseSeam; ideation?: IdeationSeam; readiness?: ReadinessSeam } = {}): Promise<{ port: number; token: string; cleanup(): Promise<void> }> {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-ux-routes-'));
  const store = openStore(join(dir, 'devweft.db'));
  const tokenFile = join(dir, 'api-token');
  const token = requireBearerToken(tokenFile);
  const server: ApiServer = createApiServer({ store, tokenFile, ...seams });
  const { port } = await server.listen();
  return {
    port,
    token,
    async cleanup() {
      await server.close();
      store.close();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

test('GET /v1/fs/browse requires a token and returns seam data when wired', async () => {
  const seam: FsBrowseSeam = { browse: (path) => ({ path: path ?? '/home', parent: null, roots: [], entries: [], truncated: false }) };
  const f = await setup({ fsBrowse: seam });
  try {
    assert.equal((await request(f.port, 'GET', '/v1/fs/browse')).status, 401);
    const ok = await request(f.port, 'GET', '/v1/fs/browse?path=/repos', f.token);
    assert.equal(ok.status, 200);
    assert.equal(ok.json.path, '/repos');
  } finally {
    await f.cleanup();
  }
});

test('GET /v1/fs/browse answers 501 when the seam is not wired', async () => {
  const f = await setup();
  try {
    const res = await request(f.port, 'GET', '/v1/fs/browse', f.token);
    assert.equal(res.status, 501);
  } finally {
    await f.cleanup();
  }
});

test('ideation routes pass through status/body and validate message content', async () => {
  let sent: { id: string; content: string } | null = null;
  const ideation: IdeationSeam = {
    listSessions: () => ({ sessions: [{ id: 'ide_1' }] }),
    createSession: (body) => ({ status: 201, body: { session: { id: 'ide_1', model: body.model } } }),
    getSession: (id) => ({ status: 200, body: { session: { id }, messages: [] } }),
    sendMessage: async (id, content) => { sent = { id, content }; return { status: 200, body: { session: { id }, messages: [{ role: 'user', content }] } }; },
    exportBrs: (_id, slug) => ({ status: 200, body: { path: `docs/requirements/${slug}.md` } }),
    draftOpenSpec: async (_id, slug, sync) => ({ status: 200, body: { change: `openspec/changes/${slug}`, synced: sync, drafted: 'template', draftReason: 'parse: the reply is not valid JSON' } }),
    updateRoute: (id, body) => ({ status: 200, body: { session: { id, model: body.model }, messages: [] } }),
    renameSession: (id, body) => (typeof body.title === 'string' && body.title.trim() !== '' ? { status: 200, body: { session: { id, title: body.title } } } : { status: 400, body: { error: { code: 'bad-request', message: 'title' } } }),
    deleteSession: (id) => (id === 'ide_1' ? { status: 200, body: { deleted: id } } : { status: 404, body: { error: { code: 'not-found', message: 'unknown' } } }),
  };
  const f = await setup({ ideation });
  try {
    const list = await request(f.port, 'GET', '/v1/ideation/sessions', f.token);
    assert.equal(list.status, 200);
    assert.deepEqual(list.json.sessions, [{ id: 'ide_1' }]);

    const created = await request(f.port, 'POST', '/v1/ideation/sessions', f.token, { adapter: 'http-openai', model: 'm' });
    assert.equal(created.status, 201);

    const empty = await request(f.port, 'POST', '/v1/ideation/sessions/ide_1/messages', f.token, { content: '   ' });
    assert.equal(empty.status, 400);

    const msg = await request(f.port, 'POST', '/v1/ideation/sessions/ide_1/messages', f.token, { content: 'hello' });
    assert.equal(msg.status, 200);
    assert.deepEqual(sent, { id: 'ide_1', content: 'hello' });

    const exported = await request(f.port, 'POST', '/v1/ideation/sessions/ide_1/export', f.token, { slug: 'idea' });
    assert.equal(exported.status, 200);
    assert.equal(exported.json.path, 'docs/requirements/idea.md');

    const draft = await request(f.port, 'POST', '/v1/ideation/sessions/ide_1/draft-openspec', f.token, { slug: 'idea', sync: false });
    assert.equal(draft.status, 200);
    assert.equal(draft.json.synced, false);
    // draft-from-conversation: which draft was used reaches the client unchanged.
    assert.equal(draft.json.drafted, 'template');
    assert.equal(draft.json.draftReason, 'parse: the reply is not valid JSON');

    const routed = await request(f.port, 'POST', '/v1/ideation/sessions/ide_1/route', f.token, { adapter: 'http-openai', model: 'm2' });
    assert.equal(routed.status, 200);
    assert.equal((routed.json.session as { model: string }).model, 'm2');

    const titled = await request(f.port, 'POST', '/v1/ideation/sessions/ide_1/title', f.token, { title: 'Renamed' });
    assert.equal(titled.status, 200);
    assert.equal((titled.json.session as { title: string }).title, 'Renamed');
    assert.equal((await request(f.port, 'POST', '/v1/ideation/sessions/ide_1/title', f.token, { title: '' })).status, 400);
    const deleted = await request(f.port, 'DELETE', '/v1/ideation/sessions/ide_1', f.token);
    assert.equal(deleted.status, 200);
    assert.equal(deleted.json.deleted, 'ide_1');
    assert.equal((await request(f.port, 'DELETE', '/v1/ideation/sessions/ide_x', f.token)).status, 404);
    assert.equal((await request(f.port, 'DELETE', '/v1/ideation/sessions/ide_1')).status, 401);
  } finally {
    await f.cleanup();
  }
});

test('GET /v1/projects/:id/readiness returns the seam outcome', async () => {
  const readiness: ReadinessSeam = {
    get: (id) => (id === 'p1' ? { status: 200, body: { projectId: id, ready: false, autoDeploy: false } } : { status: 404, body: { error: { code: 'not-found', message: 'unknown project' } } }),
  };
  const f = await setup({ readiness });
  try {
    const ok = await request(f.port, 'GET', '/v1/projects/p1/readiness', f.token);
    assert.equal(ok.status, 200);
    assert.equal(ok.json.autoDeploy, false);
    const missing = await request(f.port, 'GET', '/v1/projects/nope/readiness', f.token);
    assert.equal(missing.status, 404);
  } finally {
    await f.cleanup();
  }
});
