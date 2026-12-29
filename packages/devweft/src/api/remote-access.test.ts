import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import http from 'node:http';
import { networkInterfaces } from 'node:os';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { createRedactor } from '../log/index.ts';
import { createApiServer, requireBearerToken } from './index.ts';
import type { ApiServer, TaskCommandHandler, TaskCommandRequest } from './index.ts';

// M7-03 (ADR-027, DW-019): remote mode extends the single admit() gate —
// exact host allowlist (serve-time only), bearer never valid remotely,
// hashed single-use 5-minute pairing codes, hashed 12 h remote sessions
// with read+approve scopes, revocation closing live SSE streams.

const REMOTE_HOST = 'dw-phone.tailnet.example.test';
const REMOTE_ORIGIN = `https://${REMOTE_HOST}`;
const T0 = 1_800_000_000_000;
const FIVE_MIN = 5 * 60_000;
const TWELVE_H = 12 * 3_600_000;

const hashOf = (value: string): string => createHash('sha256').update(value).digest('hex');

interface Resp {
  status: number;
  headers: http.IncomingHttpHeaders;
  body: string;
  json: Record<string, unknown>;
}

function request(
  port: number,
  method: string,
  path: string,
  options: {
    headers?: Record<string, string>;
    body?: string;
    hostHeader?: string;
    address?: string;
  } = {},
): Promise<Resp> {
  return new Promise((resolve, reject) => {
    const headers: Record<string, string> = {
      host: options.hostHeader ?? `127.0.0.1:${port}`,
      ...options.headers,
    };
    const req = http.request(
      { host: options.address ?? '127.0.0.1', port, method, path, headers },
      (res) => {
        let data = '';
        res.on('data', (c: Buffer) => { data += c.toString('utf8'); });
        res.on('end', () => {
          let json: Record<string, unknown> = {};
          try { json = JSON.parse(data) as Record<string, unknown>; } catch { /* keep {} */ }
          resolve({ status: res.statusCode ?? 0, headers: res.headers, body: data, json });
        });
      },
    );
    req.on('error', reject);
    req.end(options.body);
  });
}

interface Fixture {
  dir: string;
  store: Store;
  server: ApiServer;
  port: number;
  token: string;
  auth: Record<string, string>;
  commands: TaskCommandRequest[];
  setNow(ms: number): void;
}

async function setup(opts: {
  remote?: boolean;
  now?: number;
  dbFile?: string;
} = {}): Promise<Fixture> {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-remote-api-'));
  const tokenFile = join(dir, 'config', 'api-token');
  const token = requireBearerToken(tokenFile);
  let nowMs = opts.now ?? T0;
  const store = openStore(opts.dbFile ?? join(dir, 'devweft.db'), { now: () => nowMs });
  const commands: TaskCommandRequest[] = [];
  const handlers: TaskCommandHandler = {
    handleCommand(request) {
      commands.push(request);
      return { status: 200, body: { ok: true, kind: request.principal.kind } };
    },
  };
  const server = createApiServer({
    store,
    tokenFile,
    redactor: createRedactor(),
    devweftVersion: '0.1.0-test',
    handlers,
    now: () => nowMs,
    ...(opts.remote === false ? {} : { remoteAccess: { allowedHosts: [REMOTE_HOST] } }),
  });
  const { port } = await server.listen();
  return {
    dir,
    store,
    server,
    port,
    token,
    auth: { authorization: `Bearer ${token}` },
    commands,
    setNow(ms: number) { nowMs = ms; },
  };
}

async function teardown(f: Fixture): Promise<void> {
  await f.server.close();
  f.store.close();
  rmSync(f.dir, { recursive: true, force: true });
}

async function issuePairing(f: Fixture): Promise<{ code: string; expiresAt: number }> {
  const res = await request(f.port, 'POST', '/v1/remote/pairing', { headers: f.auth, body: '{}' });
  assert.equal(res.status, 201, res.body);
  return { code: res.json.code as string, expiresAt: res.json.expiresAt as number };
}

function cookieValue(res: Resp): string {
  const setCookie = res.headers['set-cookie'];
  const header = Array.isArray(setCookie) ? setCookie[0] ?? '' : (setCookie ?? '');
  const m = /__Host-dw_remote=([^;]+)/.exec(header);
  assert.ok(m, `expected __Host-dw_remote cookie in: ${header}`);
  return m[1] as string;
}

async function redeem(f: Fixture, code: string): Promise<Resp> {
  return request(f.port, 'POST', '/v1/remote/pair', {
    hostHeader: REMOTE_HOST,
    headers: { origin: REMOTE_ORIGIN, 'content-type': 'application/json' },
    body: JSON.stringify({ code }),
  });
}

async function pairAndRedeem(f: Fixture): Promise<{ code: string; sid: string; idHash: string }> {
  const { code } = await issuePairing(f);
  const res = await redeem(f, code);
  assert.equal(res.status, 200, res.body);
  const sid = cookieValue(res);
  return { code, sid, idHash: hashOf(sid) };
}

test('listener stays on loopback with remote mode on; a non-loopback bind is refused (scenario: Listener stays on loopback with remote mode off)', async () => {
  const f = await setup();
  try {
    assert.equal(f.server.address().address, '127.0.0.1');
    const lan = Object.values(networkInterfaces()).flat()
      .find((a) => a && a.family === 'IPv4' && !a.internal)?.address;
    if (lan) {
      await assert.rejects(
        request(f.port, 'GET', '/v1/version', { headers: f.auth, address: lan }),
        /ECONNREFUSED|ETIMEDOUT|EHOSTUNREACH/,
      );
    }
  } finally { await teardown(f); }

  const dir = mkdtempSync(join(tmpdir(), 'devweft-remote-bind-'));
  const store = openStore(join(dir, 'store.db'));
  try {
    assert.throws(
      () => createApiServer({
        store,
        tokenFile: join(dir, 'token'),
        host: '0.0.0.0',
        remoteAccess: { allowedHosts: [REMOTE_HOST] },
      }),
      /non-loopback/,
    );
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('remote request refused while remote mode is off; no pairing or session created (scenario: Remote request refused while remote mode is off)', async () => {
  const f = await setup({ remote: false });
  try {
    const eventsBefore = f.store.listEvents().length;
    const res = await redeem(f, 'some-code-value');
    assert.equal(res.status, 421);
    assert.equal((res.json.error as Record<string, unknown>).code, 'bad-host');
    assert.equal(f.store.listRemoteSessions().length, 0);
    assert.equal(f.store.listEvents().length, eventsBefore);
  } finally { await teardown(f); }
});

test('unlisted host refused 403 and the handler does not run (scenario: Unlisted host refused)', async () => {
  const f = await setup();
  try {
    const eventsBefore = f.store.listEvents().length;
    const res = await request(f.port, 'POST', '/v1/remote/pairing', {
      hostHeader: 'unlisted.example.test',
      headers: f.auth,
      body: '{}',
    });
    assert.equal(res.status, 403);
    assert.equal((res.json.error as Record<string, unknown>).code, 'remote-host');
    assert.equal(f.store.listEvents().length, eventsBefore, 'no state change');
    assert.equal(f.store.getPairingCode(hashOf('anything')), null);
  } finally { await teardown(f); }
});

test('pairing issued locally returns a code expiring in 5 minutes; only its hash is stored (scenario: Pairing codes are local, single-use, 5-minute)', async () => {
  const f = await setup();
  try {
    const { code, expiresAt } = await issuePairing(f);
    assert.match(code, /^[A-Za-z0-9_-]+$/);
    assert.equal(expiresAt, T0 + FIVE_MIN);
    const row = f.store.getPairingCode(hashOf(code));
    assert.ok(row, 'hashed row stored');
    assert.equal(row.expiresAt, T0 + FIVE_MIN);
    // The plaintext code appears nowhere in stored events.
    const eventsText = JSON.stringify(f.store.listEvents());
    assert.ok(!eventsText.includes(code), 'plaintext code must not be stored');
  } finally { await teardown(f); }
});

test('pairing redemption sets a __Host- Secure HttpOnly SameSite=Lax 12 h cookie and a hashed session (scenario: Pairing code redeemed for a session)', async () => {
  const f = await setup();
  try {
    const { code } = await issuePairing(f);
    const res = await redeem(f, code);
    assert.equal(res.status, 200, res.body);
    const setCookie = res.headers['set-cookie'];
    const header = Array.isArray(setCookie) ? (setCookie[0] ?? '') : (setCookie ?? '');
    assert.match(header, /^__Host-dw_remote=[A-Za-z0-9_-]+; Secure; HttpOnly; SameSite=Lax; Max-Age=43200; Path=\/$/);
    const sid = cookieValue(res);
    const row = f.store.getRemoteSession(hashOf(sid));
    assert.ok(row, 'hashed remote_sessions row stored');
    assert.deepEqual(row.scopes, ['read', 'approve', 'operate']);
    assert.equal(row.expiresAt, T0 + TWELVE_H);
    // Plaintext session id is never stored in the session row or events.
    assert.ok(!JSON.stringify(row).includes(sid));
    assert.ok(!JSON.stringify(f.store.listEvents()).includes(sid));
  } finally { await teardown(f); }
});

test('pairing code is single-use: second redemption refused 401, no second session (scenario: Pairing code is single-use)', async () => {
  const f = await setup();
  try {
    const { code } = await issuePairing(f);
    const first = await redeem(f, code);
    assert.equal(first.status, 200);
    const second = await redeem(f, code);
    assert.equal(second.status, 401);
    assert.equal(f.store.listRemoteSessions().length, 1);
  } finally { await teardown(f); }
});

test('pairing code expires after 5 minutes: redemption refused 401 pairing-expired (scenario: Pairing code expires after 5 minutes)', async () => {
  const f = await setup();
  try {
    const { code } = await issuePairing(f);
    f.setNow(T0 + FIVE_MIN + 1);
    const res = await redeem(f, code);
    assert.equal(res.status, 401);
    assert.equal((res.json.error as Record<string, unknown>).code, 'pairing-expired');
    assert.equal(f.store.listRemoteSessions().length, 0);
  } finally { await teardown(f); }
});

test('redemption without https Origin refused 403 and the code is not consumed (scenario: Remote change without https Origin refused)', async () => {
  const f = await setup();
  try {
    const { code } = await issuePairing(f);
    const refused = await request(f.port, 'POST', '/v1/remote/pair', {
      hostHeader: REMOTE_HOST,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code }),
    });
    assert.equal(refused.status, 403);
    assert.equal((refused.json.error as Record<string, unknown>).code, 'remote-origin-required');
    assert.equal(f.store.listRemoteSessions().length, 0);
    // The code survives the refused attempt and redeems with the Origin.
    const ok = await redeem(f, code);
    assert.equal(ok.status, 200, ok.body);
  } finally { await teardown(f); }
});

test('redemption on the loopback Host is refused (pairing is remote-Host only)', async () => {
  const f = await setup();
  try {
    const { code } = await issuePairing(f);
    const res = await request(f.port, 'POST', '/v1/remote/pair', {
      headers: { origin: `http://127.0.0.1:${f.port}`, 'content-type': 'application/json' },
      body: JSON.stringify({ code }),
    });
    assert.equal(res.status, 401);
    assert.equal(f.store.listRemoteSessions().length, 0);
  } finally { await teardown(f); }
});

test('bearer token via remote host refused with no principal and no handler run (scenario: Bearer token via remote host refused)', async () => {
  const f = await setup();
  try {
    const res = await request(f.port, 'GET', '/v1/version', {
      hostHeader: REMOTE_HOST,
      headers: f.auth,
    });
    assert.equal(res.status, 403);
    assert.equal((res.json.error as Record<string, unknown>).code, 'bearer-remote-refused');
  } finally { await teardown(f); }
});

test('remote cookie admits read routes; loopback Host ignores it (scenario: Remote read and gate approval admitted / Remote cookie useless on loopback host)', async () => {
  const f = await setup();
  try {
    const { sid } = await pairAndRedeem(f);
    const ok = await request(f.port, 'GET', '/v1/version', {
      hostHeader: REMOTE_HOST,
      headers: { cookie: `__Host-dw_remote=${sid}` },
    });
    assert.equal(ok.status, 200, ok.body);

    const loopback = await request(f.port, 'GET', '/v1/version', {
      headers: { cookie: `__Host-dw_remote=${sid}` },
    });
    assert.equal(loopback.status, 401);
  } finally { await teardown(f); }
});

test('remote approve route admitted with https Origin; handler sees the remote principal (scenario: Remote read and gate approval admitted)', async () => {
  const f = await setup();
  try {
    const { sid } = await pairAndRedeem(f);
    f.commands.length = 0;
    const post = (path: string) => request(f.port, 'POST', path, {
      hostHeader: REMOTE_HOST,
      headers: { origin: REMOTE_ORIGIN, cookie: `__Host-dw_remote=${sid}`, 'content-type': 'application/json' },
      body: '{}',
    });
    // ADR-046: merge approval also needs a passkey re-confirm.
    const merge = await post('/v1/tasks/task-1/approve-merge');
    assert.equal(merge.status, 403, merge.body);
    assert.equal((merge.json.error as Record<string, unknown>).code, 'reconfirm-required');
    assert.equal(f.commands.length, 0, 'handler must not run');

    const res = await post('/v1/tasks/task-1/approve-reject');
    assert.equal(res.status, 200, res.body);
    assert.equal(f.commands.length, 1);
    assert.equal(f.commands[0]?.principal.kind, 'remote');
    assert.deepEqual(f.commands[0]?.principal.scopes, ['read', 'approve', 'operate']);
  } finally { await teardown(f); }
});

test('remote principal refused on local-scope routes with no state change (scenario: Remote terminal input refused / Remote settings change refused)', async () => {
  const f = await setup();
  try {
    const { sid } = await pairAndRedeem(f);
    f.commands.length = 0;
    const eventsBefore = f.store.listEvents().length;
    const post = (path: string, body = '{}') => request(f.port, 'POST', path, {
      hostHeader: REMOTE_HOST,
      headers: { origin: REMOTE_ORIGIN, cookie: `__Host-dw_remote=${sid}`, 'content-type': 'application/json' },
      body,
    });
    for (const path of ['/v1/accounts', '/v1/vault/keys', '/v1/remote/pairing']) {
      const res = await post(path);
      assert.equal(res.status, 403, `${path}: ${res.body}`);
      assert.equal((res.json.error as Record<string, unknown>).code, 'insufficient-scope');
    }
    assert.equal(f.commands.length, 0, 'handler must not run');
    assert.equal(f.store.listEvents().length, eventsBefore, 'no state change');
    // ADR-046: task creation is `operate`, so a newly paired session is admitted.
    const task = await post('/v1/tasks', '{"changeName":"alpha"}');
    assert.equal(task.status, 200, task.body);
    assert.equal(f.commands.length, 1);
  } finally { await teardown(f); }
});

test('remote pairing issuance refused (scenario: Remote pairing issuance refused)', async () => {
  const f = await setup();
  try {
    const { sid } = await pairAndRedeem(f);
    const eventsBefore = f.store.listEvents().length;
    const res = await request(f.port, 'POST', '/v1/remote/pairing', {
      hostHeader: REMOTE_HOST,
      headers: { origin: REMOTE_ORIGIN, cookie: `__Host-dw_remote=${sid}`, 'content-type': 'application/json' },
      body: '{}',
    });
    assert.equal(res.status, 403);
    assert.equal(f.store.listEvents().length, eventsBefore, 'no code issued');
  } finally { await teardown(f); }
});

test('expired remote session refused 401 and the row is pruned (scenario: Expired remote session refused)', async () => {
  const f = await setup();
  try {
    const { sid, idHash } = await pairAndRedeem(f);
    f.setNow(T0 + TWELVE_H + 1);
    const res = await request(f.port, 'GET', '/v1/version', {
      hostHeader: REMOTE_HOST,
      headers: { cookie: `__Host-dw_remote=${sid}` },
    });
    assert.equal(res.status, 401);
    assert.equal(f.store.getRemoteSession(idHash), null, 'expired row pruned lazily on read');
  } finally { await teardown(f); }
});

test('remote session survives restart until expiry (scenario: Remote session survives restart until expiry)', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-remote-restart-'));
  const dbFile = join(dir, 'devweft.db');
  try {
    const first = await setup({ dbFile });
    const { sid } = await pairAndRedeem(first);
    await first.server.close();
    first.store.close();

    const second = await setup({ dbFile });
    try {
      const res = await request(second.port, 'GET', '/v1/version', {
        hostHeader: REMOTE_HOST,
        headers: { cookie: `__Host-dw_remote=${sid}` },
      });
      assert.equal(res.status, 200, res.body);
    } finally {
      await second.server.close();
      second.store.close();
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('SSH same-port forward reaches the listener with normal loopback admission (scenario: SSH same-port forward reaches the listener)', async () => {
  const f = await setup();
  try {
    // An SSH same-port forward preserves the loopback Host: the bearer
    // token admits as usual even while remote mode is on.
    const res = await request(f.port, 'GET', '/v1/version', { headers: f.auth });
    assert.equal(res.status, 200, res.body);
    const pairing = await request(f.port, 'POST', '/v1/remote/pairing', { headers: f.auth, body: '{}' });
    assert.equal(pairing.status, 201);
  } finally { await teardown(f); }
});

test('pairing and revocation are recorded as events (scenario: Pairing and revocation recorded as events)', async () => {
  const f = await setup();
  try {
    const { sid, idHash } = await pairAndRedeem(f);
    const revoke = await request(f.port, 'POST', '/v1/remote/revoke', {
      headers: { ...f.auth, 'content-type': 'application/json' },
      body: JSON.stringify({ idHash }),
    });
    assert.equal(revoke.status, 200, revoke.body);
    const kinds = f.store.listEvents().map((e) => e.kind);
    assert.ok(kinds.includes('remote.pairing-issued'), kinds.join(','));
    assert.ok(kinds.includes('remote.session-created'), kinds.join(','));
    assert.ok(kinds.includes('remote.session-revoked'), kinds.join(','));
    const out = JSON.stringify(f.store.listEvents());
    assert.ok(!out.includes(sid), 'plaintext session id must never be written to events');
    // After revocation the cookie is refused.
    const after = await request(f.port, 'GET', '/v1/version', {
      hostHeader: REMOTE_HOST,
      headers: { cookie: `__Host-dw_remote=${sid}` },
    });
    assert.equal(after.status, 401);
  } finally { await teardown(f); }
});

test('revoking one session closes its live SSE stream immediately (scenario: Revoking one session closes its streams)', async () => {
  const f = await setup();
  try {
    const { sid, idHash } = await pairAndRedeem(f);
    const stream = await openStream(f.port, REMOTE_HOST, `__Host-dw_remote=${sid}`);
    assert.equal(stream.status(), 200);

    const revoke = await request(f.port, 'POST', '/v1/remote/revoke', {
      headers: { ...f.auth, 'content-type': 'application/json' },
      body: JSON.stringify({ idHash }),
    });
    assert.equal(revoke.status, 200, revoke.body);

    const closed = await stream.waitClosed(2000);
    assert.equal(closed, true, 'the remote SSE stream must close at once on revoke');
    stream.destroy();

    const after = await request(f.port, 'GET', '/v1/version', {
      hostHeader: REMOTE_HOST,
      headers: { cookie: `__Host-dw_remote=${sid}` },
    });
    assert.equal(after.status, 401);
  } finally { await teardown(f); }
});

test('revoking all sessions closes every remote stream (scenario: Revoking all sessions closes every remote stream)', async () => {
  const f = await setup();
  try {
    const a = await pairAndRedeem(f);
    const b = await pairAndRedeem(f);
    const streamA = await openStream(f.port, REMOTE_HOST, `__Host-dw_remote=${a.sid}`);
    const streamB = await openStream(f.port, REMOTE_HOST, `__Host-dw_remote=${b.sid}`);
    assert.equal(streamA.status(), 200);
    assert.equal(streamB.status(), 200);

    const revoke = await request(f.port, 'POST', '/v1/remote/revoke', {
      headers: { ...f.auth, 'content-type': 'application/json' },
      body: JSON.stringify({ all: true }),
    });
    assert.equal(revoke.status, 200, revoke.body);
    assert.equal(revoke.json.revoked, 2);
    assert.equal(await streamA.waitClosed(2000), true);
    assert.equal(await streamB.waitClosed(2000), true);
    streamA.destroy();
    streamB.destroy();
    assert.equal(f.store.listRemoteSessions().length, 0);
  } finally { await teardown(f); }
});

test('GET /v1/remote/access shows mode, hosts and active hashed sessions; remote principal refused (scenario: Remote state is shown locally)', async () => {
  const f = await setup();
  try {
    const { sid, idHash } = await pairAndRedeem(f);
    const res = await request(f.port, 'GET', '/v1/remote/access', { headers: f.auth });
    assert.equal(res.status, 200, res.body);
    assert.equal(res.json.enabled, true);
    assert.deepEqual(res.json.allowedHosts, [REMOTE_HOST]);
    const sessions = res.json.sessions as Array<Record<string, unknown>>;
    assert.equal(sessions.length, 1);
    assert.equal(sessions[0]?.idHash, idHash);
    assert.equal(sessions[0]?.expiresAt, T0 + TWELVE_H);
    assert.ok(!JSON.stringify(sessions).includes(sid), 'hashes only, never the plaintext id');

    const remote = await request(f.port, 'GET', '/v1/remote/access', {
      hostHeader: REMOTE_HOST,
      headers: { cookie: `__Host-dw_remote=${sid}` },
    });
    assert.equal(remote.status, 403);
  } finally { await teardown(f); }
});

test('remote mode off reports disabled with no hosts (scenario: Remote mode off is shown as off)', async () => {
  const f = await setup({ remote: false });
  try {
    const res = await request(f.port, 'GET', '/v1/remote/access', { headers: f.auth });
    assert.equal(res.status, 200, res.body);
    assert.equal(res.json.enabled, false);
    assert.deepEqual(res.json.allowedHosts, []);
    assert.deepEqual(res.json.sessions, []);
  } finally { await teardown(f); }
});

test('no sidecar database is created for remote state', async () => {
  const f = await setup();
  try {
    await pairAndRedeem(f);
    assert.equal(existsSync(join(f.dir, 'config', 'remote.db')), false);
    assert.equal(existsSync(join(f.dir, 'remote.db')), false);
  } finally { await teardown(f); }
});

interface OpenStream {
  status(): number;
  waitClosed(ms: number): Promise<boolean>;
  destroy(): void;
}

function openStream(port: number, hostHeader: string, cookie: string): Promise<OpenStream> {
  return new Promise((resolve) => {
    let statusCode = 0;
    let closed = false;
    const waiters: Array<(v: boolean) => void> = [];
    const req = http.get(
      {
        host: '127.0.0.1',
        port,
        path: '/v1/events',
        headers: { host: hostHeader, cookie, authorization: '' },
      },
      (res) => {
        statusCode = res.statusCode ?? 0;
        res.on('data', () => {});
        res.on('end', () => { closed = true; for (const w of waiters.splice(0)) w(true); });
        res.on('close', () => { closed = true; for (const w of waiters.splice(0)) w(true); });
        res.on('error', () => { closed = true; for (const w of waiters.splice(0)) w(true); });
        resolve({
          status: () => statusCode,
          waitClosed: (ms) => (closed
            ? Promise.resolve(true)
            : new Promise((res2) => {
              const timer = setTimeout(() => res2(false), ms);
              waiters.push((v) => { clearTimeout(timer); res2(v); });
            })),
          destroy: () => req.destroy(),
        });
      },
    );
    req.on('error', () => {
      closed = true;
      resolve({
        status: () => statusCode,
        waitClosed: () => Promise.resolve(true),
        destroy: () => {},
      });
    });
  });
}
