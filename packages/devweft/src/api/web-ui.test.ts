// M5-01 web UI serving (ADR-019/018): static dist behind admit(), strict
// CSP, traversal refusal, absent-dist 404 envelope. Fixture dist only —
// never the real packages/web/dist.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import http from 'node:http';
import { openStore } from '../store/index.ts';
import { createRedactor } from '../log/index.ts';
import { createApiServer, requireBearerToken } from './index.ts';
import type { ApiServer } from './index.ts';

const INDEX_HTML = '<!doctype html><html lang="en"><head><title>DevWeft</title></head><body><div id="root"></div></body></html>\n';
const ASSET_JS = 'console.log("app");\n';

interface Resp { status: number; headers: http.IncomingHttpHeaders; body: string }

function request(port: number, method: string, path: string, headers: Record<string, string> = {}): Promise<Resp> {
  return new Promise((resolve, reject) => {
    const req = http.request(
      { host: '127.0.0.1', port, method, path, headers: { host: `127.0.0.1:${port}`, ...headers } },
      (res) => {
        let data = '';
        res.on('data', (c: Buffer) => { data += c.toString('utf8'); });
        res.on('end', () => resolve({ status: res.statusCode ?? 0, headers: res.headers, body: data }));
      },
    );
    req.on('error', reject);
    req.end();
  });
}

function makeFixtureDist(): { dir: string; dist: string } {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-ui-'));
  const dist = join(dir, 'dist');
  mkdirSync(join(dist, 'assets'), { recursive: true });
  writeFileSync(join(dist, 'index.html'), INDEX_HTML);
  writeFileSync(join(dist, 'assets', 'app.js'), ASSET_JS);
  writeFileSync(join(dir, 'secret.txt'), 'must-never-be-served');
  return { dir, dist };
}

async function withServer(
  fn: (ctx: { token: string; server: ApiServer; port: number; auth: Record<string, string>; dist?: string | undefined }) => Promise<void>,
  options: { dist?: string } = {},
): Promise<void> {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-ui-api-'));
  const tokenFile = join(dir, 'config', 'api-token');
  const token = requireBearerToken(tokenFile);
  const store = openStore(join(dir, 'devweft.db'));
  const server = createApiServer({
    store,
    tokenFile,
    redactor: createRedactor(),
    ...(options.dist !== undefined ? { uiDistDir: options.dist } : {}),
  });
  const { port } = await server.listen();
  try {
    await fn({ token, server, port, auth: { authorization: `Bearer ${token}` }, dist: options.dist });
  } finally {
    await server.close();
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
}

test('admitted GET / serves index.html with strict CSP (scenario: Built UI loads at the origin)', async () => {
  const fx = makeFixtureDist();
  try {
    await withServer(async ({ port, auth }) => {
      const res = await request(port, 'GET', '/', auth);
      assert.equal(res.status, 200);
      assert.equal(res.body, INDEX_HTML);
      const h = res.headers;
      assert.match(h['content-type'] as string, /text\/html/);
      const csp = h['content-security-policy'] as string;
      assert.match(csp, /default-src 'self'/);
      assert.match(csp, /script-src 'self'/);
      assert.match(csp, /connect-src 'self'/);
      assert.match(csp, /frame-ancestors 'none'/);
      assert.doesNotMatch(csp, /unsafe-inline/);
      assert.doesNotMatch(csp, /unsafe-eval/);
      assert.equal(res.headers['x-content-type-options'] as string, 'nosniff');
    }, { dist: fx.dist });
  } finally { rmSync(fx.dir, { recursive: true, force: true }); }
});

test('unadmitted browser is refused static content and receives no bytes (scenario: Unadmitted browser is refused static content)', async () => {
  const fx = makeFixtureDist();
  try {
    await withServer(async ({ port }) => {
      for (const path of ['/', '/index.html', '/assets/app.js']) {
        const res = await request(port, 'GET', path);
        assert.equal(res.status, 401, path);
        assert.deepEqual(Object.keys(JSON.parse(res.body) as object), ['error']);
        assert.doesNotMatch(res.body, /DevWeft|console\.log/);
      }
    }, { dist: fx.dist });
  } finally { rmSync(fx.dir, { recursive: true, force: true }); }
});

test('hashed asset serves with CSP; unknown asset is the 404 envelope (scenario: Built UI loads at the origin)', async () => {
  const fx = makeFixtureDist();
  try {
    await withServer(async ({ port, auth }) => {
      const js = await request(port, 'GET', '/assets/app.js', auth);
      assert.equal(js.status, 200);
      assert.equal(js.body, ASSET_JS);
      assert.match(js.headers['content-security-policy'] as string, /default-src 'self'/);
      const missing = await request(port, 'GET', '/assets/nope.js', auth);
      assert.equal(missing.status, 404);
      const body = JSON.parse(missing.body) as { error?: { code?: string } };
      assert.equal(body.error?.code, 'not-found');
    }, { dist: fx.dist });
  } finally { rmSync(fx.dir, { recursive: true, force: true }); }
});

test('extensionless SPA path falls back to index.html (scenario: Built UI loads at the origin)', async () => {
  const fx = makeFixtureDist();
  try {
    await withServer(async ({ port, auth }) => {
      const res = await request(port, 'GET', '/tasks/some-id', auth);
      assert.equal(res.status, 200);
      assert.equal(res.body, INDEX_HTML);
    }, { dist: fx.dist });
  } finally { rmSync(fx.dir, { recursive: true, force: true }); }
});

test('path traversal outside dist is refused (scenario: Path traversal refused)', async () => {
  const fx = makeFixtureDist();
  try {
    await withServer(async ({ port, auth }) => {
      for (const path of ['/../secret.txt', '/%2e%2e/secret.txt', '/assets/../../secret.txt', '/..%2fsecret.txt']) {
        const res = await request(port, 'GET', path, auth);
        assert.equal(res.status, 404, path);
        assert.doesNotMatch(res.body, /must-never-be-served/);
      }
    }, { dist: fx.dist });
  } finally { rmSync(fx.dir, { recursive: true, force: true }); }
});

test('absent dist keeps the 404 error envelope (scenario: No build, no change)', async () => {
  await withServer(async ({ port, auth }) => {
    const res = await request(port, 'GET', '/', auth);
    assert.equal(res.status, 404);
    const body = JSON.parse(res.body) as { error?: { code?: string } };
    assert.equal(body.error?.code, 'not-found');
  });
  const fx = makeFixtureDist();
  try {
    // A dist path that does not exist disables serving entirely.
    await withServer(async ({ port, auth }) => {
      const res = await request(port, 'GET', '/', auth);
      assert.equal(res.status, 404);
    }, { dist: join(fx.dir, 'no-such-dist') });
    // A directory without index.html also disables serving.
    const empty = join(fx.dir, 'empty-dist');
    mkdirSync(empty, { recursive: true });
    await withServer(async ({ port, auth }) => {
      const res = await request(port, 'GET', '/', auth);
      assert.equal(res.status, 404);
    }, { dist: empty });
  } finally { rmSync(fx.dir, { recursive: true, force: true }); }
});

test('UI bootstrap cookie session reaches the SPA and /v1 stays admitted (scenario: UI cookie session reaches the SPA)', async () => {
  const fx = makeFixtureDist();
  try {
    await withServer(async ({ port, server }) => {
      const t = server.mintUiBootstrapToken();
      const boot = await request(port, 'GET', `/ui?t=${t}`);
      assert.equal(boot.status, 303);
      const cookie = (boot.headers['set-cookie'] ?? [])[0] ?? '';
      assert.match(cookie, /^dw_session=/);
      assert.match(cookie, /HttpOnly/);
      assert.match(cookie, /SameSite=Strict/);
      const sid = /^dw_session=([^;]+)/.exec(cookie)?.[1] as string;
      const page = await request(port, 'GET', '/', { cookie: `dw_session=${sid}` });
      assert.equal(page.status, 200);
      assert.equal(page.body, INDEX_HTML);
      const api = await request(port, 'GET', '/v1/version', { cookie: `dw_session=${sid}` });
      assert.equal(api.status, 200);
    }, { dist: fx.dist });
  } finally { rmSync(fx.dir, { recursive: true, force: true }); }
});

test('static routes require GET/HEAD only (scenario: Static serving behind admission)', async () => {
  const fx = makeFixtureDist();
  try {
    await withServer(async ({ port, auth }) => {
      const res = await request(port, 'POST', '/', { ...auth, 'content-length': '0' });
      assert.equal(res.status, 405);
      const head = await request(port, 'HEAD', '/', auth);
      assert.equal(head.status, 200);
      assert.equal(head.body, '');
    }, { dist: fx.dist });
  } finally { rmSync(fx.dir, { recursive: true, force: true }); }
});
