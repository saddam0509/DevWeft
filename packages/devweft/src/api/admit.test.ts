import { test } from 'node:test';
import assert from 'node:assert/strict';
import { admit } from './index.ts';
import type { AdmitInput } from './index.ts';

const PORT = 49152;
const HOST = `127.0.0.1:${PORT}`;
const OWN_ORIGIN = `http://${HOST}`;
const TOKEN = 'test-bearer-token-value-0123456789abcdef';

function admitWith(overrides: Partial<AdmitInput>, routeScope?: 'read' | 'approve' | 'local'): ReturnType<typeof admit> {
  const input: AdmitInput = {
    method: 'GET',
    headers: { host: HOST },
    authorities: new Set([HOST]),
    origins: new Set([OWN_ORIGIN]),
    bearerToken: TOKEN,
    hasUiSession: () => false,
    remoteHosts: new Set(),
    resolveRemoteSession: () => null,
    ...overrides,
  };
  return admit(input, routeScope === undefined ? {} : { scope: routeScope });
}

const REMOTE_HOST = 'dw-phone.tailnet.example.test';
const REMOTE_ORIGIN = `https://${REMOTE_HOST}`;
const REMOTE_SID = 'remote-session-id-value-0123456789abcdef';

function remoteInput(overrides: Partial<AdmitInput> = {}): AdmitInput {
  return {
    method: 'GET',
    headers: { host: REMOTE_HOST },
    authorities: new Set([HOST]),
    origins: new Set([OWN_ORIGIN]),
    bearerToken: TOKEN,
    hasUiSession: () => false,
    remoteHosts: new Set([REMOTE_HOST]),
    resolveRemoteSession: (sid) => (sid === REMOTE_SID ? { id: `hash-${sid}`, scopes: ['read', 'approve'] } : null),
    ...overrides,
  };
}

test('foreign Host is refused 421 bad-host (scenario: Foreign Host refused)', () => {
  const res = admitWith({ headers: { host: `evil.example:${PORT}`, authorization: `Bearer ${TOKEN}` } }, 'read');
  assert.deepEqual(res, { ok: false, status: 421, code: 'bad-host' });
});

test('own loopback Host passes the Host check (scenario: Own loopback Host admitted)', () => {
  const res = admitWith({ headers: { host: HOST, authorization: `Bearer ${TOKEN}` } }, 'read');
  assert.equal(res.ok, true);
});

test('foreign Origin is refused 403 bad-origin even with a valid token (scenario: Foreign Origin refused)', () => {
  const res = admitWith({ headers: { host: HOST, origin: 'http://evil.example', authorization: `Bearer ${TOKEN}` } }, 'read');
  assert.deepEqual(res, { ok: false, status: 403, code: 'bad-origin' });
});

test('own Origin is admitted (scenario: Own loopback Host admitted / gate own-origin)', () => {
  const res = admitWith({ headers: { host: HOST, origin: OWN_ORIGIN, authorization: `Bearer ${TOKEN}` } }, 'read');
  assert.equal(res.ok, true);
});

test('missing bearer token is refused 401 unauthenticated (scenario: Missing bearer token refused)', () => {
  const res = admitWith({ headers: { host: HOST } }, 'read');
  assert.deepEqual(res, { ok: false, status: 401, code: 'unauthenticated' });
});

test('wrong bearer token is refused 401 (scenario: Wrong bearer token refused)', () => {
  const res = admitWith({ headers: { host: HOST, authorization: 'Bearer wrong-token-value' } }, 'read');
  assert.deepEqual(res, { ok: false, status: 401, code: 'unauthenticated' });
});

test('correct bearer token is admitted as cli principal with local scope (scenario: Correct bearer token admitted as cli principal)', () => {
  const res = admitWith({ headers: { host: HOST, authorization: `Bearer ${TOKEN}` } }, 'local');
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.principal.kind, 'cli');
    assert.deepEqual(res.scopes, ['local']);
  }
});

test('cookie-authenticated mutation without own Origin is refused 403 (scenario: Cookie mutation without own Origin refused)', () => {
  const res = admitWith(
    { method: 'POST', headers: { host: HOST, cookie: 'dw_session=abc123' }, hasUiSession: (id) => id === 'abc123' },
    'local',
  );
  assert.deepEqual(res, { ok: false, status: 403, code: 'ui-origin-required' });
});

test('cookie-authenticated mutation with own Origin is admitted as ui principal', () => {
  const res = admitWith(
    { method: 'POST', headers: { host: HOST, origin: OWN_ORIGIN, cookie: 'dw_session=abc123' }, hasUiSession: (id) => id === 'abc123' },
    'local',
  );
  assert.equal(res.ok, true);
  if (res.ok) assert.equal(res.principal.kind, 'ui');
});

test('cookie GET without Origin is admitted (reads need no CSRF Origin)', () => {
  const res = admitWith(
    { headers: { host: HOST, cookie: 'dw_session=abc123' }, hasUiSession: (id) => id === 'abc123' },
    'read',
  );
  assert.equal(res.ok, true);
});

test('unknown session cookie is refused 401', () => {
  const res = admitWith({ headers: { host: HOST, cookie: 'dw_session=nope' } }, 'read');
  assert.deepEqual(res, { ok: false, status: 401, code: 'unauthenticated' });
});

test('route declaring no scope is refused before the handler (scenario: Route without a declared scope is refused)', () => {
  const res = admitWith({ headers: { host: HOST, authorization: `Bearer ${TOKEN}` } });
  assert.deepEqual(res, { ok: false, status: 403, code: 'no-scope-declared' });
});

test('local scope covers read and approve; read does not cover local (scope model)', () => {
  const local = admitWith({ headers: { host: HOST, authorization: `Bearer ${TOKEN}` } }, 'approve');
  assert.equal(local.ok, true);

  const readOnly = admit(
    {
      method: 'GET',
      headers: { host: HOST },
      authorities: new Set([HOST]),
      origins: new Set([OWN_ORIGIN]),
      bearerToken: TOKEN,
      hasUiSession: () => false,
      principalOverride: { kind: 'remote', id: 'device-1', scopes: ['read'] },
    },
    { scope: 'local' },
  );
  assert.deepEqual(readOnly, { ok: false, status: 403, code: 'insufficient-scope' });
});

test('remote principal never receives local scope (scenario: Remote principal never receives local scope)', () => {
  const res = admit(
    {
      method: 'GET',
      headers: { host: HOST },
      authorities: new Set([HOST]),
      origins: new Set([OWN_ORIGIN]),
      bearerToken: TOKEN,
      hasUiSession: () => false,
      principalOverride: { kind: 'remote', id: 'device-1', scopes: ['read', 'approve'] },
    },
    { scope: 'local' },
  );
  assert.deepEqual(res, { ok: false, status: 403, code: 'insufficient-scope' });
});

test('unlisted host is refused 403 remote-host while remote mode is on (scenario: Unlisted host refused)', () => {
  const res = admit(
    remoteInput({ headers: { host: 'unlisted.example.test', authorization: `Bearer ${TOKEN}` } }),
    { scope: 'read' },
  );
  assert.deepEqual(res, { ok: false, status: 403, code: 'remote-host' });
});

test('remote-looking host is refused 421 bad-host while remote mode is off (scenario: Remote request refused while remote mode is off)', () => {
  const res = admitWith(
    { headers: { host: REMOTE_HOST, authorization: `Bearer ${TOKEN}` } },
    'read',
  );
  assert.deepEqual(res, { ok: false, status: 421, code: 'bad-host' });
});

test('correct bearer token via a remote host is refused 403 and grants no principal (scenario: Bearer token via remote host refused)', () => {
  const res = admit(
    remoteInput({ headers: { host: REMOTE_HOST, authorization: `Bearer ${TOKEN}` } }),
    { scope: 'read' },
  );
  assert.deepEqual(res, { ok: false, status: 403, code: 'bearer-remote-refused' });
});

test('remote session cookie admits a read route on the allowed host (scenario: Remote read and gate approval admitted)', () => {
  const res = admit(
    remoteInput({ headers: { host: REMOTE_HOST, cookie: `__Host-dw_remote=${REMOTE_SID}` } }),
    { scope: 'read' },
  );
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.principal.kind, 'remote');
    assert.deepEqual(res.principal.scopes, ['read', 'approve']);
  }
});

test('remote session cookie admits an approve route with https Origin (scenario: Remote read and gate approval admitted)', () => {
  const res = admit(
    remoteInput({
      method: 'POST',
      headers: { host: REMOTE_HOST, origin: REMOTE_ORIGIN, cookie: `__Host-dw_remote=${REMOTE_SID}` },
    }),
    { scope: 'approve' },
  );
  assert.equal(res.ok, true);
  if (res.ok) assert.equal(res.principal.kind, 'remote');
});

test('remote mutation without https Origin is refused 403 (scenario: Remote change without https Origin refused)', () => {
  const res = admit(
    remoteInput({
      method: 'POST',
      headers: { host: REMOTE_HOST, cookie: `__Host-dw_remote=${REMOTE_SID}` },
    }),
    { scope: 'approve' },
  );
  assert.deepEqual(res, { ok: false, status: 403, code: 'remote-origin-required' });
});

test('remote mutation with http Origin is refused (scenario: Remote change without https Origin refused)', () => {
  const res = admit(
    remoteInput({
      method: 'POST',
      headers: { host: REMOTE_HOST, origin: `http://${REMOTE_HOST}`, cookie: `__Host-dw_remote=${REMOTE_SID}` },
    }),
    { scope: 'approve' },
  );
  assert.deepEqual(res, { ok: false, status: 403, code: 'bad-origin' });
});

test('remote mutation with a foreign https Origin is refused 403 bad-origin', () => {
  const res = admit(
    remoteInput({
      method: 'POST',
      headers: { host: REMOTE_HOST, origin: 'https://evil.example.test', cookie: `__Host-dw_remote=${REMOTE_SID}` },
    }),
    { scope: 'approve' },
  );
  assert.deepEqual(res, { ok: false, status: 403, code: 'bad-origin' });
});

test('remote principal on a local-scope route is refused 403 insufficient-scope (scenario: Remote terminal input refused / Remote principal never receives local scope)', () => {
  const res = admit(
    remoteInput({
      method: 'POST',
      headers: { host: REMOTE_HOST, origin: REMOTE_ORIGIN, cookie: `__Host-dw_remote=${REMOTE_SID}` },
    }),
    { scope: 'local' },
  );
  assert.deepEqual(res, { ok: false, status: 403, code: 'insufficient-scope' });
});

test('resolver scopes have local stripped defensively for remote principals', () => {
  const res = admit(
    remoteInput({
      resolveRemoteSession: () => ({ id: 'hash-x', scopes: ['read', 'approve', 'local'] }),
      headers: { host: REMOTE_HOST, cookie: '__Host-dw_remote=whatever' },
    }),
    { scope: 'local' },
  );
  assert.deepEqual(res, { ok: false, status: 403, code: 'insufficient-scope' });
});

test('expired or revoked remote session (resolver null) is refused 401 (scenario: Expired remote session refused / Revoked remote session refused)', () => {
  const res = admit(
    remoteInput({
      resolveRemoteSession: () => null,
      headers: { host: REMOTE_HOST, cookie: `__Host-dw_remote=${REMOTE_SID}` },
    }),
    { scope: 'read' },
  );
  assert.deepEqual(res, { ok: false, status: 401, code: 'unauthenticated' });
});

test('remote cookie presented with a loopback Host is ignored and refused 401 (scenario: Remote cookie useless on loopback host)', () => {
  let resolved = false;
  const res = admitWith(
    {
      headers: { host: HOST, cookie: `__Host-dw_remote=${REMOTE_SID}` },
      resolveRemoteSession: () => { resolved = true; return { id: 'hash-x', scopes: ['read'] }; },
      remoteHosts: new Set([REMOTE_HOST]),
    },
    'read',
  );
  assert.deepEqual(res, { ok: false, status: 401, code: 'unauthenticated' });
  assert.equal(resolved, false, 'the remote resolver must not run on the loopback path');
});

test('remote cookie does not rescue a wrong bearer token on the loopback host', () => {
  const res = admitWith(
    { headers: { host: HOST, authorization: 'Bearer wrong-token-value', cookie: `__Host-dw_remote=${REMOTE_SID}` } },
    'read',
  );
  assert.deepEqual(res, { ok: false, status: 401, code: 'unauthenticated' });
});

test('admitted principal lacking the route scope is refused 403 insufficient-scope (scenario: Missing scope refused)', () => {
  const res = admit(
    {
      method: 'GET',
      headers: { host: HOST },
      authorities: new Set([HOST]),
      origins: new Set([OWN_ORIGIN]),
      bearerToken: TOKEN,
      hasUiSession: () => false,
      principalOverride: { kind: 'remote', id: 'device-1', scopes: ['read'] },
    },
    { scope: 'approve' },
  );
  assert.deepEqual(res, { ok: false, status: 403, code: 'insufficient-scope' });
});

test('port-suffixed session cookies: the value this store knows is admitted, another instance cookie is ignored', () => {
  const both = 'dw_session_42510=otherinstance; dw_session_42403=abc123';
  const ok = admitWith({ headers: { host: HOST, cookie: both }, hasUiSession: (id) => id === 'abc123' }, 'read');
  assert.equal(ok.ok, true);
  const none = admitWith({ headers: { host: HOST, cookie: 'dw_session_42510=otherinstance' }, hasUiSession: (id) => id === 'abc123' }, 'read');
  assert.equal(none.ok, false);
});
