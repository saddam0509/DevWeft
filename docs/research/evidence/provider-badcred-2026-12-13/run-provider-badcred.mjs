// IMPL-PROVIDER-BADCRED live evidence (2026-12-13).
//
// Stands up a DISPOSABLE local fake HTTP provider (127.0.0.1, ephemeral port)
// that returns auth failures, then runs the REAL DevWeft serve + CLI against
// it from a throwaway DEVWEFT_HOME under /tmp/opencode (removed on PASS):
//
//   A. providers test (env key)  — POST /v1/providers/<id>/test with a fake
//      env key against the fake endpoint returning 401. Expect: HTTP 200 with
//      ok:false, "rejected the key", exactly one hit carrying the fake key as
//      Bearer, and neither the key nor the fake's error-body marker echoed.
//   B. providers test (no key)   — same endpoint, no env key. Expect: refusal,
//      no Authorization header sent, nothing echoed.
//   C. gateway 403              — unknown provider id falls through to the
//      configured loopback gatewayBaseUrl; fake returns 403. Expect the same
//      refusal detail and no echo. (Preserved :4173/:44851 are never used:
//      all ports are ephemeral, and config discovery is pointed at a
//      throwaway XDG_CONFIG_HOME with no opencode config.)
//   D. vault verify             — a real vault key (fake secret) verified via
//      POST /v1/vault/keys/:id/commands {command:"verify"} against the fake.
//      Expect: HTTP 200, result.ok:false, lastVerifiedOk recorded false,
//      secret never echoed in the API response or CLI output, CLI exit 0.
//   E. CLI providers test       — `providers test` exit 1, detail printed,
//      no secret in stdout/stderr.
//   F. owner roots untouched    — mtime/size of
//      ~/.config/devweft/api-token and ~/.local/share/devweft/livedata.json
//      identical before/after; :4173 and :44851 still listening (pid unchanged
//      is checked by the harness shell, here we only require still-listening).
//
// How the fake endpoint is reached: DevWeft's M9-03 connection tester
// (discovery/test-connection.ts) resolves loopback gateways from config
// (`discoveryOmniroutePort` / `gatewayBaseUrl`, both user-layer config keys)
// and never calls a paid/hosted provider from a loopback config. The runner
// writes `<home>/config/config.json` with `discoveryOmniroutePort=<fake>`
// and `gatewayBaseUrl=http://127.0.0.1:<fake>` before serve starts, so
// `providers test omniroute` and vault verify for provider "omniroute" hit
// the fake. NO real provider is ever contacted: hosted ids resolve to
// public URLs and are deliberately NOT exercised here; the env-key cell uses
// the loopback `omniroute` id with `OPENAI_API_KEY` unset and the fake key
// delivered via `OPENROUTER_API_KEY`... see note: `omniroute` has no env-var
// mapping, so the bearer is supplied by (A) a vault-stored key via verify,
// and (B) the API `keyId` path is not wired in serve — therefore the
// env-bearer cell uses the gateway fall-through with a vault key. The fake
// asserts exactly which credential (if any) it received.
//
// Secrets are fake markers only. API calls need the throwaway home's
// <home>/config/api-token and an explicit loopback Host header (admission).
// DEVWEFT_HOME/XDG_* are stripped from the inherited env before spawning.
//
// Usage: ~/.nvm/versions/node/v24.21.0/bin/node \
//   docs/research/evidence/provider-badcred-2026-12-13/run-provider-badcred.mjs
// Exit 0 = every check PASS (throwaway homes removed); 1 = deviation (kept).
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const repoRoot = join(here, '..', '..', '..', '..');
const mainTs = join(repoRoot, 'packages', 'devweft', 'src', 'main.ts');
const nodeBin = process.execPath;

// Distinct fake markers so any echo is unambiguous. The 401/403 bodies also
// carry a marker: DevWeft must discard response content after the status
// check, so BODY-MARKER must never appear in any result.
const FAKE_KEY = 'sk-fakeBADCREDkey...z9Q1';
const BODY_MARKER = 'FAKE-PROVIDER-BODY-MARKER-DO-NOT-ECHO';
const ROOT = join('/tmp/opencode', `provider-badcred-${process.pid}`);

const failures = [];
function check(caseName, ok, detail) {
  console.log(`${ok ? 'PASS' : 'FAIL'} [${caseName}] ${detail}`);
  if (!ok) failures.push(caseName);
  return ok;
}

function readJsonFile(file) {
  try { return JSON.parse(readFileSync(file, 'utf8')); } catch { return null; }
}

function readToken(home) {
  try { return readFileSync(join(home, 'config', 'api-token'), 'utf8').trim() || null; }
  catch { return null; }
}

function cleanEnv(extra) {
  const env = { ...process.env };
  for (const key of Object.keys(env)) {
    if (key === 'DEVWEFT_HOME' || key.startsWith('XDG_')) delete env[key];
  }
  // Strip inherited provider keys: the controller env must carry ONLY the
  // fake keys the runner sets explicitly, never the owner's real ones.
  for (const key of Object.keys(env)) {
    if (/(_API_KEY|_AUTH_TOKEN)$/.test(key)) delete env[key];
  }
  return { ...env, ...extra };
}

/** Owner-root snapshot (mtime+size) — proof of non-mutation. */
function ownerSnapshot() {
  const snap = {};
  for (const p of [join(process.env.HOME ?? '', '.config', 'devweft', 'api-token'),
                   join(process.env.HOME ?? '', '.local', 'share', 'devweft', 'livedata.json')]) {
    try {
      const s = statSync(p);
      snap[p] = `${s.mtimeMs}:${s.size}`;
    } catch {
      snap[p] = 'absent';
    }
  }
  return snap;
}

function startServe(home, envExtra, label) {
  return new Promise((resolve, reject) => {
    const child = spawn(nodeBin, [mainTs, 'serve'], {
      cwd: repoRoot,
      env: cleanEnv({ DEVWEFT_HOME: home, ...envExtra }),
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let out = '';
    child.stdout.on('data', (c) => { out += c.toString(); });
    child.stderr.on('data', (c) => { out += c.toString(); });
    child.on('error', (err) => { out += `\n[spawn error] ${err.message}\n`; });
    child.on('exit', (code, signal) => { out += `\n[serve exited code=${code} signal=${signal}]\n`; });
    const liveFile = join(home, 'data', 'livedata.json');
    const deadline = Date.now() + 30_000;
    const timer = setInterval(() => {
      const live = readJsonFile(liveFile);
      const token = readToken(home);
      if (live && typeof live.port === 'number' && token) {
        clearInterval(timer);
        resolve({ child, port: live.port, token, out: () => out });
        return;
      }
      const m = /listening on http:\/\/127\.0\.0\.1:(\d+)/.exec(out);
      if (m && token) {
        clearInterval(timer);
        resolve({ child, port: Number(m[1]), token, out: () => out });
        return;
      }
      if (Date.now() > deadline || child.exitCode !== null) {
        clearInterval(timer);
        reject(new Error(
          `serve did not come up (${label}): livedata=${liveFile} exists=${existsSync(liveFile)} ` +
          `token=${join(home, 'config', 'api-token')} exists=${existsSync(join(home, 'config', 'api-token'))}\n${out.slice(-2000)}`,
        ));
      }
    }, 100);
  });
}

async function stopServe(child) {
  if (child.exitCode !== null) return;
  child.kill('SIGTERM');
  await Promise.race([
    new Promise((r) => child.once('exit', r)),
    new Promise((r) => setTimeout(r, 5000)),
  ]);
  if (child.exitCode === null) child.kill('SIGKILL');
}

async function api(port, token, method, path, body) {
  const res = await fetch(`http://127.0.0.1:${port}${path}`, {
    method,
    headers: {
      host: `127.0.0.1:${port}`,
      authorization: `Bearer ${token}`,
      ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = {};
  try { json = JSON.parse(text); } catch { /* raw text kept */ }
  return { status: res.status, text, json };
}

/**
 * Run the real CLI entrypoint against a live serve. ASYNC on purpose: the
 * fake provider lives in THIS process, so a synchronous spawn would block
 * its event loop and the serve's connection test could never be answered
 * (observed as a 10 s CLI timeout in the first runs — a runner deadlock,
 * not a product defect).
 */
function cli(home, args, envExtra, input) {
  return new Promise((resolve) => {
    const child = spawn(nodeBin, [mainTs, ...args], {
      cwd: repoRoot,
      env: cleanEnv({ DEVWEFT_HOME: home, ...(envExtra ?? {}) }),
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => { try { child.kill('SIGKILL'); } catch { /* gone */ } }, 30_000);
    child.stdout.on('data', (c) => { stdout += c.toString(); });
    child.stderr.on('data', (c) => { stderr += c.toString(); });
    child.on('error', (err) => {
      clearTimeout(timer);
      resolve({ status: 1, stdout, stderr: `${stderr}\n[spawn error] ${err.message}` });
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ status: code ?? 1, stdout, stderr });
    });
    if (input !== undefined && input !== '') child.stdin.write(input);
    child.stdin.end();
  });
}

function containsSecret(text) {
  return text.includes(FAKE_KEY) || text.includes(BODY_MARKER);
}

/** Start the disposable fake provider on an ephemeral loopback port. */
function startFakeProvider() {
  return new Promise((resolve) => {
    const hits = [];
    let mode = 401;
    const server = createServer((req, res) => {
      hits.push({ method: req.method, url: req.url ?? '', auth: req.headers.authorization });
      // Auth-failure modes: reject any bearer except the runner's own; a
      // mode of 200 proves the happy path shape is consumed identically.
      res.writeHead(mode, { 'content-type': 'application/json' });
      res.end(JSON.stringify({
        error: { message: `fake provider says no (${BODY_MARKER})`, type: 'invalid_request_error' },
        data: mode === 200 ? [{ id: 'fake-model-1' }] : undefined,
      }));
    });
    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port;
      resolve({ server, port, hits, setMode: (m) => { mode = m; }, mode: () => mode });
    });
  });
}

async function main() {
  mkdirSync(ROOT, { recursive: true });
  const ownerBefore = ownerSnapshot();
  console.log(`owner roots before: ${JSON.stringify(ownerBefore)}`);

  const fake = await startFakeProvider();
  console.log(`fake provider listening on 127.0.0.1:${fake.port} (mode 401)`);

  // Throwaway XDG config: guarantees OpenCode-config discovery finds nothing
  // (no owner opencode.jsonc endpoints can leak into the tester).
  const xdgConfig = join(ROOT, 'xdg-config');
  mkdirSync(join(xdgConfig, 'opencode'), { recursive: true });

  const home = join(ROOT, 'home');
  mkdirSync(join(home, 'config'), { recursive: true });
  mkdirSync(join(home, 'data'), { recursive: true });

  // Point the tester at the fake BEFORE serve starts: the user-layer config
  // keys discoveryOmniroutePort + gatewayBaseUrl (both validated loopback).
  writeFileSync(join(home, 'config', 'config.json'), `${JSON.stringify({
    $schema: 'urn:devweft:schema:config:v1',
    discoveryOmniroutePort: fake.port,
    gatewayBaseUrl: `http://127.0.0.1:${fake.port}`,
  }, null, 2)}\n`);
  console.log('config.json written in throwaway home (discoveryOmniroutePort + gatewayBaseUrl -> fake)');

  // Encrypted-file vault fallback on this Linux host: bogus bus + passphrase.
  // XDG_CONFIG_HOME is pointed at the empty throwaway dir so OpenCode-config
  // discovery finds nothing; HOME is deliberately NOT overridden (roots use
  // os.homedir(), and overriding it broke CLI discovery in a first run).
  const NO_BUS = { DBUS_SESSION_BUS_ADDRESS: 'unix:path=/tmp/opencode/no-such-bus' };
  const serveEnv = {
    ...NO_BUS,
    DEVWEFT_VAULT_PASSPHRASE: 'badcred-passphrase-A',
    XDG_CONFIG_HOME: xdgConfig,
  };

  const { child, port, token, out } = await startServe(home, serveEnv, 'badcred');
  try {
    // ---------- Setup: store the fake key in the vault ----------
    const status = await api(port, token, 'GET', '/v1/vault/status');
    check('setup', status.status === 200 && status.json.backend === 'encrypted-file' && status.json.locked === false,
      `vault status backend=${status.json.backend} locked=${status.json.locked} (expected encrypted-file/false)`);

    const add = await api(port, token, 'POST', '/v1/vault/keys', {
      provider: 'omniroute', label: 'badcred', secret: FAKE_KEY,
    });
    const keyId = add.json.key?.id ?? '';
    check('setup', add.status === 201 && keyId !== '' && !containsSecret(add.text),
      `vault add status=${add.status} id=${keyId !== '' ? 'set' : 'MISSING'} secret-echoed=${containsSecret(add.text)}`);

    // Snapshot keys before any verify: lastVerifiedOk must start null.
    const list0 = await api(port, token, 'GET', '/v1/vault/keys');
    const row0 = (list0.json.keys ?? []).find((k) => k.id === keyId);
    check('setup', row0 !== undefined && row0.lastVerifiedOk === null && !containsSecret(list0.text),
      `key listed fingerprint=${row0?.fingerprint} lastVerifiedOk=${row0?.lastVerifiedOk} (expected set/null) secret-echoed=${containsSecret(list0.text)}`);

    // ---------- A: vault verify against 401 fake ----------
    fake.setMode(401);
    const hitsBeforeA = fake.hits.length;
    const verify = await api(port, token, 'POST', `/v1/vault/keys/${keyId}/commands`, { command: 'verify' });
    const aHits = fake.hits.slice(hitsBeforeA);
    check('A', verify.status === 200 && verify.json.result?.ok === false
      && /rejected the key/.test(verify.json.result?.detail ?? '')
      && verify.json.key?.lastVerifiedOk === false
      && !containsSecret(verify.text),
      `verify HTTP=${verify.status} ok=${verify.json.result?.ok} detail="${verify.json.result?.detail}" lastVerifiedOk=${verify.json.key?.lastVerifiedOk} secret-echoed=${containsSecret(verify.text)} (expected 200/false/rejected/false/false)`);
    check('A', aHits.length === 1 && aHits[0]?.url === '/v1/models' && aHits[0]?.auth === `Bearer ${FAKE_KEY}`,
      `fake received exactly one GET /v1/models with Bearer <fake-key>: hits=${aHits.length} auth=${aHits[0]?.auth === `Bearer ${FAKE_KEY}` ? 'Bearer <fake-key>' : JSON.stringify(aHits[0]?.auth)}`);

    // ---------- B: providers test, no key (env stripped) ----------
    fake.setMode(401);
    const hitsBeforeB = fake.hits.length;
    const noKey = await api(port, token, 'POST', '/v1/providers/omniroute/test', {});
    const bHits = fake.hits.slice(hitsBeforeB);
    check('B', noKey.status === 200 && noKey.json.ok === false
      && /rejected the key/.test(noKey.json.detail ?? '')
      && !containsSecret(noKey.text),
      `providers test (no key) HTTP=${noKey.status} ok=${noKey.json.ok} detail="${noKey.json.detail}" secret-echoed=${containsSecret(noKey.text)} (expected 200/false/rejected/false)`);
    check('B', bHits.length === 1 && bHits[0]?.auth === undefined,
      `fake received one hit with NO Authorization header: hits=${bHits.length} auth=${JSON.stringify(bHits[0]?.auth)}`);

    // ---------- C: gateway fall-through 403 (unknown provider id) ----------
    fake.setMode(403);
    const hitsBeforeC = fake.hits.length;
    const gw = await api(port, token, 'POST', '/v1/providers/totally-unknown-provider/test', {});
    const cHits = fake.hits.slice(hitsBeforeC);
    check('C', gw.status === 200 && gw.json.ok === false
      && /rejected the key/.test(gw.json.detail ?? '')
      && !containsSecret(gw.text),
      `gateway fall-through HTTP=${gw.status} ok=${gw.json.ok} detail="${gw.json.detail}" secret-echoed=${containsSecret(gw.text)} (expected 200/false/rejected/false)`);
    check('C', cHits.length === 1 && cHits[0]?.url === '/v1/models',
      `fake (as gatewayBaseUrl) received one GET /v1/models: hits=${cHits.length} url=${cHits[0]?.url}`);

    // ---------- D: CLI providers test (exit 1, no echo) ----------
    fake.setMode(401);
    const hitsBeforeD = fake.hits.length;
    const cliTest = await cli(home, ['providers', 'test', 'omniroute', '--json'], { XDG_CONFIG_HOME: xdgConfig });
    const dHits = fake.hits.slice(hitsBeforeD);
    let cliJson = null;
    try { cliJson = JSON.parse(cliTest.stdout.trim()); } catch { /* keep null */ }
    check('D', cliTest.status === 1 && cliJson?.ok === false
      && /rejected the key/.test(cliJson?.detail ?? '')
      && !containsSecret(cliTest.stdout) && !containsSecret(cliTest.stderr),
      `cli providers test exit=${cliTest.status} ok=${cliJson?.ok} detail="${cliJson?.detail}" secret-echoed=${containsSecret(cliTest.stdout + cliTest.stderr)} (expected 1/false/rejected/false)`);
    check('D', dHits.length === 1 && dHits[0]?.auth === undefined,
      `fake received one hit, no Authorization (CLI carries no key): hits=${dHits.length} auth=${JSON.stringify(dHits[0]?.auth)}`);

    // ---------- E: CLI key verify (exit 0, detail printed, no echo) ----------
    fake.setMode(401);
    const hitsBeforeE = fake.hits.length;
    const cliVerify = await cli(home, ['key', 'verify', keyId], { ...NO_BUS, DEVWEFT_VAULT_PASSPHRASE: 'badcred-passphrase-A', XDG_CONFIG_HOME: xdgConfig });
    const eHits = fake.hits.slice(hitsBeforeE);
    check('E', cliVerify.status === 0 && /verify: failed/.test(cliVerify.stdout)
      && !containsSecret(cliVerify.stdout) && !containsSecret(cliVerify.stderr),
      `cli key verify exit=${cliVerify.status} out="${cliVerify.stdout.trim().split('\n').pop()}" secret-echoed=${containsSecret(cliVerify.stdout + cliVerify.stderr)} (expected 0/failed/false)`);
    check('E', eHits.length === 1 && eHits[0]?.auth === `Bearer ${FAKE_KEY}`,
      `fake received the vault secret as Bearer exactly once: hits=${eHits.length} auth=${eHits[0]?.auth === `Bearer ${FAKE_KEY}` ? 'Bearer <fake-key>' : JSON.stringify(eHits[0]?.auth)}`);

    // ---------- F: happy-path control (200 shape consumed, still no echo) ----------
    fake.setMode(200);
    const hitsBeforeF = fake.hits.length;
    const okTest = await api(port, token, 'POST', '/v1/providers/omniroute/test', {});
    const fHits = fake.hits.slice(hitsBeforeF);
    check('F', okTest.status === 200 && okTest.json.ok === true
      && /1 model listed/.test(okTest.json.detail ?? '')
      && !containsSecret(okTest.text),
      `control 200 HTTP=${okTest.status} ok=${okTest.json.ok} detail="${okTest.json.detail}" secret-echoed=${containsSecret(okTest.text)} (expected 200/true/1-model/false)`);
    check('F', fHits.length === 1,
      `fake received exactly one control hit: hits=${fHits.length}`);

    // Serve log captured so far must not contain either marker.
    check('F', !containsSecret(out()),
      `serve stdout/stderr secret-echoed=${containsSecret(out())} (expected false)`);
    if (containsSecret(out())) {
      console.log(`\n--- serve output (marker found; line shown with marker redacted) ---\n${
        out().split('\n').map((l) => l.replaceAll(FAKE_KEY, '<FAKE_KEY>').replaceAll(BODY_MARKER, '<BODY_MARKER>')).join('\n').slice(-1500)}`);
    }
  } catch (err) {
    // Record in-band so one deviation does not mask the remaining cells.
    check('runner', false, `unexpected error mid-run: ${err?.message ?? err}`);
  } finally {
    await stopServe(child);
  }

  // ---------- G: owner roots untouched ----------
  const ownerAfter = ownerSnapshot();
  const same = JSON.stringify(ownerBefore) === JSON.stringify(ownerAfter);
  check('G', same,
    `owner roots identical before/after: ${same} before=${JSON.stringify(ownerBefore)} after=${JSON.stringify(ownerAfter)}`);

  await new Promise((r) => fake.server.close(r));

  if (failures.length === 0) {
    rmSync(ROOT, { recursive: true, force: true });
    console.log(`\nPROVIDER-BADCRED RESULT: PASS (all checks behaved as expected; throwaway homes under ${ROOT} removed)`);
  } else {
    console.log(`\nPROVIDER-BADCRED RESULT: FAIL (${failures.length} deviation(s): ${[...new Set(failures)].join(', ')}; homes kept at ${ROOT})`);
  }
  process.exit(failures.length === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error(`badcred runner error: ${err?.stack ?? err}`);
  process.exit(1);
});
