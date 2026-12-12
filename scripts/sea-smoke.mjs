// Packaged SEA start smoke (m13-sea-serve-browser-boundary; DW-022,
// ADR-016/020/026/028): start the built executable's `serve` against a
// fresh temporary home on an ephemeral loopback port, prove it reaches
// the listener (livedata discovery), the UI handoff (bootstrap ticket ->
// 303 + session cookie), and the authenticated version route, then stop
// only the child this harness started. Exits non-zero if the executable
// dies before listening or any check fails. Loopback only; no network,
// no upload, no secrets printed (the bootstrap ticket and session
// cookie are never echoed).
//
// Known scope limit (recorded 2026-12-12): the SEA bundle embeds no web
// assets, so `GET /` returns the API 404 envelope in packaged mode while
// the handoff above still succeeds. Serving the built UI from the
// single executable is a separate packaging change; this harness proves
// the startup/handoff contract this change owns.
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
  if (!cookie || !cookie.startsWith('dw_session=')) fail('bootstrap did not set the session cookie');
  const sessionCookie = cookie.split(';')[0];

  const versionRes = await fetch(`${base}/v1/version`, {
    headers: { cookie: sessionCookie },
    signal: AbortSignal.timeout(10_000),
  });
  if (!versionRes.ok) fail(`version route returned HTTP ${versionRes.status}`);
  const versionBody = await versionRes.text();
  if (!/"devweft"\s*:\s*"0\.1\.0"/.test(versionBody)) fail(`version route body unexpected: ${versionBody.slice(0, 200)}`);

  const rootRes = await fetch(`${base}/`, {
    headers: { cookie: sessionCookie },
    signal: AbortSignal.timeout(10_000),
  });
  const rootBody = await rootRes.text();
  if (rootRes.status === 200) {
    if (!rootBody.includes('<title>DevWeft</title>')) fail('GET / did not serve the DevWeft UI index');
  } else if (rootRes.status === 404) {
    // Packaged mode embeds no web assets (see header scope note): the
    // API 404 envelope is the honest packaged answer until asset
    // embedding lands. Any other status is a failure.
    if (!/"code"\s*:\s*"not-found"/.test(rootBody)) {
      fail(`GET / returned 404 without the not-found envelope: ${rootBody.slice(0, 200)}`);
    }
  } else {
    fail(`GET / returned HTTP ${rootRes.status}, expected 200 (assets embedded) or 404 (packaged, no assets)`);
  }

  console.log('sea-smoke: OK (listening, version route, UI handoff)');
} finally {
  if (childExited === null) {
    child.kill('SIGTERM');
    await new Promise((r) => setTimeout(r, 500));
    if (childExited === null) child.kill('SIGKILL');
  }
  rmSync(home, { recursive: true, force: true });
}
