// Packaged SEA start smoke (m13-sea-serve-browser-boundary +
// sea-embed-web-ui-assets; DW-022, ADR-016/019/020/026/028): start the
// built executable's `serve` against a fresh temporary home on an
// ephemeral loopback port, prove it reaches the listener (livedata
// discovery), the UI handoff (bootstrap ticket -> 303 + session
// cookie), the authenticated version route, and — with the session
// cookie — `GET /` serving the DevWeft UI index from the embedded
// assets (the binary alone; no dist directory beside it), plus one
// referenced hashed asset. Then stop only the child this harness
// started. Exits non-zero if the executable dies before listening or
// any check fails — including the honest 404 envelope at `GET /`,
// which means the binary was built without embedded assets. Loopback
// only; no network, no upload, no secrets printed (the bootstrap
// ticket and session cookie are never echoed).
import { spawn } from 'node:child_process';
import { mkdtempSync, existsSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const binary = resolve(process.argv[2] ?? './dist/devweft');
const DEADLINE_MS = 30_000;

function fail(message) {
  console.error(`sea-smoke: FAIL ${message}`);
  process.exit(1);
}

async function waitFor(predicate, what) {
  const deadline = Date.now() + DEADLINE_MS;
  while (Date.now() < deadline) {
    if (predicate()) return;
    await new Promise((r) => setTimeout(r, 200));
  }
  fail(`timed out waiting for ${what}`);
}

const home = mkdtempSync(join(tmpdir(), 'dw-sea-smoke-'));
const livedataPath = join(home, 'data', 'livedata.json');
const child = spawn(binary, ['--home', home, 'serve', '--port', '0'], {
  stdio: ['ignore', 'pipe', 'pipe'],
});
let stderr = '';
child.stderr.on('data', (chunk) => { stderr += chunk.toString(); });
let childExited = null;
child.on('exit', (code) => { childExited = code ?? -1; });

try {
  await waitFor(
    () => existsSync(livedataPath) || childExited !== null,
    'livedata.json or child exit',
  );
  if (childExited !== null) {
    fail(`executable exited (${childExited}) before listening: ${stderr.trim()}`);
  }
  const livedata = JSON.parse(readFileSync(livedataPath, 'utf8'));
  if (livedata.pid !== child.pid) fail(`livedata pid ${livedata.pid} != child pid ${child.pid}`);
  const base = `http://127.0.0.1:${livedata.port}`;

  const uiUrl = readFileSync(join(home, 'data', 'ui-url.txt'), 'utf8').trim();
  const bootRes = await fetch(uiUrl, { redirect: 'manual', signal: AbortSignal.timeout(10_000) });
  if (bootRes.status !== 303) fail(`bootstrap ticket returned HTTP ${bootRes.status}, expected 303`);
  const cookie = bootRes.headers.get('set-cookie');
  // Named per port since 4da0a4bf (dw_session_<port>).
  if (!cookie || !/^dw_session(?:_\d+)?=/.test(cookie)) fail('bootstrap did not set the session cookie');
  const sessionCookie = cookie.split(';')[0];

  const versionRes = await fetch(`${base}/v1/version`, {
    headers: { cookie: sessionCookie },
    signal: AbortSignal.timeout(10_000),
  });
  if (!versionRes.ok) fail(`version route returned HTTP ${versionRes.status}`);
  const versionBody = await versionRes.text();
  const expected = JSON.parse(readFileSync(new URL('../packages/devweft/package.json', import.meta.url), 'utf8')).version;
  let got = null;
  try { got = JSON.parse(versionBody).devweft; } catch { /* not JSON: reported below */ }
  if (got !== expected) fail(`version route body unexpected: ${versionBody.slice(0, 200)}`);

  const rootRes = await fetch(`${base}/`, {
    headers: { cookie: sessionCookie },
    signal: AbortSignal.timeout(10_000),
  });
  const rootBody = await rootRes.text();
  if (rootRes.status !== 200) {
    fail(`GET / returned HTTP ${rootRes.status}, expected 200 with the embedded DevWeft UI index (an asset-less binary answers the not-found envelope): ${rootBody.slice(0, 200)}`);
  }
  if (!rootBody.includes('<title>DevWeft</title>')) fail('GET / did not serve the DevWeft UI index');
  const assetMatch = /\/assets\/[A-Za-z0-9._-]+\.js/.exec(rootBody);
  if (!assetMatch) fail('GET / index references no hashed JS asset');
  const assetRes = await fetch(`${base}${assetMatch[0]}`, {
    headers: { cookie: sessionCookie },
    signal: AbortSignal.timeout(10_000),
  });
  if (assetRes.status !== 200) fail(`hashed asset ${assetMatch[0]} returned HTTP ${assetRes.status}, expected 200`);
  await assetRes.arrayBuffer();

  console.log('sea-smoke: OK (listening, version route, UI handoff, embedded UI at GET /)');
} finally {
  if (childExited === null) {
    child.kill('SIGTERM');
    await new Promise((r) => setTimeout(r, 500));
    if (childExited === null) child.kill('SIGKILL');
  }
  rmSync(home, { recursive: true, force: true });
}
