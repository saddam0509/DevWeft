// R-H13: POST /v1/tasks/:id/notes + GET /v1/tasks/:id/conversation.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import http from 'node:http';
import { openStore } from '../store/index.ts';
import { createApiServer, requireBearerToken } from './index.ts';

function request(port: number, method: string, path: string, headers: Record<string, string>, body?: string, host?: string): Promise<{ status: number; json: Record<string, unknown> }> {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, method, path, headers: { host: host ?? `127.0.0.1:${port}`, ...headers } }, (res) => {
      let d = '';
      res.on('data', (c: Buffer) => { d += c.toString('utf8'); });
      res.on('end', () => { let json = {}; try { json = JSON.parse(d); } catch { /* */ } resolve({ status: res.statusCode ?? 0, json }); });
    });
    req.on('error', reject);
    req.end(body);
  });
}

async function withApi(fn: (f: { port: number; auth: Record<string, string>; store: ReturnType<typeof openStore>; server: ReturnType<typeof createApiServer> }) => Promise<void>): Promise<void> {
  const root = mkdtempSync(join(tmpdir(), 'devweft-rh13-'));
  const tokenFile = join(root, 'config', 'api-token');
  const token = requireBearerToken(tokenFile);
  const store = openStore(join(root, 'devweft.db'));
  store.addProject({ id: 'p', repositoryPath: root, targetBranch: 'main' });
  store.insertTask({ id: 'run', projectId: 'p', status: 'running' });
  store.insertTask({ id: 'fin', projectId: 'p', status: 'integrated' });
  store.insertTask({ id: 'rev', projectId: 'p', status: 'awaiting-review' });
  const server = createApiServer({ store, tokenFile, remoteAccess: { allowedHosts: ['phone.test'] } });
  const { port } = await server.listen();
  try { await fn({ port, auth: { authorization: `Bearer ${token}` }, store, server }); }
  finally { await server.close(); store.close(); rmSync(root, { recursive: true, force: true }); }
}

const post = (f: { port: number; auth: Record<string, string> }, id: string, text: unknown, extra: Record<string, string> = {}) =>
  request(f.port, 'POST', `/v1/tasks/${id}/notes`, { ...f.auth, 'content-type': 'application/json', ...extra }, JSON.stringify({ text }));

test('note: stored, cleaned, listed in the conversation as pending; errors use the envelope', async () => {
  await withApi(async (f) => {
    const ok = await post(f, 'run', '  hello\u0000\u0007 world\nline2\u001b  ');
    assert.equal(ok.status, 201);
    assert.match(String(ok.json.noteId), /^[0-9a-f]{16}$/);
    const conv = await request(f.port, 'GET', '/v1/tasks/run/conversation', f.auth);
    const entries = conv.json.rows as Array<{ kind: string; text: string; delivered?: boolean }>;
    const note = entries.find((e) => e.kind === 'note');
    assert.equal(note?.text, 'hello world\nline2');
    assert.equal(note?.delivered, false);
    f.store.appendEvent({ projectId: 'p', taskId: 'run', kind: 'operator-note-delivered', actor: 'controller', payload: { noteId: ok.json.noteId, attemptId: 'run-1' } });
    const after = (await request(f.port, 'GET', '/v1/tasks/run/conversation', f.auth)).json.rows as Array<{ kind: string; delivered?: boolean }>;
    assert.equal(after.find((e) => e.kind === 'note')?.delivered, true);

    assert.equal((await post(f, 'run', '   \u0000 ')).status, 400);
    assert.equal((await post(f, 'run', 'x'.repeat(2001))).status, 400);
    assert.equal((await post(f, 'run', 42)).status, 400);
    assert.equal((await post(f, 'run', 'x'.repeat(2000))).status, 201);
    assert.equal((await post(f, 'nope', 'hi')).status, 404);
    const term = await post(f, 'fin', 'hi');
    assert.equal(term.status, 409);
    assert.equal((term.json.error as { code: string }).code, 'task-terminal');
    // R-K16 F4: no worker runs again once review starts, so a note could never be delivered.
    assert.equal((await post(f, 'rev', 'hi')).status, 409);
    assert.equal((await request(f.port, 'GET', '/v1/tasks/nope/conversation', f.auth)).status, 404);
  });
});

test('note security: read-scope remote session refused, cross-origin refused, no write on refusal', async () => {
  await withApi(async (f) => {
    // Cross-origin with a valid bearer.
    const evil = await post(f, 'run', 'hi', { origin: 'http://evil.example' });
    assert.equal(evil.status, 403);
    assert.equal((evil.json.error as { code: string }).code, 'bad-origin');
    // No credentials at all.
    assert.equal((await request(f.port, 'POST', '/v1/tasks/run/notes', { 'content-type': 'application/json' }, '{"text":"hi"}')).status, 401);
    // Read-only remote session (paired) cannot write notes.
    const pairing = await request(f.port, 'POST', '/v1/remote/pairing', f.auth, '{}');
    const cookie = await new Promise<string>((resolve, reject) => {
      const req = http.request({ host: '127.0.0.1', port: f.port, method: 'POST', path: '/v1/remote/pair', headers: { host: 'phone.test', origin: 'https://phone.test', 'content-type': 'application/json' } }, (res) => {
        res.resume();
        resolve(/__Host-dw_remote=([^;]+)/.exec(String(res.headers['set-cookie'] ?? ''))?.[1] ?? '');
      });
      req.on('error', reject);
      req.end(JSON.stringify({ code: pairing.json.code }));
    });
    assert.ok(cookie);
    // ADR-046: a session paired before phone-control keeps read/approve only.
    const idHash = createHash('sha256').update(cookie).digest('hex');
    const paired = f.store.getRemoteSession(idHash);
    assert.ok(paired);
    f.store.addRemoteSession(idHash, { expiresAt: paired.expiresAt, scopes: ['read', 'approve'] });
    const remote = await request(f.port, 'POST', '/v1/tasks/run/notes', { origin: 'https://phone.test', cookie: `__Host-dw_remote=${cookie}`, 'content-type': 'application/json' }, '{"text":"hi"}', 'phone.test');
    assert.equal(remote.status, 403);
    assert.equal((remote.json.error as { code: string }).code, 'insufficient-scope');
    assert.equal(f.store.listEvents().filter((e) => e.kind === 'operator-note').length, 0);
    // A freshly paired (operate) session may write.
    f.store.addRemoteSession(idHash, { expiresAt: paired.expiresAt, scopes: paired.scopes });
    const operate = await request(f.port, 'POST', '/v1/tasks/run/notes', { origin: 'https://phone.test', cookie: `__Host-dw_remote=${cookie}`, 'content-type': 'application/json' }, '{"text":"hi"}', 'phone.test');
    assert.equal(operate.status, 201);
  });
});

test('note security: UI cookie session needs its own Origin', async () => {
  await withApi(async (f) => {
    const oneTime = f.server.mintUiBootstrapToken();
    const boot = await new Promise<string>((resolve, reject) => {
      http.get({ host: '127.0.0.1', port: f.port, path: `/ui?t=${oneTime}`, headers: { host: `127.0.0.1:${f.port}` } }, (res) => {
        res.resume(); resolve(/dw_session(?:_\d+)?=([^;]+)/.exec(String(res.headers['set-cookie'] ?? ''))?.[1] ?? '');
      }).on('error', reject);
    });
    const h = { cookie: `dw_session=${boot}`, 'content-type': 'application/json' };
    const noOrigin = await request(f.port, 'POST', '/v1/tasks/run/notes', h, '{"text":"hi"}');
    assert.equal(noOrigin.status, 403);
    assert.equal((noOrigin.json.error as { code: string }).code, 'ui-origin-required');
    const own = await request(f.port, 'POST', '/v1/tasks/run/notes', { ...h, origin: `http://127.0.0.1:${f.port}` }, '{"text":"hi"}');
    assert.equal(own.status, 201);
    assert.equal(f.store.listEvents().find((e) => e.kind === 'operator-note')?.actor, 'ui');
  });
});

test('conversation output passes through the redactor', async () => {
  await withApi(async (f) => {
    assert.equal((await post(f, 'run', 'use key sk-abcdefghijklmnop1234 now')).status, 201);
    const text = ((await request(f.port, 'GET', '/v1/tasks/run/conversation', f.auth)).json.rows as Array<{ text: string }>)[0]?.text ?? '';
    assert.ok(!text.includes('sk-abcdefghijklmnop1234'), text);
  });
});
