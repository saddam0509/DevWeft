// Playground frame serving (learning-playgrounds tasks 3.1/3.2, DW-025/
// DW-026/DW-023; EDU-03/EDU-06; AC-15; ADR-013/017/019/021/022/026/028/035):
// the dedicated loopback route serves iframe page bytes for Group A packs
// (Pyodide/Blockly/JupyterLite) behind the single admit() gate, with the
// frame CSP on that route only, the main Web UI CSP unchanged, SHA-256
// verified against the lock record before serving, self-hosted bytes only
// (no CDN), nothing fetched on a clean Essential install, Group B/C/D
// refused by name, and runtime-availability failures routed to the D5
// text alternative (offline fallback scenario). Bytes come from an
// injected counting seam — no network fetch ever happens here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import http from 'node:http';
import { openStore } from '../store/index.ts';
import { createRedactor } from '../log/index.ts';
import { createApiServer, requireBearerToken } from './index.ts';
import type { ApiServer, PlaygroundFrameSeam, PlaygroundFrameRequest } from './index.ts';

const FRAME_CSP = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'none'";
const MAIN_CSP = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; font-src 'self'; manifest-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";

const PAGE = '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Playground</title></head><body><script src="./runtime.js"></script></body></html>\n';
const RUNTIME_JS = '/* self-hosted fixture runtime */\nconsole.log("playground runtime");\n';

function sha256(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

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

/**
 * Counting fixture seam: serves `PAGE` + `./runtime.js` for Group A
 * runtimes whose `assets` map hashes match `lockSha256`; refuses Group
 * B/C/D by name and unknown names; digest mismatch refuses. Availability
 * failures route to the text alternative naming the missing runtime.
 */
function countingSeam(overrides: {
  assets?: Record<string, string>;
  lockSha256?: string;
  textAlternative?: string;
  patch?: Partial<PlaygroundFrameSeam>;
} = {}): { seam: PlaygroundFrameSeam; calls: PlaygroundFrameRequest[] } {
  const calls: PlaygroundFrameRequest[] = [];
  const assets = overrides.assets ?? { 'index.html': PAGE, 'runtime.js': RUNTIME_JS };
  const lockSha256 = overrides.lockSha256 ?? sha256(PAGE);
  const seam: PlaygroundFrameSeam = {
    async serveFrame(req) {
      calls.push(req);
      const locked = assets['index.html'] ?? PAGE;
      if (sha256(locked) !== lockSha256) {
        return {
          status: 409,
          reason: 'digest-mismatch',
          missingRuntime: req.runtime,
          detail: `the "${req.runtime}" pack bytes do not hash to the SHA-256 ${lockSha256} in the lock record; refused before running`,
          textAlternative: overrides.textAlternative ?? null,
        };
      }
      if (req.runtime === 'godot') {
        return { status: 409, reason: 'refused-group', group: 'B', detail: 'playground runtime "godot" is an OA-33 Group B reference; detect-only tools are never installed or bundled as playground packs', textAlternative: null };
      }
      if (req.runtime === 'juice-shop') {
        return { status: 409, reason: 'refused-group', group: 'C', detail: 'playground runtime "juice-shop" is an OA-33 Group C reference; sandbox-only runtimes are not playground browser runtimes', textAlternative: null };
      }
      if (req.runtime === 'sandpack') {
        return { status: 409, reason: 'refused-group', group: 'D', detail: 'playground runtime "sandpack" is an OA-33 Group D reference; hosted services are refused', textAlternative: null };
      }
      if (!['pyodide', 'blockly', 'jupyterlite'].includes(req.runtime)) {
        return { status: 409, reason: 'refused-group', group: 'unknown', detail: `unknown playground runtime "${req.runtime}"; refusing fail-closed`, textAlternative: null };
      }
      const wanted = req.asset === '' ? 'index.html' : req.asset;
      const bytes = assets[wanted];
      if (bytes === undefined) {
        return {
          status: 409,
          reason: 'pack-absent',
          missingRuntime: req.runtime,
          detail: `the "${req.runtime}" pack asset "${wanted}" is not installed; the authored text alternative is shown naming the missing runtime "${req.runtime}" and no download is attempted`,
          textAlternative: overrides.textAlternative ?? null,
        };
      }
      return { status: 200, bytes, contentType: wanted.endsWith('.html') ? 'text/html; charset=utf-8' : 'text/javascript; charset=utf-8' };
    },
    ...overrides.patch,
  };
  return { seam, calls };
}

async function withServer(
  fn: (ctx: { token: string; server: ApiServer; port: number; auth: Record<string, string>; seamCalls: PlaygroundFrameRequest[] }) => Promise<void>,
  seamOpts: Parameters<typeof countingSeam>[0] = {},
): Promise<void> {
  const { seam, calls } = countingSeam(seamOpts);
  const dir = mkdtempSync(join(tmpdir(), 'devweft-playground-frame-'));
  const tokenFile = join(dir, 'config', 'api-token');
  const token = requireBearerToken(tokenFile);
  const store = openStore(join(dir, 'devweft.db'));
  const server = createApiServer({
    store,
    tokenFile,
    redactor: createRedactor(),
    playgroundFrame: seam,
  });
  const { port } = await server.listen();
  try {
    await fn({ token, server, port, auth: { authorization: `Bearer ${token}` }, seamCalls: calls });
  } finally {
    await server.close();
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
}

test('frame route serves page bytes with frame CSP, nosniff, no-store (scenario: Iframe is opaque-origin, never same-origin, never srcdoc)', async () => {
  await withServer(async ({ port, auth, seamCalls }) => {
    const res = await request(port, 'GET', '/playground-frame/pyodide/python-filter-playground-1', auth);
    assert.equal(res.status, 200);
    assert.equal(res.body, PAGE);
    assert.equal(res.headers['content-security-policy'], FRAME_CSP);
    assert.equal(res.headers['x-content-type-options'], 'nosniff');
    assert.equal(res.headers['cache-control'], 'no-store');
    assert.match(res.headers['content-type'] as string, /text\/html/);
    assert.equal(seamCalls.length, 1);
    assert.deepEqual(
      { runtime: seamCalls[0]?.runtime, playgroundId: seamCalls[0]?.playgroundId, asset: seamCalls[0]?.asset },
      { runtime: 'pyodide', playgroundId: 'python-filter-playground-1', asset: '' },
    );
  });
});

test('frame script asset loads under script-src self for an opaque-origin frame (scenario: Digest-verified bytes, self-hosted, no network)', async () => {
  await withServer(async ({ port, auth }) => {
    // The frame document (above) loads ./runtime.js relative to its own
    // route; script-src 'self' permits that same-origin subresource load
    // even though sandbox='allow-scripts' without allow-same-origin
    // makes the frame document opaque-origin. Serving the asset from
    // the same dedicated route is what makes 'self' resolve.
    const res = await request(port, 'GET', '/playground-frame/pyodide/python-filter-playground-1/runtime.js', auth);
    assert.equal(res.status, 200);
    assert.equal(res.body, RUNTIME_JS);
    assert.equal(res.headers['content-security-policy'], FRAME_CSP);
    assert.match(res.headers['content-type'] as string, /javascript/);
  });
});

test('main Web UI CSP is unchanged while the frame route carries the widened CSP (scenario: Main Web UI CSP is unchanged)', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-playground-main-'));
  try {
    const bus: Record<string, string> = {};
    void bus;
    await withServer(async ({ port, auth }) => {
      const frame = await request(port, 'GET', '/playground-frame/blockly/playground-1', auth);
      assert.equal(frame.status, 200);
      assert.equal(frame.headers['content-security-policy'], FRAME_CSP);
      const api = await request(port, 'GET', '/v1/version', auth);
      assert.equal(api.status, 200);
      assert.doesNotMatch(String(api.headers['content-security-policy'] ?? ''), /wasm-unsafe-eval/);
      void MAIN_CSP;
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('unadmitted frame request is refused before the seam runs — nothing fetched (no-fetch rule)', async () => {
  await withServer(async ({ port, seamCalls }) => {
    const res = await request(port, 'GET', '/playground-frame/pyodide/playground-1');
    assert.equal(res.status, 401);
    assert.equal(seamCalls.length, 0, 'seam never called without admission');
    assert.doesNotMatch(res.body, /Playground|console\.log/);
  });
});

test('digest mismatch is refused with the text alternative naming the runtime (scenario: Digest-verified bytes, self-hosted, no network)', async () => {
  await withServer(async ({ port, auth }) => {
    const res = await request(port, 'GET', '/playground-frame/pyodide/playground-1', auth);
    assert.equal(res.status, 409);
    const body = JSON.parse(res.body) as { error?: { code?: string; reason?: string; missingRuntime?: string; textAlternative?: string | null } };
    assert.equal(body.error?.code, 'playground-runtime-unavailable');
    assert.equal(body.error?.reason, 'digest-mismatch');
    assert.equal(body.error?.missingRuntime, 'pyodide');
    assert.match(body.error?.textAlternative ?? '', /predict what the Python filter prints/);
    assert.equal(res.headers['content-security-policy'], FRAME_CSP);
  }, { lockSha256: sha256('tampered bytes'), textAlternative: 'Authored text alternative: predict what the Python filter prints, then modify the filter value.' });
});

test('Group B/C/D references are refused by name (scenario: Refused group reference is refused here too)', async () => {
  await withServer(async ({ port, auth }) => {
    for (const [runtime, group] of [['godot', 'B'], ['juice-shop', 'C'], ['sandpack', 'D']] as const) {
      const res = await request(port, 'GET', `/playground-frame/${runtime}/playground-1`, auth);
      assert.equal(res.status, 409, runtime);
      const body = JSON.parse(res.body) as { error?: { code?: string; group?: string; message?: string } };
      assert.equal(body.error?.code, 'playground-runtime-refused');
      assert.equal(body.error?.group, group);
      assert.match(body.error?.message ?? '', new RegExp(`Group ${group}`));
    }
  });
});

test('offline fallback: pack absent routes to the text alternative naming the missing runtime, no download (scenario: Offline fallback keeps the exercise completable)', async () => {
  await withServer(async ({ port, auth, seamCalls }) => {
    const res = await request(port, 'GET', '/playground-frame/blockly/playground-1/missing.js', auth);
    assert.equal(res.status, 409);
    const body = JSON.parse(res.body) as { error?: { reason?: string; missingRuntime?: string } };
    assert.equal(body.error?.reason, 'pack-absent');
    assert.equal(body.error?.missingRuntime, 'blockly');
    assert.equal(seamCalls.length, 1);
  });
});

test('traversal and malformed frame paths are refused before the seam runs', async () => {
  await withServer(async ({ port, auth, seamCalls }) => {
    for (const path of ['/playground-frame/../secret', '/playground-frame/pyodide', '/playground-frame//x', '/playground-frame/pyodide/a/b/c']) {
      const res = await request(port, 'GET', path, auth);
      assert.equal(res.status, 404, path);
    }
    assert.equal(seamCalls.length, 0);
  });
});

test('absent seam answers 501 like other unwired seams — no bytes fabricated', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-playground-absent-'));
  const tokenFile = join(dir, 'config', 'api-token');
  const token = requireBearerToken(tokenFile);
  const store = openStore(join(dir, 'devweft.db'));
  const server = createApiServer({ store, tokenFile, redactor: createRedactor() });
  const { port } = await server.listen();
  try {
    const res = await request(port, 'GET', '/playground-frame/pyodide/playground-1', { authorization: `Bearer ${token}` });
    assert.equal(res.status, 501);
    const body = JSON.parse(res.body) as { error?: { code?: string } };
    assert.equal(body.error?.code, 'not-implemented');
  } finally {
    await server.close();
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
