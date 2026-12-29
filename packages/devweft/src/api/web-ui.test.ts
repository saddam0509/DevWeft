// M5-01 web UI serving (ADR-019/018): static dist behind admit(), strict
// CSP, traversal refusal, absent-dist 404 envelope. Fixture dist only —
// never the real packages/web/dist.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import http from 'node:http';
import { openStore } from '../store/index.ts';
import { createRedactor } from '../log/index.ts';
import { createApiServer, requireBearerToken } from './index.ts';
import type { ApiServer, UiAssetSource } from './index.ts';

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
  options: { dist?: string; uiAssets?: UiAssetSource } = {},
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
    ...(options.uiAssets !== undefined ? { uiAssets: options.uiAssets } : {}),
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

test('unadmitted browser page load gets the sign-in guidance page, never the app (scenario: Unadmitted browser is refused static content)', async () => {
  const fx = makeFixtureDist();
  try {
    await withServer(async ({ port }) => {
      const res = await request(port, 'GET', '/', { accept: 'text/html,application/xhtml+xml' });
      assert.equal(res.status, 401);
      assert.match(res.headers['content-type'] ?? '', /text\/html/);
      assert.match(String(res.headers['content-security-policy'] ?? ''), /default-src 'none'/);
      assert.match(res.body, /devweft ui/);
      assert.doesNotMatch(res.body, /console\.log|<script/, 'no app bytes, no script');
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
      assert.match(cookie, /^dw_session_\d+=/);
      assert.match(cookie, /HttpOnly/);
      assert.match(cookie, /SameSite=Strict/);
      const sid = /^dw_session(?:_\d+)?=([^;]+)/.exec(cookie)?.[1] as string;
      const page = await request(port, 'GET', '/', { cookie: `dw_session=${sid}` });
      assert.equal(page.status, 200);
      assert.equal(page.body, INDEX_HTML);
      const api = await request(port, 'GET', '/v1/version', { cookie: `dw_session=${sid}` });
      assert.equal(api.status, 200);
    }, { dist: fx.dist });
  } finally { rmSync(fx.dir, { recursive: true, force: true }); }
});

// --- M5-02 read routes: task diff + licences (DW-003/DW-001; ADR-018/028) ---

function seedTaskWithDiff(store: import('../store/index.ts').Store, taskId: string, diff: string): void {
  store.insertTask({ id: taskId, projectId: 'default', status: 'running' });
  const lease = store.acquireLease({ taskId, owner: 'workerA', ttlMs: 60_000 });
  assert.ok(lease);
  store.saveCheckpoint({ taskId, owner: 'workerA', token: lease.token, attempt: 1, state: { diff } });
}

test('task diff returns the recorded checkpoint diff verbatim (scenario: Recorded diff is returned verbatim)', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-diff-'));
  try {
    const tokenFile = join(dir, 'config', 'api-token');
    const token = requireBearerToken(tokenFile);
    const store = openStore(join(dir, 'devweft.db'));
    const recorded = '--- a/x\n+++ b/x\n@@ -1 +1 @@\n-old\n+new <script>alert(1)</script>';
    seedTaskWithDiff(store, 't-diff', recorded);
    const server = createApiServer({ store, tokenFile, redactor: createRedactor() });
    const { port } = await server.listen();
    try {
      const res = await request(port, 'GET', '/v1/tasks/t-diff/diff', { authorization: `Bearer ${token}` });
      assert.equal(res.status, 200);
      const body = JSON.parse(res.body) as { taskId?: string; diff?: string };
      assert.equal(body.taskId, 't-diff');
      assert.equal(body.diff, recorded);
      // Read-only: the task row is untouched by the read.
      assert.equal(store.getTask('t-diff')?.status, 'running');
      // Unadmitted is refused before any data is revealed.
      const refused = await request(port, 'GET', '/v1/tasks/t-diff/diff');
      assert.equal(refused.status, 401);
      assert.doesNotMatch(refused.body, /new <script>/);
    } finally {
      await server.close();
      store.close();
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('task diff with no recorded diff is an explicit empty 200 (scenario: No recorded diff is an explicit empty state)', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-diff-'));
  try {
    const tokenFile = join(dir, 'config', 'api-token');
    const token = requireBearerToken(tokenFile);
    const store = openStore(join(dir, 'devweft.db'));
    store.insertTask({ id: 't-bare', projectId: 'default', status: 'queued' });
    const server = createApiServer({ store, tokenFile, redactor: createRedactor() });
    const { port } = await server.listen();
    try {
      const res = await request(port, 'GET', '/v1/tasks/t-bare/diff', { authorization: `Bearer ${token}` });
      assert.equal(res.status, 200);
      const body = JSON.parse(res.body) as { taskId?: string; diff?: string };
      assert.equal(body.taskId, 't-bare');
      assert.equal(body.diff, '');
      const missing = await request(port, 'GET', '/v1/tasks/nope/diff', { authorization: `Bearer ${token}` });
      assert.equal(missing.status, 404);
      const errBody = JSON.parse(missing.body) as { error?: { code?: string } };
      assert.equal(errBody.error?.code, 'not-found');
    } finally {
      await server.close();
      store.close();
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('licences route returns seam entries; absent seam is the 501 envelope (scenario: Web UI About view lists the notices entries; Missing notices file is explicit, not fabricated)', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-lic-'));
  try {
    const tokenFile = join(dir, 'config', 'api-token');
    const token = requireBearerToken(tokenFile);
    const store = openStore(join(dir, 'devweft.db'));
    const auth = { authorization: `Bearer ${token}` };
    const entries = [
      { name: 'react', version: '19.3.1', license: 'MIT' },
      { name: 'typescript', version: '5.9.3', license: 'Apache-2.0' },
    ];
    const server = createApiServer({
      store,
      tokenFile,
      redactor: createRedactor(),
      licences: { licences: () => entries },
    });
    const { port } = await server.listen();
    try {
      const res = await request(port, 'GET', '/v1/about/licences', auth);
      assert.equal(res.status, 200);
      const body = JSON.parse(res.body) as { rows?: unknown; total?: number };
      assert.deepEqual(body.rows, entries);
      assert.equal(body.total, entries.length);
      // A seam reporting "no notices file" is the explicit 501, never [].
    } finally {
      await server.close();
    }
    const bare = createApiServer({ store, tokenFile, redactor: createRedactor() });
    const barePort = (await bare.listen()).port;
    try {
      const res = await request(barePort, 'GET', '/v1/about/licences', auth);
      assert.equal(res.status, 501);
      const body = JSON.parse(res.body) as { error?: { code?: string; message?: string } };
      assert.equal(body.error?.code, 'licences-unavailable');
      assert.match(body.error?.message ?? '', /licence entries unavailable/);
      assert.doesNotMatch(body.error?.message ?? '', /write handler not wired/);
      const refused = await request(barePort, 'GET', '/v1/about/licences');
      assert.equal(refused.status, 401);
    } finally {
      await bare.close();
      store.close();
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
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

// --- SEA embedded assets (sea-embed-web-ui-assets; ADR-019/020): the
// packaged single executable carries the web UI bytes and serves them
// behind the same admit() gate, CSP and cache rules. A fake in-memory
// source stands in for the node:sea adapter, exactly as the fixture dist
// stands in for a real build above. ---

const EMBEDDED_INDEX = '<!doctype html><html lang="en"><head><title>DevWeft</title></head><body>embedded-shell</body></html>\n';
const EMBEDDED_JS = 'console.log("embedded-app");\n';
const EMBEDDED_CSS = 'body { color: red; }\n';

function makeFakeEmbeddedSource(): UiAssetSource {
  const files = new Map<string, string>([
    ['index.html', EMBEDDED_INDEX],
    ['assets/index-abc123.js', EMBEDDED_JS],
    ['assets/app-deadbeef.css', EMBEDDED_CSS],
  ]);
  return {
    has: (key) => files.has(key),
    assetKeys: () => [...files.keys()].sort(),
    read: (key) => {
      const body = files.get(key);
      return body === undefined ? null : Buffer.from(body, 'utf8');
    },
  };
}

test('embedded source serves GET / and hashed assets with the strict CSP (scenario: Packaged UI loads at the origin from embedded assets)', async () => {
  await withServer(async ({ port, auth }) => {
    const root = await request(port, 'GET', '/', auth);
    assert.equal(root.status, 200);
    assert.equal(root.body, EMBEDDED_INDEX);
    assert.match(root.headers['content-type'] as string, /text\/html/);
    const csp = root.headers['content-security-policy'] as string;
    assert.match(csp, /default-src 'self'/);
    assert.match(csp, /script-src 'self'/);
    assert.match(csp, /connect-src 'self'/);
    assert.match(csp, /frame-ancestors 'none'/);
    assert.doesNotMatch(csp, /unsafe-inline/);
    assert.doesNotMatch(csp, /unsafe-eval/);
    assert.equal(root.headers['x-content-type-options'] as string, 'nosniff');
    assert.equal(root.headers['cache-control'] as string, 'no-cache');

    const js = await request(port, 'GET', '/assets/index-abc123.js', auth);
    assert.equal(js.status, 200);
    assert.equal(js.body, EMBEDDED_JS);
    assert.match(js.headers['content-type'] as string, /javascript/);
    assert.equal(js.headers['cache-control'] as string, 'public, max-age=31536000, immutable');

    const css = await request(port, 'GET', '/assets/app-deadbeef.css', auth);
    assert.equal(css.status, 200);
    assert.equal(css.body, EMBEDDED_CSS);

    // The session bootstrap still reaches the embedded SPA: an unknown
    // ticket is refused (401 envelope, no bytes), never the shell.
    const boot = await request(port, 'GET', '/ui?t=unused');
    assert.equal(boot.status, 401);
    assert.doesNotMatch(boot.body, /embedded-shell/);
  }, { uiAssets: makeFakeEmbeddedSource() });
});

test('embedded source carries GET/HEAD-only, extensionless fallback, and 404 envelope for missing extensioned assets (scenario: Missing embedded asset keeps the envelope)', async () => {
  await withServer(async ({ port, auth }) => {
    const spa = await request(port, 'GET', '/tasks/some-id', auth);
    assert.equal(spa.status, 200);
    assert.equal(spa.body, EMBEDDED_INDEX);

    const missing = await request(port, 'GET', '/assets/nope.js', auth);
    assert.equal(missing.status, 404);
    const body = JSON.parse(missing.body) as { error?: { code?: string } };
    assert.equal(body.error?.code, 'not-found');

    const head = await request(port, 'HEAD', '/assets/index-abc123.js', auth);
    assert.equal(head.status, 200);
    assert.equal(head.body, '');
    assert.equal(head.headers['content-length'] as string, String(Buffer.byteLength(EMBEDDED_JS)));

    const post = await request(port, 'POST', '/assets/index-abc123.js', { ...auth, 'content-length': '0' });
    assert.equal(post.status, 405);
  }, { uiAssets: makeFakeEmbeddedSource() });
});

test('unadmitted requests receive no embedded bytes (scenario: Unadmitted browser is refused embedded content)', async () => {
  await withServer(async ({ port }) => {
    for (const path of ['/', '/index.html', '/assets/index-abc123.js']) {
      const res = await request(port, 'GET', path);
      assert.equal(res.status, 401, path);
      assert.deepEqual(Object.keys(JSON.parse(res.body) as object), ['error']);
      assert.doesNotMatch(res.body, /embedded-shell|embedded-app|DevWeft/);
    }
  }, { uiAssets: makeFakeEmbeddedSource() });
});

test('traversal against the embedded set is refused with the 404 envelope (scenario: Path escaping the embedded set is refused)', async () => {
  await withServer(async ({ port, auth }) => {
    for (const path of ['/../secret.txt', '/%2e%2e/secret.txt', '/assets/../../secret.txt', '/..%2fsecret.txt', '/assets%5cindex-abc123.js']) {
      const res = await request(port, 'GET', path, auth);
      assert.equal(res.status, 404, path);
      assert.doesNotMatch(res.body, /embedded-shell|embedded-app|must-never-be-served/);
    }
  }, { uiAssets: makeFakeEmbeddedSource() });
});

test('explicit on-disk uiDistDir still wins over the embedded source (scenario: Configured dist wins over embedded assets)', async () => {
  const fx = makeFixtureDist();
  try {
    await withServer(async ({ port, auth }) => {
      const res = await request(port, 'GET', '/', auth);
      assert.equal(res.status, 200);
      assert.equal(res.body, INDEX_HTML);
      const js = await request(port, 'GET', '/assets/app.js', auth);
      assert.equal(js.status, 200);
      assert.equal(js.body, ASSET_JS);
      // The embedded set is not consulted when the on-disk dist is configured.
      const embeddedOnly = await request(port, 'GET', '/assets/index-abc123.js', auth);
      assert.equal(embeddedOnly.status, 404);
    }, { dist: fx.dist, uiAssets: makeFakeEmbeddedSource() });
  } finally { rmSync(fx.dir, { recursive: true, force: true }); }
});

test('manifest and service worker are served with their types, the PWA CSP sources and no-cache (ADR-046)', async () => {
  const fx = makeFixtureDist();
  const files = new Map([['index.html', EMBEDDED_INDEX], ['manifest.webmanifest', '{}'], ['sw.js', '//sw\n']]);
  for (const [name, body] of files) writeFileSync(join(fx.dist, name), body);
  const embedded: UiAssetSource = {
    has: (key) => files.has(key),
    assetKeys: () => [...files.keys()],
    read: (key) => (files.has(key) ? Buffer.from(files.get(key) as string) : null),
  };
  try {
    for (const source of [{ dist: fx.dist }, { uiAssets: embedded }]) {
      await withServer(async ({ port, auth }) => {
        for (const [path, type] of [['/manifest.webmanifest', 'application/manifest+json'], ['/sw.js', 'text/javascript; charset=utf-8']] as const) {
          const res = await request(port, 'GET', path, auth);
          assert.equal(res.status, 200, path);
          assert.equal(res.headers['content-type'], type);
          assert.equal(res.headers['cache-control'], 'no-cache', path);
          const csp = res.headers['content-security-policy'] as string;
          assert.match(csp, /manifest-src 'self'/);
          assert.match(csp, /worker-src 'self'/);
        }
      }, source);
    }
  } finally { rmSync(fx.dir, { recursive: true, force: true }); }
});

test('a source without embedded index.html keeps the 404 envelope (scenario: Asset-less binary answers the envelope, not a fake shell)', async () => {
  const noIndex: UiAssetSource = {
    has: (key) => key === 'assets/only.js',
    assetKeys: () => ['assets/only.js'],
    read: (key) => (key === 'assets/only.js' ? Buffer.from('x') : null),
  };
  await withServer(async ({ port, auth }) => {
    for (const path of ['/', '/assets/only.js']) {
      const res = await request(port, 'GET', path, auth);
      assert.equal(res.status, 404, path);
      const body = JSON.parse(res.body) as { error?: { code?: string } };
      assert.equal(body.error?.code, 'not-found');
    }
  }, { uiAssets: noIndex });
});

test('the node:sea adapter is the only module in api/ that imports node:sea (scenario: Embedded assets carry the static-serving guarantees)', async () => {
  const apiDir = dirname(fileURLToPath(import.meta.url));
  const offenders: string[] = [];
  for (const name of readdirSync(apiDir)) {
    if (!name.endsWith('.ts')) continue;
    const text = readFileSync(join(apiDir, name), 'utf8');
    if (/from\s+['"]node:sea['"]/.test(text) && name !== 'sea-assets.ts') offenders.push(name);
  }
  assert.deepEqual(offenders, []);
  assert.ok(readdirSync(apiDir).includes('sea-assets.ts'), 'expected the guarded sea adapter module');
});

test('constructing the node:sea adapter outside a SEA yields no embedded source and never throws (scenario: Source mode is unchanged by embedding)', async () => {
  const { createSeaUiAssetSource } = await import('./sea-assets.ts');
  const source = createSeaUiAssetSource({ isSea: () => false });
  assert.equal(source, null);
});
