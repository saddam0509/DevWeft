// live-agent-sessions integration: the real tmux adapter on a private socket,
// with `bash` and `cat` as the "agent", driven through the HTTP API including
// the SSE screen stream. Skipped when tmux is not installed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import http from 'node:http';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import { createApiServer, requireBearerToken } from '../api/index.ts';
import { createSessionService, createTmuxSessionHost, readTaskTranscript, tmuxSocketName } from './index.ts';

let hasTmux = true;
try { execFileSync('tmux', ['-V'], { stdio: 'ignore' }); } catch { hasTmux = false; }

function request(port: number, method: string, path: string, headers: Record<string, string>, body?: unknown): Promise<{ status: number; json: Record<string, unknown> }> {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, method, path, headers: { host: `127.0.0.1:${port}`, 'content-type': 'application/json', ...headers } }, (res) => {
      let d = '';
      res.on('data', (c: Buffer) => { d += c.toString('utf8'); });
      res.on('end', () => { let json = {}; try { json = JSON.parse(d); } catch { /* */ } resolve({ status: res.statusCode ?? 0, json }); });
    });
    req.on('error', reject);
    req.end(body === undefined ? undefined : JSON.stringify(body));
  });
}

async function waitFor(fn: () => Promise<boolean>, ms = 4000): Promise<void> {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await fn()) return;
    await new Promise((r) => setTimeout(r, 50));
  }
  assert.fail('timed out');
}

test('real tmux: create → send → capture → resize → SSE stream → exit → revive → kill', { skip: !hasTmux && 'tmux not installed' }, async () => {
  const root = mkdtempSync(join(tmpdir(), 'devweft-tmux-'));
  const home = join(root, 'home');
  const repo = join(root, 'repo');
  mkdirSync(repo);
  const tokenFile = join(root, 'config', 'api-token');
  const token = requireBearerToken(tokenFile);
  const store = openStore(join(root, 'devweft.db'));
  store.addProject({ id: 'p', repositoryPath: repo, targetBranch: 'main' });
  const service = createSessionService({
    store,
    host: createTmuxSessionHost({ home }),
    projectRoot: (id) => store.getProject(id)?.repositoryPath ?? undefined,
    resolveCommand: () => null,
    streamPollMs: 50,
    // `bash` is the agent; its "resume" is `cat` so revive is observable.
    resolveArgv: (_id, o) => (o.resume ? ['cat'] : ['bash', '--norc', '--noprofile', '-i']),
  });
  const server = createApiServer({
    store, tokenFile,
    sessions: { service, listClis: async () => [], transcript: (t, o) => readTaskTranscript(join(root, 'logs'), t, o) },
  });
  const { port } = await server.listen();
  const auth = { authorization: `Bearer ${token}` };
  try {
    const created = await request(port, 'POST', '/v1/sessions', auth, { projectId: 'p', agentId: 'shell', cols: 80, rows: 20 });
    assert.equal(created.status, 201, JSON.stringify(created.json));
    const id = (created.json.session as { id: string }).id;
    assert.match(id, /^dw-[0-9a-f]{10}$/);

    // SSE: subscribe before typing; a frame with our output must arrive.
    const frames: string[] = [];
    const sse = http.request({ host: '127.0.0.1', port, path: `/v1/sessions/${id}/stream`, headers: { host: `127.0.0.1:${port}`, ...auth } });
    sse.on('response', (res) => { res.on('data', (c: Buffer) => frames.push(c.toString('utf8'))); });
    sse.end();

    assert.equal((await request(port, 'POST', `/v1/sessions/${id}/input`, auth, { text: 'echo dw-$((40+2))', keys: ['Enter'] })).status, 200);
    await waitFor(async () => String((await request(port, 'GET', `/v1/sessions/${id}/screen?ansi=0`, auth)).json.screen).includes('dw-42'));
    await waitFor(async () => frames.join('').includes('dw-42'));
    assert.match(frames.join(''), /event: frame\ndata: \{"screen":/);
    sse.destroy();

    // A lone or trailing ';' is typed text, not a tmux command separator.
    for (const text of ['echo a', ';', ' echo b;', '\n']) await request(port, 'POST', `/v1/sessions/${id}/input`, auth, { text });
    await waitFor(async () => String((await request(port, 'GET', `/v1/sessions/${id}/screen?ansi=0`, auth)).json.screen).includes('echo a; echo b;'));
    assert.equal((await request(port, 'POST', `/v1/sessions/${id}/resize`, auth, { cols: 100, rows: 30 })).status, 200);
    const sock = tmuxSocketName(home);
    assert.equal(execFileSync('tmux', ['-L', sock, 'display', '-p', '-t', `=${id}:`, '#{window_width}x#{window_height}'], { encoding: 'utf8' }).trim(), '100x30');
    assert.equal((await request(port, 'POST', `/v1/sessions/${id}/input`, auth, { keys: ['rm -rf /'] })).status, 400);

    // The agent exits with a code: the pane stays, the record reports it.
    await request(port, 'POST', `/v1/sessions/${id}/input`, auth, { text: 'exit 7\n' });
    await waitFor(async () => (await request(port, 'GET', `/v1/sessions/${id}`, auth)).json.session !== undefined
      && ((await request(port, 'GET', `/v1/sessions/${id}`, auth)).json.session as { status: string }).status === 'exited');
    assert.equal(((await request(port, 'GET', `/v1/sessions/${id}`, auth)).json.session as { exitCode: number }).exitCode, 7);
    assert.equal((await request(port, 'POST', `/v1/sessions/${id}/input`, auth, { text: 'x' })).status, 409);

    // Revive runs the resume argv in a new window of the same session.
    const revived = await request(port, 'POST', `/v1/sessions/${id}/revive`, auth, {});
    assert.equal((revived.json.session as { status: string }).status, 'running');
    await request(port, 'POST', `/v1/sessions/${id}/input`, auth, { text: 'ping-cat\n' });
    await waitFor(async () => (String((await request(port, 'GET', `/v1/sessions/${id}/screen?ansi=0`, auth)).json.screen).match(/ping-cat/g) ?? []).length >= 2);

    const list = await request(port, 'GET', '/v1/sessions?project=p', auth);
    assert.equal((list.json.sessions as unknown[]).length, 1);
    assert.equal(list.json.available, true);
    assert.equal(((await request(port, 'POST', `/v1/sessions/${id}/kill`, auth, {})).json.session as { status: string }).status, 'killed');
    assert.ok(store.listEvents({}).some((e) => e.kind === 'session-killed'), 'session events ride the global event log');
    assert.equal((await request(port, 'GET', '/v1/sessions/dw-nothere1', auth)).status, 404);
    assert.equal((await request(port, 'GET', '/v1/sessions', {})).status, 401);
  } finally {
    await server.close();
    store.close();
    try { execFileSync('tmux', ['-L', tmuxSocketName(home), 'kill-server'], { stdio: 'ignore' }); } catch { /* already gone */ }
    rmSync(root, { recursive: true, force: true });
  }
});
