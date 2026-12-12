// IMPL-VAULT-FAIL live failure-matrix exercise (2026-12-13 evidence).
//
// Exercises the REAL serve path (packages/devweft/src/main.ts serve) five
// times against disposable DEVWEFT_HOME dirs under /tmp/opencode only:
//   A. locked vault     — no DEVWEFT_VAULT_PASSPHRASE, no usable secret-tool
//                         (backend `unavailable`): add must be refused.
//   B. wrong passphrase — vault written under passphrase A, serve restarted
//                         under passphrase B over the same home: secret
//                         reads (verify) must be refused.
//   C. encrypted-file fallback — secret-tool unreachable (bogus D-Bus) +
//                         DEVWEFT_VAULT_PASSPHRASE set: backend must be
//                         `encrypted-file`, add/list/export/import work.
//   D. empty passphrase — DEVWEFT_VAULT_PASSPHRASE="" must stay
//                         `unavailable` (never a silent downgrade).
//   E. no controller    — `key list` with nothing listening exits 4.
//
// API calls carry the bearer token read from the throwaway home's
// `<data>/config/api-token` (the same file the real CLI reads) and an
// explicit Host header (admission requires the loopback authority).
// Secrets are fake (`sk-fakeMatrix...`). Real owner credentials,
// ~/.devweft and production vaults are never touched.
//
// Usage:
//   node docs/research/evidence/vault-failure-matrix-2026-12-13/run-matrix.mjs
// Exit 0 = every case behaved as expected; 1 = a case deviated (homes kept).
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const repoRoot = join(here, '..', '..', '..', '..');
const mainTs = join(repoRoot, 'packages', 'devweft', 'src', 'main.ts');
const nodeBin = process.execPath;
const SECRET = 'sk-fakeMatrixSecret...a9F2';
const ROOT = join('/tmp/opencode', `vault-fail-matrix-${process.pid}`);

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
  // One-folder DEVWEFT_HOME: config root is <home>/config (platform/roots.ts).
  try { return readFileSync(join(home, 'config', 'api-token'), 'utf8').trim() || null; }
  catch { return null; }
}

/** Ambient XDG/HOME-derived roots must never leak into a throwaway home. */
function cleanEnv(extra) {
  const env = { ...process.env };
  for (const key of Object.keys(env)) {
    if (key === 'DEVWEFT_HOME' || key.startsWith('XDG_')) delete env[key];
  }
  return { ...env, ...extra };
}

/** Start `serve` in home; resolves once livedata.json + token exist. */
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
    const liveFile = join(home, 'data', 'livedata.json');
    const deadline = Date.now() + 30_000;
    const timer = setInterval(() => {
      const live = readJsonFile(liveFile);
      const token = readToken(home);
      if (live && typeof live.port === 'number' && token) {
        clearInterval(timer);
        resolve({ child, port: live.port, token });
        return;
      }
      // Fallback: serve prints its bound port; poll for the token file too.
      const m = /listening on http:\/\/127\.0\.0\.1:(\d+)/.exec(out);
      if (m && token) {
        clearInterval(timer);
        resolve({ child, port: Number(m[1]), token });
        return;
      }
      if (Date.now() > deadline || child.exitCode !== null) {
        clearInterval(timer);
        // Name exactly what was (not) found so a failure is diagnosable.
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

/** Run the real CLI entrypoint against a live serve (or none). */
function cli(home, args, input) {
  const res = spawnSync(nodeBin, [mainTs, ...args], {
    cwd: repoRoot,
    env: cleanEnv({ DEVWEFT_HOME: home }),
    input: input ?? '',
    encoding: 'utf8',
    timeout: 30_000,
  });
  return { status: res.status ?? 1, stdout: res.stdout ?? '', stderr: res.stderr ?? '' };
}

async function main() {
  mkdirSync(ROOT, { recursive: true });
  // Force the Linux encrypted-file fallback: point the session bus at a
  // nonexistent socket so any secret-tool probe cannot answer. On hosts
  // without secret-tool this is a no-op (still fallback/unavailable).
  const NO_BUS = { DBUS_SESSION_BUS_ADDRESS: 'unix:path=/tmp/opencode/no-such-bus' };

  // ---------- Case A: locked vault (no passphrase) refuses ----------
  {
    const home = join(ROOT, 'a-locked');
    mkdirSync(home, { recursive: true });
    const env = { ...NO_BUS };
    delete env.DEVWEFT_VAULT_PASSPHRASE;
    const { child, port, token } = await startServe(home, env, 'A locked');
    try {
      const status = await api(port, token, 'GET', '/v1/vault/status');
      check('A', status.status === 200 && status.json.backend === 'unavailable' && status.json.locked === true,
        `status backend=${status.json.backend} locked=${status.json.locked} (expected unavailable/true)`);
      const add = await api(port, token, 'POST', '/v1/vault/keys', { provider: 'openai', label: 'main', secret: SECRET });
      check('A', add.status === 503 && !add.text.includes(SECRET),
        `add refused status=${add.status} secret-echoed=${add.text.includes(SECRET)} (expected 503/false)`);
      const list = await api(port, token, 'GET', '/v1/vault/keys');
      check('A', list.status === 200 && Array.isArray(list.json.keys) && list.json.keys.length === 0,
        `list after refusal keys=${list.json.keys?.length} (expected 0)`);
      const viaCli = cli(home, ['key', 'list']);
      check('A', viaCli.status === 0 && viaCli.stdout.includes('(no vault keys)'),
        `cli key list exit=${viaCli.status} out="${viaCli.stdout.trim()}" (expected 0/(no vault keys))`);
    } finally {
      await stopServe(child);
    }
  }

  // ---------- Case C: encrypted-file fallback happy path (builds B's home)
  const homeC = join(ROOT, 'c-fallback');
  mkdirSync(homeC, { recursive: true });
  const passEnv = { ...NO_BUS, DEVWEFT_VAULT_PASSPHRASE: 'matrix-passphrase-A' };
  let bundle = '';
  let keyId = '';
  {
    const { child, port, token } = await startServe(homeC, passEnv, 'C fallback');
    try {
      const status = await api(port, token, 'GET', '/v1/vault/status');
      check('C', status.status === 200 && status.json.backend === 'encrypted-file' && status.json.locked === false,
        `status backend=${status.json.backend} locked=${status.json.locked} (expected encrypted-file/false)`);
      check('C', /fallback/.test(status.json.detail ?? ''),
        `detail warns fallback: "${status.json.detail}"`);
      const add = await api(port, token, 'POST', '/v1/vault/keys', { provider: 'openai', label: 'main', secret: SECRET });
      keyId = add.json.key?.id ?? '';
      check('C', add.status === 201 && keyId !== '' && !add.text.includes(SECRET),
        `add status=${add.status} id=${keyId !== '' ? 'set' : 'MISSING'} secret-echoed=${add.text.includes(SECRET)}`);
      const encFile = join(homeC, 'data', 'vault', 'fallback', `${keyId}.enc`);
      const mode = existsSync(encFile) ? (statSync(encFile).mode & 0o777).toString(8) : 'absent';
      check('C', mode === '600', `fallback file mode=${mode} (expected 600)`);
      const list = await api(port, token, 'GET', '/v1/vault/keys');
      check('C', list.json.keys?.[0]?.fingerprint === '…a9F2' && !list.text.includes(SECRET),
        `list fingerprint=${list.json.keys?.[0]?.fingerprint} secret-echoed=${list.text.includes(SECRET)}`);
      const exported = await api(port, token, 'POST', '/v1/vault/export', { passphrase: 'bundle-passphrase' });
      bundle = exported.json.file ?? '';
      check('C', exported.status === 200 && bundle !== '' && !exported.text.includes(SECRET),
        `export status=${exported.status} bundle-bytes=${bundle.length} secret-echoed=${exported.text.includes(SECRET)}`);
      // CLI round trip against the live serve (secret arrives on stdin).
      const cliAdd = cli(homeC, ['key', 'add', 'anthropic', '--label', 'cli-key'], `${SECRET}\n`);
      check('C', cliAdd.status === 0 && cliAdd.stdout.includes('anthropic'),
        `cli key add exit=${cliAdd.status} out="${cliAdd.stdout.trim()}"`);
    } finally {
      await stopServe(child);
    }
  }

  // ---------- Case B: restart under the WRONG passphrase ----------
  {
    const wrongEnv = { ...NO_BUS, DEVWEFT_VAULT_PASSPHRASE: 'matrix-passphrase-WRONG' };
    const { child, port, token } = await startServe(homeC, wrongEnv, 'B wrong-passphrase');
    try {
      const status = await api(port, token, 'GET', '/v1/vault/status');
      check('B', status.json.backend === 'encrypted-file' && status.json.locked === false,
        `status backend=${status.json.backend} locked=${status.json.locked} (passphrase present, so not "locked")`);
      const list = await api(port, token, 'GET', '/v1/vault/keys');
      check('B', (list.json.keys?.length ?? 0) >= 1,
        `metadata still listable keys=${list.json.keys?.length} (metadata holds no secret)`);
      const verify = await api(port, token, 'POST', `/v1/vault/keys/${keyId}/commands`, { command: 'verify' });
      check('B', verify.status === 503 && !verify.text.includes(SECRET),
        `verify refused status=${verify.status} secret-echoed=${verify.text.includes(SECRET)} (expected 503/false)`);
      const wrongImport = await api(port, token, 'POST', '/v1/vault/import', { file: bundle, passphrase: 'not-bundle-passphrase' });
      check('B', wrongImport.status === 400 && !wrongImport.text.includes(SECRET),
        `import wrong passphrase status=${wrongImport.status} secret-echoed=${wrongImport.text.includes(SECRET)} (expected 400/false)`);
    } finally {
      await stopServe(child);
    }
  }

  // ---------- Case D: empty DEVWEFT_VAULT_PASSPHRASE stays unavailable ----------
  {
    const home = join(ROOT, 'd-empty-pass');
    mkdirSync(home, { recursive: true });
    const { child, port, token } = await startServe(home, { ...NO_BUS, DEVWEFT_VAULT_PASSPHRASE: '' }, 'D empty-pass');
    try {
      const status = await api(port, token, 'GET', '/v1/vault/status');
      check('D', status.json.backend === 'unavailable' && status.json.locked === true,
        `status backend=${status.json.backend} locked=${status.json.locked} (expected unavailable/true)`);
      const add = await api(port, token, 'POST', '/v1/vault/keys', { provider: 'openai', label: 'main', secret: SECRET });
      check('D', add.status === 503, `add refused status=${add.status} (expected 503)`);
    } finally {
      await stopServe(child);
    }
  }

  // ---------- Case E: CLI with no controller = standard unreachable (exit 4) ----------
  {
    const emptyHome = join(ROOT, 'e-no-controller');
    mkdirSync(emptyHome, { recursive: true });
    const res = cli(emptyHome, ['key', 'list']);
    check('E', res.status === 4,
      `cli key list (no controller) exit=${res.status} (expected 4)`);
  }

  // Dispose of the throwaway homes only on success (fake secrets); on
  // failure keep them for inspection. Never touches ~/.devweft.
  if (failures.length === 0) {
    rmSync(ROOT, { recursive: true, force: true });
    console.log(`\nMATRIX RESULT: PASS (all cases behaved as expected; throwaway homes under ${ROOT} removed)`);
  } else {
    console.log(`\nMATRIX RESULT: FAIL (${failures.length} deviation(s): ${[...new Set(failures)].join(', ')}; homes kept at ${ROOT})`);
  }
  process.exit(failures.length === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error(`matrix runner error: ${err?.stack ?? err}`);
  process.exit(1);
});
