import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import http from 'node:http';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { createApiServer, requireBearerToken } from '../api/index.ts';
import type { ApiServer } from '../api/index.ts';
import { Platform } from '../platform/index.ts';
import type { DataRoots } from '../platform/index.ts';
import { runRemoteAccessCommand } from './remote-access.ts';
import type { RemoteAccessApiClient } from './remote-access.ts';
import { parseServeRemoteHosts } from './serve.ts';
import { runDoctor } from './doctor.ts';
import { runCli } from './index.ts';
import type { CliIo } from './index.ts';
import { EXIT_OK, EXIT_USAGE, EXIT_NOT_ADMITTED, EXIT_UNREACHABLE } from './client.ts';
import type { ClientOutcome } from './client.ts';

// M7-03 (ADR-027, DW-019): `devweft remote-access pair|status|revoke` is a
// loopback client only — it never opens the store (ADR-017); pairing
// issuance, status and revocation are local-scope server-side (ADR-018).
// The serve-time allowlist comes from --remote-host / DEVWEFT_REMOTE_HOSTS
// only (ADR-031), never a config file.

const REMOTE_HOST = 'dw-phone.tailnet.example.test';
const REMOTE_ORIGIN = `https://${REMOTE_HOST}`;
const T0 = 1_800_000_000_000;
const FIVE_MIN = 5 * 60_000;
const TWELVE_H = 12 * 3_600_000;

const hashOf = (value: string): string => createHash('sha256').update(value).digest('hex');

interface IoCapture {
  io: CliIo;
  stdout: string[];
  stderr: string[];
}

function captureIo(env: Record<string, string | undefined> = {}): IoCapture {
  const stdout: string[] = [];
  const stderr: string[] = [];
  const io: CliIo = {
    stdout: (t) => { stdout.push(t); },
    stderr: (t) => { stderr.push(t); },
    prompt: async () => '',
    cwd: tmpdir(),
    env,
  };
  return { io, stdout, stderr };
}

function rootsFor(home: string): DataRoots {
  return Platform.paths({ home, env: {}, cwd: home });
}

// ---------------------------------------------------------------------------
// Stub-client unit tests
// ---------------------------------------------------------------------------

interface RecordedCall {
  method: string;
  path: string;
  body?: unknown;
}

function stubClient(handler: (call: RecordedCall) => ClientOutcome<unknown>): { client: RemoteAccessApiClient; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const client: RemoteAccessApiClient = {
    async request<T>(method: string, path: string, body?: unknown): Promise<ClientOutcome<T>> {
      const call: RecordedCall = { method, path, ...(body !== undefined ? { body } : {}) };
      calls.push(call);
      return handler(call) as ClientOutcome<T>;
    },
  };
  return { client, calls };
}

test('pair prints the issued code and its 5-minute expiry (scenario: Pairing codes are local, single-use, 5-minute)', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-ra-pair-'));
  try {
    const { client, calls } = stubClient(() => ({ ok: true, value: { code: 'AbC123xyz_-test', expiresAt: T0 + FIVE_MIN } }));
    const cap = captureIo();
    const code = await runRemoteAccessCommand({ roots: rootsFor(home), args: ['pair'], json: false, client }, cap.io);
    assert.equal(code, EXIT_OK);
    assert.deepEqual(calls, [{ method: 'POST', path: '/v1/remote/pairing', body: {} }]);
    const out = cap.stdout.join('');
    assert.ok(out.includes('pairing code: AbC123xyz_-test'), out);
    assert.ok(out.includes(new Date(T0 + FIVE_MIN).toISOString()), out);
  } finally { rmSync(home, { recursive: true, force: true }); }
});

test('pair --json emits the code object (scenario: Pairing codes are local, single-use, 5-minute)', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-ra-pairjson-'));
  try {
    const { client } = stubClient(() => ({ ok: true, value: { code: 'jsoncode1234567', expiresAt: T0 + FIVE_MIN } }));
    const cap = captureIo();
    const code = await runRemoteAccessCommand({ roots: rootsFor(home), args: ['pair', '--json'], json: true, client }, cap.io);
    assert.equal(code, EXIT_OK);
    const parsed = JSON.parse(cap.stdout.join('').trim()) as Record<string, unknown>;
    assert.equal(parsed.code, 'jsoncode1234567');
    assert.equal(parsed.expiresAt, T0 + FIVE_MIN);
  } finally { rmSync(home, { recursive: true, force: true }); }
});

test('status prints mode on, hosts and active sessions (scenario: Remote state is shown locally)', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-ra-status-'));
  try {
    const idHash = hashOf('session-status');
    const { client, calls } = stubClient(() => ({
      ok: true,
      value: {
        enabled: true,
        allowedHosts: [REMOTE_HOST],
        sessions: [{ idHash, createdAt: T0, expiresAt: T0 + TWELVE_H }],
      },
    }));
    const cap = captureIo();
    const code = await runRemoteAccessCommand({ roots: rootsFor(home), args: ['status'], json: false, client }, cap.io);
    assert.equal(code, EXIT_OK);
    assert.deepEqual(calls, [{ method: 'GET', path: '/v1/remote/access' }]);
    const out = cap.stdout.join('');
    assert.ok(out.includes('remote mode: on'), out);
    assert.ok(out.includes(REMOTE_HOST), out);
    assert.ok(out.includes(idHash), out);
    assert.ok(out.includes(new Date(T0 + TWELVE_H).toISOString()), out);
  } finally { rmSync(home, { recursive: true, force: true }); }
});

test('status shows off when remote mode is disabled (scenario: Remote mode off is shown as off)', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-ra-off-'));
  try {
    const { client } = stubClient(() => ({ ok: true, value: { enabled: false, allowedHosts: [], sessions: [] } }));
    const cap = captureIo();
    const code = await runRemoteAccessCommand({ roots: rootsFor(home), args: ['status'], json: false, client }, cap.io);
    assert.equal(code, EXIT_OK);
    const out = cap.stdout.join('');
    assert.ok(out.includes('remote mode: off'), out);
  } finally { rmSync(home, { recursive: true, force: true }); }
});

test('revoke <idHash> posts the hash and confirms (scenario: Revoking one session closes its streams)', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-ra-revoke-'));
  try {
    const idHash = hashOf('session-revoke');
    const { client, calls } = stubClient(() => ({ ok: true, value: { revoked: 1 } }));
    const cap = captureIo();
    const code = await runRemoteAccessCommand({ roots: rootsFor(home), args: ['revoke', idHash], json: false, client }, cap.io);
    assert.equal(code, EXIT_OK);
    assert.deepEqual(calls, [{ method: 'POST', path: '/v1/remote/revoke', body: { idHash } }]);
    assert.ok(cap.stdout.join('').includes(`revoked remote session ${idHash}`), cap.stdout.join(''));
  } finally { rmSync(home, { recursive: true, force: true }); }
});

test('revoke --all posts { all: true } and reports the count (scenario: Revoking all sessions closes every remote stream)', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-ra-revokeall-'));
  try {
    const { client, calls } = stubClient(() => ({ ok: true, value: { revoked: 3 } }));
    const cap = captureIo();
    const code = await runRemoteAccessCommand({ roots: rootsFor(home), args: ['revoke', '--all'], json: false, client }, cap.io);
    assert.equal(code, EXIT_OK);
    assert.deepEqual(calls, [{ method: 'POST', path: '/v1/remote/revoke', body: { all: true } }]);
    assert.ok(cap.stdout.join('').includes('revoked 3 remote session(s)'), cap.stdout.join(''));
  } finally { rmSync(home, { recursive: true, force: true }); }
});

test('usage errors exit 2 without any API call', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-ra-usage-'));
  try {
    const roots = rootsFor(home);
    for (const args of [[], ['bogus'], ['pair', 'extra'], ['status', 'extra'], ['revoke'], ['revoke', 'a', 'b'], ['revoke', '--all', 'somehash']]) {
      const { client, calls } = stubClient(() => ({ ok: true, value: {} }));
      const cap = captureIo();
      const code = await runRemoteAccessCommand({ roots, args, json: false, client }, cap.io);
      assert.equal(code, EXIT_USAGE, args.join(' '));
      assert.equal(calls.length, 0, `no API call for usage error: ${args.join(' ')}`);
      assert.ok(cap.stderr.join('').includes('Usage: devweft remote-access'), args.join(' '));
    }
  } finally { rmSync(home, { recursive: true, force: true }); }
});

test('client failures pass through their exit codes (not admitted = 3)', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-ra-fail-'));
  try {
    const { client } = stubClient(() => ({ ok: false, exitCode: EXIT_NOT_ADMITTED, message: 'not admitted: insufficient scope' }));
    const cap = captureIo();
    const code = await runRemoteAccessCommand({ roots: rootsFor(home), args: ['pair'], json: false, client }, cap.io);
    assert.equal(code, EXIT_NOT_ADMITTED);
    assert.ok(cap.stderr.join('').includes('not admitted'), cap.stderr.join(''));
  } finally { rmSync(home, { recursive: true, force: true }); }
});

test('with no controller running the command fails unreachable (exit 4), never a store fallback', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-ra-nocontroller-'));
  try {
    const roots = rootsFor(home);
    Platform.ensureRoots(roots);
    const cap = captureIo();
    const code = await runRemoteAccessCommand({ roots, args: ['pair'], json: false }, cap.io);
    assert.equal(code, EXIT_UNREACHABLE);
    assert.ok(cap.stderr.join('').includes('unreachable'), cap.stderr.join(''));
  } finally { rmSync(home, { recursive: true, force: true }); }
});

// ---------------------------------------------------------------------------
// Serve-time allowlist parsing
// ---------------------------------------------------------------------------

test('parseServeRemoteHosts reads flags (repeatable, =, comma lists) and env; never a config file', () => {
  assert.deepEqual(parseServeRemoteHosts([], {}), []);
  assert.deepEqual(
    parseServeRemoteHosts(['--remote-host', 'a.example.test'], {}),
    ['a.example.test'],
  );
  assert.deepEqual(
    parseServeRemoteHosts(['--remote-host=a.example.test', '--remote-host', 'b.example.test,c.example.test'], {}),
    ['a.example.test', 'b.example.test', 'c.example.test'],
  );
  assert.deepEqual(
    parseServeRemoteHosts([], { DEVWEFT_REMOTE_HOSTS: 'env1.example.test, env2.example.test' }),
    ['env1.example.test', 'env2.example.test'],
  );
  // Env first, flags appended; de-duplicated case-insensitively.
  assert.deepEqual(
    parseServeRemoteHosts(['--remote-host', 'ENV1.example.test', '--remote-host', 'extra.example.test'], { DEVWEFT_REMOTE_HOSTS: 'env1.example.test' }),
    ['env1.example.test', 'extra.example.test'],
  );
  // Scheme prefix stripped defensively; empty values dropped.
  assert.deepEqual(
    parseServeRemoteHosts(['--remote-host', 'https://a.example.test', '--remote-host='], {}),
    ['a.example.test'],
  );
  // A trailing flag with no value is ignored, not an error here (serve
  // validation of unknown flags is out of scope for the parser).
  assert.deepEqual(parseServeRemoteHosts(['--remote-host'], {}), []);
});

// ---------------------------------------------------------------------------
// End-to-end against a real controller (remote mode on)
// ---------------------------------------------------------------------------

interface Fixture {
  home: string;
  roots: DataRoots;
  store: Store;
  server: ApiServer;
  port: number;
  token: string;
  nowMs: number;
}

async function setupE2e(remoteOn = true): Promise<Fixture> {
  const home = mkdtempSync(join(tmpdir(), 'devweft-ra-e2e-'));
  const roots = Platform.paths({ home, env: {}, cwd: home });
  Platform.ensureRoots(roots);
  let nowMs = T0;
  const store = openStore(join(roots.data, 'devweft.db'), { now: () => nowMs });
  const tokenFile = join(roots.config, 'api-token');
  const server = createApiServer({
    store,
    tokenFile,
    now: () => nowMs,
    ...(remoteOn ? { remoteAccess: { allowedHosts: [REMOTE_HOST] } } : {}),
  });
  const { port } = await server.listen();
  const token = requireBearerToken(tokenFile);
  // Default discovery for LoopbackClient: <data>/livedata.json + <config>/api-token.
  mkdirSync(roots.data, { recursive: true });
  writeFileSync(join(roots.data, 'livedata.json'), JSON.stringify({ port, pid: process.pid }), { mode: 0o600 });
  const fixture: Fixture = { home, roots, store, server, port, token, nowMs };
  Object.defineProperty(fixture, 'nowMs', {
    get: () => nowMs,
    set: (v: number) => { nowMs = v; },
  });
  return fixture;
}

async function teardownE2e(f: Fixture): Promise<void> {
  await f.server.close();
  f.store.close();
  rmSync(f.home, { recursive: true, force: true });
}

function rawRequest(port: number, method: string, path: string, opts: { host?: string; headers?: Record<string, string>; body?: string } = {}): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        host: '127.0.0.1',
        port,
        method,
        path,
        headers: { host: opts.host ?? `127.0.0.1:${port}`, ...(opts.headers ?? {}) },
      },
      (res) => {
        let data = '';
        res.on('data', (c: Buffer) => { data += c.toString('utf8'); });
        res.on('end', () => resolve({ status: res.statusCode ?? 0, body: data }));
      },
    );
    req.on('error', reject);
    req.end(opts.body);
  });
}

test('e2e: pair via CLI, redeem remotely, status via CLI, revoke via CLI (scenario: Pairing code redeemed for a session / Remote state is shown locally)', async () => {
  const f = await setupE2e(true);
  try {
    // 1) pair (local): prints the code.
    const capPair = captureIo();
    assert.equal(await runRemoteAccessCommand({ roots: f.roots, args: ['pair'], json: false }, capPair.io), EXIT_OK);
    const pairOut = capPair.stdout.join('');
    const codeMatch = /pairing code: (\S+)/.exec(pairOut);
    assert.ok(codeMatch, pairOut);
    const pairingCode = codeMatch[1] as string;

    // 2) redeem on the allowed remote Host with https Origin.
    const redeem = await rawRequest(f.port, 'POST', '/v1/remote/pair', {
      host: REMOTE_HOST,
      headers: { origin: REMOTE_ORIGIN, 'content-type': 'application/json' },
      body: JSON.stringify({ code: pairingCode }),
    });
    assert.equal(redeem.status, 200, redeem.body);

    // 3) status via CLI shows one active session.
    const capStatus = captureIo();
    assert.equal(await runRemoteAccessCommand({ roots: f.roots, args: ['status'], json: false }, capStatus.io), EXIT_OK);
    const statusOut = capStatus.stdout.join('');
    assert.ok(statusOut.includes('remote mode: on'), statusOut);
    assert.ok(statusOut.includes(REMOTE_HOST), statusOut);
    const sessions = f.store.listRemoteSessions();
    assert.equal(sessions.length, 1);
    assert.ok(statusOut.includes(sessions[0]?.idHash as string), statusOut);

    // 4) revoke via CLI; the session row is gone.
    const capRevoke = captureIo();
    assert.equal(
      await runRemoteAccessCommand({ roots: f.roots, args: ['revoke', sessions[0]?.idHash as string], json: false }, capRevoke.io),
      EXIT_OK,
    );
    assert.equal(f.store.listRemoteSessions().length, 0);
  } finally { await teardownE2e(f); }
});

test('e2e: status via CLI reports remote mode off when serve had no allowlist (scenario: Remote mode off is shown as off)', async () => {
  const f = await setupE2e(false);
  try {
    const cap = captureIo();
    assert.equal(await runRemoteAccessCommand({ roots: f.roots, args: ['status'], json: false }, cap.io), EXIT_OK);
    assert.ok(cap.stdout.join('').includes('remote mode: off'), cap.stdout.join(''));
  } finally { await teardownE2e(f); }
});

// ---------------------------------------------------------------------------
// Doctor
// ---------------------------------------------------------------------------

test('doctor shows remote mode per its own flag/env when no controller is reachable, honestly', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-ra-doctor-'));
  try {
    const roots = rootsFor(home);
    Platform.ensureRoots(roots);

    // Off by default.
    const capOff = captureIo();
    assert.equal(await runDoctor({ roots, home, bundle: false, json: false, cwd: home }, capOff.io), EXIT_OK);
    assert.ok(capOff.stdout.join('').includes('remote-access: off'), capOff.stdout.join(''));

    // On via flag/env (this invocation), controller unreachable: honest
    // "unknown" for sessions.
    const capOn = captureIo();
    assert.equal(
      await runDoctor({ roots, home, bundle: false, json: false, cwd: home, remoteHosts: [REMOTE_HOST] }, capOn.io),
      EXIT_OK,
    );
    const out = capOn.stdout.join('');
    assert.ok(out.includes(`remote-access: on (hosts: ${REMOTE_HOST})`), out);
    assert.ok(out.includes('sessions: unknown'), out);

    // JSON mode exposes the same state.
    const capJson = captureIo();
    assert.equal(
      await runDoctor({ roots, home, bundle: false, json: true, cwd: home, remoteHosts: [REMOTE_HOST] }, capJson.io),
      EXIT_OK,
    );
    const parsed = JSON.parse(capJson.stdout.join('').trim()) as { remoteAccess?: Record<string, unknown> };
    assert.equal(parsed.remoteAccess?.enabled, true);
    assert.deepEqual(parsed.remoteAccess?.allowedHosts, [REMOTE_HOST]);
    assert.deepEqual(parsed.remoteAccess?.sessions, []);
    assert.equal(parsed.remoteAccess?.source, 'configured');
  } finally { rmSync(home, { recursive: true, force: true }); }
});

test('doctor shows authoritative remote state from the controller API when reachable', async () => {
  const f = await setupE2e(true);
  try {
    // Create one active session directly through the API (issue + redeem).
    const issued = await rawRequest(f.port, 'POST', '/v1/remote/pairing', {
      headers: { authorization: `Bearer ${f.token}`, 'content-type': 'application/json' },
      body: '{}',
    });
    assert.equal(issued.status, 201, issued.body);
    const pairingCode = (JSON.parse(issued.body) as { code: string }).code;
    const redeemed = await rawRequest(f.port, 'POST', '/v1/remote/pair', {
      host: REMOTE_HOST,
      headers: { origin: REMOTE_ORIGIN, 'content-type': 'application/json' },
      body: JSON.stringify({ code: pairingCode }),
    });
    assert.equal(redeemed.status, 200, redeemed.body);
    const sessions = f.store.listRemoteSessions();
    assert.equal(sessions.length, 1);

    const cap = captureIo();
    // Note: no remoteHosts passed — the controller is authoritative.
    assert.equal(await runDoctor({ roots: f.roots, home: f.home, bundle: false, json: false, cwd: f.home }, cap.io), EXIT_OK);
    const out = cap.stdout.join('');
    assert.ok(out.includes(`remote-access: on (hosts: ${REMOTE_HOST})`), out);
    assert.ok(out.includes(sessions[0]?.idHash as string), out);
    assert.ok(out.includes(new Date(T0 + TWELVE_H).toISOString()), out);
  } finally { await teardownE2e(f); }
});

test('runCli dispatches remote-access and doctor --remote-host (scenario: Remote state is shown locally)', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-ra-clidispatch-'));
  try {
    const env: Record<string, string> = {
      HOME: home,
      DEVWEFT_HOME: home,
      PATH: process.env.PATH ?? '',
    };

    // doctor with the flag: on, hosts shown, no controller reachable.
    const capDoctor = captureIo(env);
    const doctorRes = await runCli(['doctor', '--remote-host', REMOTE_HOST], capDoctor.io);
    assert.equal(doctorRes.code, EXIT_OK);
    assert.ok(capDoctor.stdout.join('').includes(`remote-access: on (hosts: ${REMOTE_HOST})`), capDoctor.stdout.join(''));

    // doctor with the env var: same.
    const capDoctorEnv = captureIo({ ...env, DEVWEFT_REMOTE_HOSTS: REMOTE_HOST });
    const doctorEnvRes = await runCli(['doctor'], capDoctorEnv.io);
    assert.equal(doctorEnvRes.code, EXIT_OK);
    assert.ok(capDoctorEnv.stdout.join('').includes(`remote-access: on (hosts: ${REMOTE_HOST})`), capDoctorEnv.stdout.join(''));

    // remote-access with no controller: unreachable exit 4.
    const capRa = captureIo(env);
    const raRes = await runCli(['remote-access', 'status'], capRa.io);
    assert.equal(raRes.code, EXIT_UNREACHABLE);

    // --help lists the command.
    const capHelp = captureIo(env);
    const helpRes = await runCli(['remote-access', '--help'], capHelp.io);
    assert.equal(helpRes.code, EXIT_OK);
    assert.ok(capHelp.stdout.join('').includes('remote-access pair|status|revoke'), capHelp.stdout.join(''));
  } finally { rmSync(home, { recursive: true, force: true }); }
});
