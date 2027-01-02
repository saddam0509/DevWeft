import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash, generateKeyPairSync, randomBytes, sign } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import http from 'node:http';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { createRedactor } from '../log/index.ts';
import { createApiServer, requireBearerToken } from './index.ts';
import type { ApiServer, TaskCommandHandler, TaskCommandRequest } from './index.ts';
import { createPhone } from './phone.ts';
import { requireHumanPrincipal, requireOperator } from '../accounts/index.ts';

// ADR-046 (phone-control): the /v1/remote phone routes, passkey re-confirm,
// push subscriptions, the remote config guard and route classification.

const REMOTE_HOST = 'dw-phone.tailnet.example.test';
const REMOTE_ORIGIN = `https://${REMOTE_HOST}`;
const T0 = 1_800_000_000_000;
const TWO_MIN = 2 * 60_000;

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
  ui?: boolean;
} = {}): Promise<Fixture> {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-remote-api-'));
  const uiDir = join(dir, 'ui');
  if (opts.ui === true) {
    mkdirSync(uiDir, { recursive: true });
    writeFileSync(join(uiDir, 'index.html'), '<!doctype html><title>DevWeft app shell</title>');
  }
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
    ...(opts.ui === true ? { uiDistDir: uiDir } : {}),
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

type Enc = number | Buffer | string | Map<Enc, Enc>;

function head(major: number, n: number): Buffer {
  if (n < 24) return Buffer.from([(major << 5) | n]);
  if (n < 0x100) return Buffer.from([(major << 5) | 24, n]);
  return Buffer.from([(major << 5) | 25, n >> 8, n & 0xff]);
}

function cbor(v: Enc): Buffer {
  if (typeof v === 'number') return v >= 0 ? head(0, v) : head(1, -1 - v);
  if (Buffer.isBuffer(v)) return Buffer.concat([head(2, v.length), v]);
  if (typeof v === 'string') return Buffer.concat([head(3, Buffer.byteLength(v)), Buffer.from(v)]);
  return Buffer.concat([head(5, v.size), ...[...v].flatMap(([k, x]) => [cbor(k), cbor(x)])]);
}

const b64 = (b: Buffer): string => b.toString('base64url');
const UP_UV = 0x01 | 0x04;
const AT = 0x40;

function authData(flags: number, count: number, attested: Buffer = Buffer.alloc(0)): Buffer {
  const counter = Buffer.alloc(4);
  counter.writeUInt32BE(count);
  return Buffer.concat([createHash('sha256').update(REMOTE_HOST).digest(), Buffer.from([flags]), counter, attested]);
}

const clientData = (type: string, challenge: string): Buffer =>
  Buffer.from(JSON.stringify({ type, challenge, origin: REMOTE_ORIGIN, crossOrigin: false }));

function authenticator() {
  const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const credId = randomBytes(16);
  const id = b64(credId);
  let count = 0;
  return {
    id,
    register(challenge: string) {
      const jwk = publicKey.export({ format: 'jwk' });
      const cose = cbor(new Map<Enc, Enc>([[1, 2], [3, -7], [-1, 1], [-2, Buffer.from(jwk.x!, 'base64url')], [-3, Buffer.from(jwk.y!, 'base64url')]]));
      const len = Buffer.from([0, credId.length]);
      const ad = authData(UP_UV | AT, 0, Buffer.concat([Buffer.alloc(16), len, credId, cose]));
      const att = cbor(new Map<Enc, Enc>([['fmt', 'none'], ['attStmt', new Map()], ['authData', ad]]));
      return { attestationObject: b64(att), clientDataJSON: b64(clientData('webauthn.create', challenge)) };
    },
    assert(challenge: string) {
      const ad = authData(UP_UV, ++count);
      const cd = clientData('webauthn.get', challenge);
      const signature = sign('sha256', Buffer.concat([ad, createHash('sha256').update(cd).digest()]), privateKey);
      return { credentialId: id, authenticatorData: b64(ad), clientDataJSON: b64(cd), signature: b64(signature) };
    },
  };
}

function pushKeys(): { p256dh: string; auth: string } {
  const jwk = generateKeyPairSync('ec', { namedCurve: 'P-256' }).publicKey.export({ format: 'jwk' });
  const point = Buffer.concat([Buffer.from([4]), Buffer.from(jwk.x!, 'base64url'), Buffer.from(jwk.y!, 'base64url')]);
  return { p256dh: b64(point), auth: b64(randomBytes(16)) };
}

/** A call on the remote Host with the paired session cookie. */
function phoneCall(f: Fixture, sid: string, method: string, path: string, body?: unknown, extra: Record<string, string> = {}): Promise<Resp> {
  return request(f.port, method, path, {
    hostHeader: REMOTE_HOST,
    headers: { origin: REMOTE_ORIGIN, cookie: `__Host-dw_remote=${sid}`, 'content-type': 'application/json', ...extra },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

const code = (res: Resp): unknown => (res.json.error as Record<string, unknown> | undefined)?.code;

async function registerPasskey(f: Fixture, sid: string): Promise<ReturnType<typeof authenticator>> {
  const key = authenticator();
  const options = await phoneCall(f, sid, 'POST', '/v1/remote/passkey/options', {});
  assert.equal(options.status, 200, options.body);
  assert.equal(options.json.rpId, REMOTE_HOST);
  const registered = await phoneCall(f, sid, 'POST', '/v1/remote/passkey/register', key.register(options.json.challenge as string));
  assert.equal(registered.status, 200, registered.body);
  return key;
}

async function confirm(f: Fixture, sid: string, key: ReturnType<typeof authenticator>, route: string): Promise<string> {
  const challenge = await phoneCall(f, sid, 'POST', '/v1/remote/passkey/challenge', { route });
  assert.equal(challenge.status, 200, challenge.body);
  assert.deepEqual(challenge.json.credentialIds, [key.id]);
  const asserted = await phoneCall(f, sid, 'POST', '/v1/remote/passkey/assert', key.assert(challenge.json.challenge as string));
  assert.equal(asserted.status, 200, asserted.body);
  return asserted.json.assertionId as string;
}

const LOCAL_ONLY = [
  'POST /v1/projects',
  'GET /v1/fs/browse',
  'POST /v1/setup/quality/graphify/install',
  'POST /v1/setup/quality/openspec/install',
  'POST /v1/ui/bootstrap',
  'POST /v1/design-companions/:id/launch',
  'POST /v1/packs/install',
  'POST /v1/packs/state',
  'POST /v1/packs/profiles/apply',
  'POST /v1/packs/profiles/edit',
  'POST /v1/packs/grant',
  'POST /v1/packs/tier',
  'POST /v1/packs/quarantine',
  'POST /v1/accounts',
  'POST /v1/accounts/:id/commands',
  'POST /v1/setup/plugins/:id/install',
  'POST /v1/providers',
  'PUT /v1/providers/:id',
  'DELETE /v1/providers/:id',
  'POST /v1/providers/:id/enable',
  'POST /v1/providers/:id/disable',
  'POST /v1/agents',
  'GET /v1/router/endpoint/token',
  'POST /v1/router/endpoint/rotate',
  'POST /v1/router/oauth/start',
  'PUT /v1/agents/:id',
  'DELETE /v1/agents/:id',
  'POST /v1/agents/:id/enable',
  'POST /v1/agents/:id/disable',
  'POST /v1/remotes',
  'POST /v1/remotes/:projectId/commands',
  'POST /v1/projects/:projectId/push',
  'POST /v1/projects/:projectId/github',
  'POST /v1/skills/registry/:name/commands',
  'POST /v1/skills',
  'POST /v1/skills/:id/commands',
  'POST /v1/plugins',
  'POST /v1/plugins/:id/commands',
  'POST /v1/remote/pairing',
  'POST /v1/remote/revoke',
  'GET /v1/remote/access',
  'POST /v1/vault/keys',
  'POST /v1/vault/keys/:id/commands',
  'DELETE /v1/vault/keys/:id',
  'POST /v1/vault/export',
  'POST /v1/vault/import',
  'POST /v1/vault/unlock',
  'POST /v1/recipes/import',
  'POST /v1/recipes/:id/apply',
  'POST /v1/overlay/entries',
];

test('/v1/remote/me tells a paired phone from the local computer', async () => {
  const f = await setup();
  try {
    const { sid } = await pairAndRedeem(f);
    const remote = await phoneCall(f, sid, 'GET', '/v1/remote/me');
    assert.equal(remote.status, 200, remote.body);
    assert.deepEqual(remote.json, { remote: true, scopes: ['read', 'approve', 'operate'], passkey: false, push: false });
    const local = await request(f.port, 'GET', '/v1/remote/me', { headers: f.auth });
    assert.equal(local.status, 200, local.body);
    assert.equal(local.json.remote, false);
    const options = await request(f.port, 'POST', '/v1/remote/passkey/options', { headers: f.auth, body: '{}' });
    assert.equal(options.status, 409);
    assert.equal(code(options), 'remote-session-required');
  } finally { await teardown(f); }
});

test('passkey registration stores one credential per phone; a second setup is refused', async () => {
  const f = await setup();
  try {
    const { sid, idHash } = await pairAndRedeem(f);
    await registerPasskey(f, sid);
    assert.ok(f.store.getRemoteSession(idHash)?.passkeyJson);
    const again = await phoneCall(f, sid, 'POST', '/v1/remote/passkey/options', {});
    assert.equal(again.status, 409);
    assert.equal(code(again), 'passkey-exists');
  } finally { await teardown(f); }
});

test('remote merges and project removal need a fresh passkey assertion (scenarios: Merge without re-confirm refused / Merge with fresh assertion admitted / Replayed assertion refused)', async () => {
  const f = await setup();
  try {
    const { sid } = await pairAndRedeem(f);
    const key = await registerPasskey(f, sid);
    f.commands.length = 0;
    const merge = (assertionId?: string) => phoneCall(f, sid, 'POST', '/v1/projects/p1/merge-integration', {},
      assertionId === undefined ? {} : { 'x-devweft-reconfirm': assertionId });
    const refused = async (res: Promise<Resp>) => {
      const r = await res;
      assert.equal(r.status, 403, r.body);
      assert.equal(code(r), 'reconfirm-required');
    };

    await refused(merge());
    await refused(phoneCall(f, sid, 'POST', '/v1/tasks/t1/approve-merge', {}));
    await refused(phoneCall(f, sid, 'DELETE', '/v1/projects/p1'));
    assert.equal(f.commands.length, 0, 'handler must not run');

    const fresh = await confirm(f, sid, key, 'merge-integration');
    const ok = await merge(fresh);
    assert.equal(ok.status, 200, ok.body);
    assert.equal(f.commands.length, 1);
    await refused(merge(fresh)); // replay

    await refused(merge(await confirm(f, sid, key, 'project-remove'))); // wrong route

    const stale = await confirm(f, sid, key, 'merge-integration');
    f.setNow(T0 + TWO_MIN + 1);
    await refused(merge(stale));
    assert.equal(f.commands.length, 1);

    // The local computer is unaffected.
    const local = await request(f.port, 'POST', '/v1/projects/p1/merge-integration', { headers: f.auth, body: '{}' });
    assert.equal(local.status, 200, local.body);
  } finally { await teardown(f); }
});

test('turning auto-integrate on remotely needs a passkey; turning it off does not', async () => {
  const f = await setup();
  try {
    const { sid } = await pairAndRedeem(f);
    const key = await registerPasskey(f, sid);
    f.commands.length = 0;
    const enable = (id?: string) => phoneCall(f, sid, 'POST', '/v1/projects/p1/auto-integrate/enable', {}, id === undefined ? {} : { 'x-devweft-reconfirm': id });
    assert.equal(code(await enable()), 'reconfirm-required');
    assert.equal(code(await enable(await confirm(f, sid, key, 'merge-integration'))), 'reconfirm-required');
    assert.equal(f.commands.length, 0);
    const fresh = await confirm(f, sid, key, 'auto-integrate-enable');
    assert.equal((await enable(fresh)).status, 200);
    assert.equal(code(await enable(fresh)), 'reconfirm-required');
    assert.equal((await phoneCall(f, sid, 'POST', '/v1/projects/p1/auto-integrate/disable', {})).status, 200);
    assert.equal(f.commands.length, 2);
    const undo = (id?: string) => phoneCall(f, sid, 'POST', '/v1/tasks/t1/undo-integration', { reason: 'x' }, id === undefined ? {} : { 'x-devweft-reconfirm': id });
    assert.equal(code(await undo()), 'reconfirm-required');
    assert.equal((await undo(await confirm(f, sid, key, 'undo-integration'))).status, 200);
  } finally { await teardown(f); }
});

test('push subscription accepts only reviewed https endpoints and dies with the session (scenarios: Arbitrary endpoint refused / Revoke ends push)', async () => {
  const f = await setup();
  try {
    const { sid, idHash } = await pairAndRedeem(f);
    const keys = pushKeys();
    for (const endpoint of ['http://fcm.googleapis.com/fcm/send/abc', 'https://push.evil.example/abc']) {
      const res = await phoneCall(f, sid, 'POST', '/v1/remote/push/subscribe', { endpoint, keys });
      assert.equal(res.status, 400, res.body);
      assert.equal(code(res), 'push-endpoint-refused');
    }
    assert.equal(f.store.getRemoteSession(idHash)?.pushJson, null);

    const endpoint = 'https://fcm.googleapis.com/fcm/send/abc';
    const ok = await phoneCall(f, sid, 'POST', '/v1/remote/push/subscribe', { endpoint, keys });
    assert.equal(ok.status, 200, ok.body);
    assert.deepEqual(JSON.parse(f.store.getRemoteSession(idHash)?.pushJson ?? 'null'), { endpoint, ...keys });

    const first = await phoneCall(f, sid, 'GET', '/v1/remote/push/key');
    const second = await phoneCall(f, sid, 'GET', '/v1/remote/push/key');
    assert.equal(first.status, 200, first.body);
    assert.ok(first.json.publicKey);
    assert.equal(first.json.publicKey, second.json.publicKey);

    const revoke = await request(f.port, 'POST', '/v1/remote/revoke', {
      headers: { ...f.auth, 'content-type': 'application/json' },
      body: JSON.stringify({ idHash }),
    });
    assert.equal(revoke.status, 200, revoke.body);
    assert.equal(f.store.getRemoteSession(idHash), null);
  } finally { await teardown(f); }
});

test('notify pushes once per live subscribed session, drops gone ones and skips expired ones (scenario: Gone subscription removed)', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-phone-notify-'));
  const store = openStore(join(dir, 'devweft.db'));
  try {
    const keys = pushKeys();
    const add = (name: string, expiresAt: number, subscribed: boolean): string => {
      const idHash = hashOf(name);
      store.addRemoteSession(idHash, { expiresAt, scopes: ['read'] });
      if (subscribed) store.setRemoteSessionPush(idHash, JSON.stringify({ endpoint: `https://fcm.googleapis.com/fcm/send/${name}`, ...keys }));
      return idHash;
    };
    const live = add('live', T0 + 1000, true);
    const gone = add('gone', T0 + 1000, true);
    add('expired', T0 - 1, true);
    add('unsubscribed', T0 + 1000, false);
    const called: string[] = [];
    const fetchImpl = (async (url: string | URL | Request) => {
      called.push(String(url));
      return new Response(null, { status: String(url).endsWith('/gone') ? 410 : 201 });
    }) as typeof fetch;
    const phone = createPhone({ store, now: () => T0, fetchImpl });
    assert.equal(await phone.notify({ kind: 'failed', projectId: 'p1', taskId: 't1' }), 1);
    assert.deepEqual(called.sort(), ['https://fcm.googleapis.com/fcm/send/gone', 'https://fcm.googleapis.com/fcm/send/live']);
    assert.equal(store.getRemoteSession(gone)?.pushJson, null);
    assert.ok(store.getRemoteSession(live)?.pushJson);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a phone cannot change guarded settings; ordinary ones reach the handler (scenario: Remote isolation change refused)', async () => {
  const f = await setup();
  try {
    const { sid } = await pairAndRedeem(f);
    f.commands.length = 0;
    const guarded = await phoneCall(f, sid, 'PUT', '/v1/config/allowedRunners', { value: [] });
    assert.equal(guarded.status, 403, guarded.body);
    assert.equal(code(guarded), 'insufficient-scope');
    assert.equal(f.commands.length, 0);
    const ordinary = await phoneCall(f, sid, 'PUT', '/v1/config/stallMinutes', { value: 5 });
    assert.equal(ordinary.status, 200, ordinary.body);
    assert.equal(f.commands.length, 1);
  } finally { await teardown(f); }
});

test('a session paired before ADR-046 is refused on operate routes (scenario: Older session keeps its scopes)', async () => {
  const f = await setup();
  try {
    const { sid, idHash } = await pairAndRedeem(f);
    f.store.addRemoteSession(idHash, { expiresAt: T0 + TWO_MIN, scopes: ['read', 'approve'] });
    f.commands.length = 0;
    const res = await phoneCall(f, sid, 'POST', '/v1/tasks', { changeName: 'alpha' });
    assert.equal(res.status, 403, res.body);
    assert.equal(code(res), 'insufficient-scope');
    assert.equal(f.commands.length, 0);
  } finally { await teardown(f); }
});

test('Unclassified route fails the check: every route has a class and the local-only set is exact', () => {
  const source = readFileSync(new URL('./api.ts', import.meta.url), 'utf8');
  const from = source.indexOf('const ROUTES: readonly Route[] = [');
  assert.ok(from >= 0, 'ROUTES table not found');
  const table = source.slice(from, source.indexOf('\n];', from));
  const local: string[] = [];
  const entries = table.match(/\{\s*method:[^}]*\}/g) ?? [];
  assert.ok(entries.length > 100, `only ${entries.length} routes parsed`);
  for (const entry of entries) {
    const method = /method: '(\w+)'/.exec(entry)?.[1];
    const segments = [...(/segments: \[([^\]]*)\]/.exec(entry)?.[1] ?? '').matchAll(/'([^']*)'/g)].map((m) => m[1]);
    const key = `${method} /${segments.join('/')}`;
    const scope = /scope: '(read|approve|operate|local)'/.exec(entry)?.[1];
    assert.ok(scope, `unclassified route: ${key}`);
    if (scope === 'local') local.push(key);
  }
  assert.deepEqual(local.sort(), [...LOCAL_ONLY].sort());
});

test('an unpaired phone gets the pairing page; a form pairing lands in the app (ADR-046)', async () => {
  const f = await setup({ ui: true });
  try {
    const page = await request(f.port, 'GET', '/', { hostHeader: REMOTE_HOST, headers: { accept: 'text/html' } });
    assert.equal(page.status, 200);
    assert.match(page.body, /<form method="post" action="\/v1\/remote\/pair">/);
    const csp = String(page.headers['content-security-policy']);
    assert.match(csp, /form-action 'self'/);
    assert.doesNotMatch(csp, /script-src/);
    assert.doesNotMatch(page.body, /<script/);

    const { code } = await issuePairing(f);
    const paired = await request(f.port, 'POST', '/v1/remote/pair', {
      hostHeader: REMOTE_HOST,
      headers: { origin: REMOTE_ORIGIN, 'content-type': 'application/x-www-form-urlencoded' },
      body: `code=${encodeURIComponent(code)}`,
    });
    assert.equal(paired.status, 303, paired.body);
    assert.equal(paired.headers.location, '/');
    const sid = cookieValue(paired);
    assert.deepEqual(f.store.getRemoteSession(hashOf(sid))?.scopes, ['read', 'approve', 'operate']);

    const app = await request(f.port, 'GET', '/', { hostHeader: REMOTE_HOST, headers: { accept: 'text/html', cookie: `__Host-dw_remote=${sid}` } });
    assert.equal(app.status, 200);
    assert.match(app.body, /DevWeft app shell/);

    const reused = await request(f.port, 'POST', '/v1/remote/pair', {
      hostHeader: REMOTE_HOST,
      headers: { origin: REMOTE_ORIGIN, 'content-type': 'application/x-www-form-urlencoded' },
      body: `code=${encodeURIComponent(code)}`,
    });
    assert.equal(reused.status, 401, 'a pairing code works once');
    assert.match(reused.body, /That code did not work/, 'a form post gets the pairing page back, not JSON');
    assert.match(String(reused.headers['content-type']), /text\/html/);
    assert.match(String(paired.headers['set-cookie']), /SameSite=Lax; Max-Age=43200/);
  } finally { await teardown(f); }
});

test('an unlisted host gets no pairing page', async () => {
  const f = await setup({ ui: true });
  try {
    const res = await request(f.port, 'GET', '/', { hostHeader: 'evil.example.test', headers: { accept: 'text/html' } });
    assert.notEqual(res.status, 200);
    assert.doesNotMatch(res.body, /Pair this phone/);
  } finally { await teardown(f); }
});

test('a live session merge from a phone needs a fresh passkey assertion', async () => {
  const f = await setup();
  try {
    const { sid } = await pairAndRedeem(f);
    f.commands.length = 0;
    for (const path of ['/v1/sessions/s1/merge', '/v1/sessions/s1/merge/', '/v1//sessions/s1/merge']) {
      const res = await phoneCall(f, sid, 'POST', path, { target: 'main' });
      assert.equal(res.status, 403, `${path}: ${res.body}`);
      assert.equal(code(res), 'reconfirm-required', path);
    }
    assert.equal(f.commands.length, 0);
  } finally { await teardown(f); }
});

test('requireOperator admits a local person and a phone with operate, never an older read/approve session', () => {
  assert.doesNotThrow(() => requireOperator({ kind: 'ui', id: 'ui', scopes: ['local'] }));
  assert.doesNotThrow(() => requireOperator({ kind: 'remote', id: 'h', scopes: ['read', 'approve', 'operate'] }));
  assert.throws(() => requireOperator({ kind: 'remote', id: 'h', scopes: ['read', 'approve'] }));
  assert.throws(() => requireOperator(undefined));
  assert.throws(() => requireHumanPrincipal({ kind: 'remote', id: 'h', scopes: ['read', 'approve', 'operate'] }), 'computer-only checks still refuse phones');
});

test('a passkey can be enrolled only within 10 minutes of pairing', async () => {
  const f = await setup();
  try {
    const { sid } = await pairAndRedeem(f);
    f.setNow(T0 + 11 * 60_000);
    const options = await phoneCall(f, sid, 'POST', '/v1/remote/passkey/options', {});
    assert.equal(options.status, 409, options.body);
    assert.equal(code(options), 'passkey-window-closed');
  } finally { await teardown(f); }
});

test('a phone cannot register a host folder as a project or browse host folders', async () => {
  const f = await setup();
  try {
    const { sid } = await pairAndRedeem(f);
    f.commands.length = 0;
    const add = await phoneCall(f, sid, 'POST', '/v1/projects', { repositoryPath: '/home/user/.aws', create: true });
    assert.equal(add.status, 403, add.body);
    const browse = await phoneCall(f, sid, 'GET', '/v1/fs/browse?path=/');
    assert.equal(browse.status, 403, browse.body);
    assert.equal(f.commands.length, 0);
  } finally { await teardown(f); }
});
