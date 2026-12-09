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
    ...overrides,
  };
  return admit(input, routeScope === undefined ? {} : { scope: routeScope });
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
