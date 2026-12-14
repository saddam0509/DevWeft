// R-N03 project-detail client (DW-014/DW-015; ADR-018/028): stubbed
// fetch pins every route, body and outcome mapping — including the
// HTTP-200 push/github refusal shapes and the onboarding 403 refusal.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  connectRemote,
  disconnectRemote,
  getRemote,
  pushProjectBranch,
  removeProject,
  runGithubOp,
  runOnboarding,
  setRemoteScopes,
} from '../src/project-detail.ts';

interface Call { path: string; method: string; body: unknown }

function stubFetch(handler: (call: Call) => { status: number; body: unknown }): { calls: Call[]; restore: () => void } {
  const calls: Call[] = [];
  const original = globalThis.fetch;
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const path = String(input);
    const method = init?.method ?? 'GET';
    const body = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
    calls.push({ path, method, body });
    const { status, body: payload } = handler({ path, method, body });
    return new Response(JSON.stringify(payload), { status, headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
  return { calls, restore: () => { globalThis.fetch = original; } };
}

const remoteBody = {
  projectId: 'alpha', url: '/tmp/opencode/bare.git', scopes: ['push-task'],
  auth: 'ssh-agent', keychainRef: null, createdAt: 1, updatedAt: 2,
};

test('getRemote returns null (not failure) on the 404 envelope', async (t) => {
  const s = stubFetch(() => ({ status: 404, body: { error: { code: 'not-found', message: 'no remote connected for project "alpha"' } } }));
  t.after(s.restore);
  const res = await getRemote('alpha');
  assert.deepEqual(res, { ok: true, value: null });
  assert.equal(s.calls[0]?.path, '/v1/remotes/alpha');
});

test('getRemote parses the confirmed remote row', async (t) => {
  const s = stubFetch(() => ({ status: 200, body: { remote: remoteBody } }));
  t.after(s.restore);
  const res = await getRemote('alpha');
  assert.equal(res.ok, true);
  if (res.ok) assert.deepEqual(res.value?.scopes, ['push-task']);
});

test('connect posts to /v1/remotes without any credential field', async (t) => {
  const s = stubFetch(() => ({ status: 201, body: { remote: remoteBody } }));
  t.after(s.restore);
  const res = await connectRemote({
    projectId: 'alpha', url: '/tmp/opencode/bare.git', scopes: ['push-task'], authMethod: 'ssh-agent',
  });
  assert.equal(res.ok, true);
  assert.equal(s.calls[0]?.path, '/v1/remotes');
  assert.equal(s.calls[0]?.method, 'POST');
  assert.deepEqual(Object.keys(s.calls[0]?.body as object).sort(), ['authMethod', 'projectId', 'scopes', 'url']);
});

test('scope change and disconnect use the commands route', async (t) => {
  const s = stubFetch(({ body }) => ({
    status: 200,
    body: (body as { command?: string })?.command === 'disconnect' ? { disconnected: true } : { remote: remoteBody },
  }));
  t.after(s.restore);
  const scopes = await setRemoteScopes('alpha', ['push-ai']);
  assert.equal(scopes.ok, true);
  assert.deepEqual(s.calls[0]?.body, { command: 'scopes', scopes: ['push-ai'] });
  const disc = await disconnectRemote('alpha');
  assert.equal(disc.ok, true);
  if (disc.ok) assert.equal(disc.value, true);
  assert.deepEqual(s.calls[1]?.body, { command: 'disconnect' });
  assert.equal(s.calls[1]?.path, '/v1/remotes/alpha/commands');
});

test('push maps the HTTP-200 refusal shape to a value, not a failure', async (t) => {
  const s = stubFetch(() => ({ status: 200, body: { ok: false, reason: 'scope-missing', attempts: 0 } }));
  t.after(s.restore);
  const res = await pushProjectBranch('alpha', '/repo', 'task/t1-x');
  assert.equal(res.ok, true);
  if (res.ok) assert.deepEqual(res.value, { ok: false, reason: 'scope-missing' });
  assert.equal(s.calls[0]?.path, '/v1/projects/alpha/push');
  assert.deepEqual(s.calls[0]?.body, { ref: 'task/t1-x', repositoryPath: '/repo' });
});

test('push surfaces the redacted failure detail shape', async (t) => {
  const s = stubFetch(() => ({ status: 200, body: { ok: false, kind: 'network', detail: 'connection refused', attempts: 1 } }));
  t.after(s.restore);
  const res = await pushProjectBranch('alpha', '/repo', 'task/t1-x');
  assert.equal(res.ok, true);
  if (res.ok) assert.deepEqual(res.value, { ok: false, kind: 'network', detail: 'connection refused' });
});

test('github open-pr returns the URL; refusal stays a value', async (t) => {
  const s = stubFetch(({ body }) => ({
    status: 200,
    body: (body as { op?: string })?.op === 'open-pr'
      ? { ok: true, url: 'https://github.test/pr/7' }
      : { ok: false, reason: 'no-remote' },
  }));
  t.after(s.restore);
  const pr = await runGithubOp('alpha', { op: 'open-pr', branch: 'task/t1-x' });
  assert.equal(pr.ok, true);
  if (pr.ok) assert.deepEqual(pr.value, { ok: true, url: 'https://github.test/pr/7' });
  assert.equal(s.calls[0]?.path, '/v1/projects/alpha/github');
  const refused = await runGithubOp('alpha', { op: 'read-issues' });
  assert.equal(refused.ok, true);
  if (refused.ok) assert.deepEqual(refused.value, { ok: false, reason: 'no-remote' });
});

test('onboarding analyse returns sync counts; issue refusal rides the envelope', async (t) => {
  const s = stubFetch(({ body }) => (body as { source?: string })?.source === 'issues'
    ? { status: 403, body: { choice: 'import', projectId: 'alpha', imported: [], tasks: [], refused: { reason: 'scope-missing' }, error: { code: 'scope-missing', message: 'issue import refused: scope-missing' } } }
    : { status: 200, body: { choice: 'analyse', projectId: 'alpha', imported: [], tasks: [], sync: { added: 3, updated: 1, removed: 0, skipped: 2 } } });
  t.after(s.restore);
  const scan = await runOnboarding('alpha', { choice: 'analyse' });
  assert.equal(scan.ok, true);
  if (scan.ok) assert.equal(scan.value.sync?.added, 3);
  const refused = await runOnboarding('alpha', { choice: 'import', source: 'issues' });
  assert.equal(refused.ok, false);
  if (!refused.ok) assert.match(refused.failure.message, /issue import refused/);
});

test('removeProject DELETEs and surfaces the 409 envelope verbatim', async (t) => {
  const s = stubFetch(({ method }) => method === 'DELETE'
    ? { status: 409, body: { error: { code: 'project-not-empty', message: 'project "alpha" still has 2 non-terminal task(s); removal refused' } } }
    : { status: 200, body: { project: { id: 'alpha' } } });
  t.after(s.restore);
  const res = await removeProject('alpha');
  assert.equal(res.ok, false);
  if (!res.ok) assert.match(res.failure.message, /non-terminal/);
  assert.equal(s.calls[0]?.method, 'DELETE');
  assert.equal(s.calls[0]?.path, '/v1/projects/alpha');
});
