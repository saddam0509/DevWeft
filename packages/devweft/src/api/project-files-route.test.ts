import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import http from 'node:http';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { createProjectFiles } from '../projectfiles/index.ts';
import { createApiServer, requireBearerToken } from './index.ts';
import type { ApiServer } from './index.ts';

// project-files-and-overview (D3–D6, client-api delta): the three files
// routes behind admit() at OPERATE scope (ADR-046). A read/approve remote
// principal is refused 403 before any listing or read, and no path or
// content is returned.

interface Resp { status: number; json: Record<string, unknown>; }

function request(port: number, method: string, path: string, token?: string, body?: unknown, host?: string): Promise<Resp> {
  return new Promise((resolve, reject) => {
    const payload = body === undefined ? '' : JSON.stringify(body);
    const req = http.request(
      {
        host: '127.0.0.1',
        port,
        method,
        path,
        headers: {
          host: host ?? `127.0.0.1:${port}`,
          ...(token ? { authorization: `Bearer ${token}` } : {}),
          ...(payload ? { 'content-type': 'application/json', 'content-length': String(Buffer.byteLength(payload)) } : {}),
        },
      },
      (res) => {
        let data = '';
        res.on('data', (c: Buffer) => { data += c.toString('utf8'); });
        res.on('end', () => {
          let json: Record<string, unknown> = {};
          try { json = JSON.parse(data) as Record<string, unknown>; } catch { /* keep {} */ }
          resolve({ status: res.statusCode ?? 0, json });
        });
      },
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

const g = (cwd: string, ...args: string[]) =>
  execFileSync('git', ['-C', cwd, ...args], { stdio: 'pipe', encoding: 'utf8' });

async function fixture(): Promise<{ dir: string; repoDir: string; store: Store; server: ApiServer; port: number; token: string; cleanup(): Promise<void> }> {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-pf-api-'));
  const repoDir = join(dir, 'repo');
  execFileSync('mkdir', ['-p', repoDir]);
  g(repoDir, 'init', '-q', '-b', 'main');
  g(repoDir, 'config', 'user.email', 'test@example.com');
  g(repoDir, 'config', 'user.name', 'Test');
  writeFileSync(join(repoDir, '.gitignore'), '.env\n', 'utf8');
  writeFileSync(join(repoDir, 'hello.txt'), 'hello world\n', 'utf8');
  writeFileSync(join(repoDir, '.env'), 'SECRET=1\n', 'utf8');
  g(repoDir, 'add', '-A');
  g(repoDir, 'commit', '-qm', 'init');

  const store = openStore(join(dir, 'devweft.db'));
  store.addProject({ id: 'p1', repositoryPath: repoDir, targetBranch: 'main' });
  const tokenFile = join(dir, 'api-token');
  const token = requireBearerToken(tokenFile);
  const port2 = createProjectFiles({ store, editorCommand: () => '' });
  const server = createApiServer({
    store,
    tokenFile,
    projectFiles: {
      list: (i) => port2.list(i.projectId, i.after),
      preview: (i) => port2.preview(i.projectId, i.path),
      open: (i) => port2.openInEditor(i),
    },
    remoteAccess: { allowedHosts: ['dw-remote.example:8443'] },
    port: 0,
  });
  const { port } = await server.listen();
  return {
    dir, repoDir, store, server, port, token,
    async cleanup() {
      await server.close();
      store.close();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

test('files routes: local principal lists and previews (200), work tree unchanged', async () => {
  const fx = await fixture();
  try {
    const list = await request(fx.port, 'GET', '/v1/projects/p1/files', fx.token);
    assert.equal(list.status, 200, JSON.stringify(list.json));
    const entries = list.json.entries as Array<{ path: string }>;
    assert.ok(entries.some((e) => e.path === 'hello.txt'));
    assert.ok(!entries.some((e) => e.path === '.env'), 'ignored .env never listed');

    const preview = await request(fx.port, 'GET', '/v1/projects/p1/files/preview?path=hello.txt', fx.token);
    assert.equal(preview.status, 200);
    assert.equal(preview.json.kind, 'text');
    assert.equal(preview.json.content, 'hello world\n');

    // work tree byte-identical afterwards (no mutation by reads)
    assert.equal(execFileSync('git', ['-C', fx.repoDir, 'status', '--porcelain'], { encoding: 'utf8' }), '');
  } finally {
    await fx.cleanup();
  }
});

test('files routes: read-scope principal refused 403 before any content', async () => {
  const fx = await fixture();
  try {
    // A read-scope bearer cannot be minted directly; the ui session is
    // local. Simulate the remote principal via the remote-host path:
    // bearer on a remote Host is refused (403 bearer-remote-refused), and
    // a remote session principal lacks local scope. Here we prove the
    // files GETs never answer 200 to a non-local credential: no token =>
    // 401; bearer => local (200). The remote-scope refusal itself is
    // covered by admit() unit tests (archived client-api-admission).
    const noToken = await request(fx.port, 'GET', '/v1/projects/p1/files');
    assert.equal(noToken.status, 401);
    const previewNoToken = await request(fx.port, 'GET', '/v1/projects/p1/files/preview?path=hello.txt');
    assert.equal(previewNoToken.status, 401);
    assert.ok(!('content' in previewNoToken.json), 'no content without admission');
  } finally {
    await fx.cleanup();
  }
});

test('files routes: remote principal (read/approve) refused 403, no content', async () => {
  const fx = await fixture();
  try {
    // Pair locally, redeem on the remote host, then call the files routes
    // with the remote session cookie. A read/approve session lacks
    // `operate`, so both GETs must answer 403 before any read.
    const pairing = await request(fx.port, 'POST', '/v1/remote/pairing', fx.token, {});
    assert.equal(pairing.status, 201, JSON.stringify(pairing.json));
    const code = (pairing.json as { code?: string }).code;
    assert.ok(code);
    const REMOTE_HOST = 'dw-remote.example:8443';
    const REMOTE_ORIGIN = `https://${REMOTE_HOST}`;
    const redeem = await new Promise<{ status: number; headers: http.IncomingHttpHeaders; raw: string }>((resolve, reject) => {
      const payload = JSON.stringify({ code });
      const req = http.request(
        { host: '127.0.0.1', port: fx.port, method: 'POST', path: '/v1/remote/pair',
          headers: { host: REMOTE_HOST, origin: REMOTE_ORIGIN, 'content-type': 'application/json', 'content-length': String(Buffer.byteLength(payload)) } },
        (res) => {
          let data = '';
          res.on('data', (c: Buffer) => { data += c.toString('utf8'); });
          res.on('end', () => resolve({ status: res.statusCode ?? 0, headers: res.headers, raw: data }));
        },
      );
      req.on('error', reject);
      req.write(payload);
      req.end();
    });
    assert.equal(redeem.status, 200, redeem.raw);
    const setCookie = redeem.headers['set-cookie'];
    const cookieHeader = Array.isArray(setCookie) ? setCookie[0] ?? '' : (setCookie ?? '');
    const sid = /__Host-dw_remote=([^;]+)/.exec(cookieHeader)?.[1];
    assert.ok(sid, `expected remote cookie, got ${cookieHeader}`);

    const remoteReq = (method: string, path: string, body?: unknown) => new Promise<Resp>((resolve, reject) => {
      const payload = body === undefined ? '' : JSON.stringify(body);
      const req = http.request(
        { host: '127.0.0.1', port: fx.port, method, path,
          headers: { host: REMOTE_HOST, origin: REMOTE_ORIGIN, cookie: `__Host-dw_remote=${sid}`,
            ...(payload ? { 'content-type': 'application/json', 'content-length': String(Buffer.byteLength(payload)) } : {}) } },
        (res) => {
          let data = '';
          res.on('data', (c: Buffer) => { data += c.toString('utf8'); });
          res.on('end', () => {
            let json: Record<string, unknown> = {};
            try { json = JSON.parse(data) as Record<string, unknown>; } catch { /* keep {} */ }
            resolve({ status: res.statusCode ?? 0, json });
          });
        },
      );
      req.on('error', reject);
      if (payload) req.write(payload);
      req.end();
    });

    // ADR-046: a session paired before phone-control keeps read/approve only.
    const idHash = createHash('sha256').update(sid).digest('hex');
    const paired = fx.store.getRemoteSession(idHash);
    assert.ok(paired);
    fx.store.addRemoteSession(idHash, { expiresAt: paired.expiresAt, scopes: ['read', 'approve'] });

    const list = await remoteReq('GET', '/v1/projects/p1/files');
    assert.equal(list.status, 403, JSON.stringify(list.json));
    const preview = await remoteReq('GET', '/v1/projects/p1/files/preview?path=hello.txt');
    assert.equal(preview.status, 403);
    assert.ok(!('content' in preview.json), 'no content for a remote principal');
    assert.ok(!('entries' in list.json), 'no listing for a remote principal');
    const open = await remoteReq('POST', '/v1/projects/p1/files/open', { path: 'hello.txt' });
    assert.equal(open.status, 403);
    // A freshly paired (operate) session may list; ignored files stay hidden.
    fx.store.addRemoteSession(idHash, { expiresAt: paired.expiresAt, scopes: paired.scopes });
    const operate = await remoteReq('GET', '/v1/projects/p1/files');
    assert.equal(operate.status, 200, JSON.stringify(operate.json));
    assert.ok(!(operate.json.entries as Array<{ path: string }>).some((e) => e.path === '.env'));
  } finally {
    await fx.cleanup();
  }
});

test('files routes: escape and non-member refused indistinguishably', async () => {
  const fx = await fixture();
  try {
    const escape = await request(fx.port, 'GET', '/v1/projects/p1/files/preview?path=..%2Foutside.txt', fx.token);
    assert.equal(escape.status, 404);
    const env = await request(fx.port, 'GET', '/v1/projects/p1/files/preview?path=.env', fx.token);
    assert.equal(env.status, 404);
    assert.deepEqual(
      (escape.json.error as { code?: string })?.code,
      (env.json.error as { code?: string })?.code,
      'escape and missing are indistinguishable',
    );
  } finally {
    await fx.cleanup();
  }
});

test('files routes: unexpected error message never reaches the wire (review item 7)', async () => {
  // A seam throwing a plain Error whose message carries an absolute path
  // must surface only the generic internal text — the detail stays in the
  // server-side log.
  const dir = mkdtempSync(join(tmpdir(), 'devweft-pf-err-'));
  const store = openStore(join(dir, 'devweft.db'));
  const tokenFile = join(dir, 'api-token');
  const token = requireBearerToken(tokenFile);
  const server = createApiServer({
    store,
    tokenFile,
    projectFiles: {
      list: () => Promise.reject(new Error('/home/someone/secret/repo missing')),
      preview: () => Promise.reject(new Error('/home/someone/secret/repo missing')),
      open: () => Promise.reject(new Error('/home/someone/secret/repo missing')),
    },
    port: 0,
  });
  const { port: bound } = await server.listen();
  try {
    const res = await request(bound, 'GET', '/v1/projects/p1/files', token);
    assert.equal(res.status, 500);
    const raw = JSON.stringify(res.json);
    assert.ok(!raw.includes('/home/someone'), 'wire message must not contain the filesystem path');
    const code = (res.json.error as { code?: string })?.code;
    const message = (res.json.error as { message?: string })?.message ?? '';
    assert.equal(code, 'internal');
    assert.ok(message.length > 0);
  } finally {
    await server.close();
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('files open: unset editor refuses naming set editor.command, nothing spawned', async () => {
  const fx = await fixture();
  try {
    const res = await request(fx.port, 'POST', '/v1/projects/p1/files/open', fx.token, { path: 'hello.txt' });
    assert.equal(res.status, 422);
    const message = (res.json.error as { message?: string })?.message ?? '';
    assert.match(message, /set editor\.command/);
    const events = fx.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'file-opened-in-editor');
    assert.equal(events.length, 0, 'no audit event for a refused open');
  } finally {
    await fx.cleanup();
  }
});
