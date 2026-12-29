import assert from 'node:assert/strict';
import { createHash, generateKeyPairSync, sign, type KeyObject } from 'node:crypto';
import { describe, it } from 'node:test';
import { newChallenge, verifyAssertion, verifyRegistration, type PasskeyCredential } from './webauthn.ts';

const RP = 'devweft.local';
const ORIGIN = 'https://devweft.local:7420';

type Enc = number | Buffer | string | Enc[] | Map<Enc, Enc>;

function head(major: number, n: number): Buffer {
  if (n < 24) return Buffer.from([(major << 5) | n]);
  if (n < 0x100) return Buffer.from([(major << 5) | 24, n]);
  if (n < 0x10000) {
    const b = Buffer.alloc(3);
    b[0] = (major << 5) | 25;
    b.writeUInt16BE(n, 1);
    return b;
  }
  const b = Buffer.alloc(5);
  b[0] = (major << 5) | 26;
  b.writeUInt32BE(n, 1);
  return b;
}

function cbor(v: Enc): Buffer {
  if (typeof v === 'number') return v >= 0 ? head(0, v) : head(1, -1 - v);
  if (Buffer.isBuffer(v)) return Buffer.concat([head(2, v.length), v]);
  if (typeof v === 'string') return Buffer.concat([head(3, Buffer.byteLength(v)), Buffer.from(v)]);
  if (Array.isArray(v)) return Buffer.concat([head(4, v.length), ...v.map(cbor)]);
  return Buffer.concat([head(5, v.size), ...[...v].flatMap(([k, x]) => [cbor(k), cbor(x)])]);
}

const b64 = (b: Buffer): string => b.toString('base64url');
const FLAGS = 0x01 | 0x04;

function authData(flags: number, count: number, attested?: Buffer, rpId = RP): Buffer {
  const c = Buffer.alloc(4);
  c.writeUInt32BE(count);
  return Buffer.concat([createHash('sha256').update(rpId).digest(), Buffer.from([flags]), c, attested ?? Buffer.alloc(0)]);
}

function coseKey(pub: KeyObject, kind: 'ec' | 'rsa'): Buffer {
  const jwk = pub.export({ format: 'jwk' });
  const raw = (s: string | undefined): Buffer => Buffer.from(s ?? '', 'base64url');
  return kind === 'ec'
    ? cbor(new Map<Enc, Enc>([[1, 2], [3, -7], [-1, 1], [-2, raw(jwk.x)], [-3, raw(jwk.y)]]))
    : cbor(new Map<Enc, Enc>([[1, 3], [3, -257], [-1, raw(jwk.n)], [-2, raw(jwk.e)]]));
}

function clientData(type: string, challenge: string, origin = ORIGIN): string {
  return b64(Buffer.from(JSON.stringify({ type, challenge, origin, crossOrigin: false })));
}

function makeAuthenticator(kind: 'ec' | 'rsa') {
  const { publicKey, privateKey } =
    kind === 'ec' ? generateKeyPairSync('ec', { namedCurve: 'P-256' }) : generateKeyPairSync('rsa', { modulusLength: 2048 });
  const credId = Buffer.from('cred-id-0123456789');
  const attested = (): Buffer => {
    const len = Buffer.alloc(2);
    len.writeUInt16BE(credId.length);
    return Buffer.concat([Buffer.alloc(16), len, credId, coseKey(publicKey, kind)]);
  };
  return {
    register(o: { challenge: string; fmt?: string; flags?: number; rpId?: string; type?: string; origin?: string; extra?: Buffer }) {
      const ad = authData((o.flags ?? FLAGS) | 0x40, 0, attested(), o.rpId);
      const att = cbor(new Map<Enc, Enc>([['fmt', o.fmt ?? 'none'], ['attStmt', new Map()], ['authData', ad]]));
      return {
        attestationObject: b64(Buffer.concat([att, o.extra ?? Buffer.alloc(0)])),
        clientDataJSON: clientData(o.type ?? 'webauthn.create', o.challenge, o.origin),
      };
    },
    assert(o: { challenge: string; count: number; flags?: number; rpId?: string; type?: string; origin?: string }) {
      const ad = authData(o.flags ?? FLAGS, o.count, undefined, o.rpId);
      const cd = clientData(o.type ?? 'webauthn.get', o.challenge, o.origin);
      const signed = Buffer.concat([ad, createHash('sha256').update(Buffer.from(cd, 'base64url')).digest()]);
      return { authenticatorData: b64(ad), clientDataJSON: cd, signature: b64(sign('sha256', signed, privateKey)) };
    },
  };
}

function registerOk(kind: 'ec' | 'rsa') {
  const a = makeAuthenticator(kind);
  const challenge = newChallenge();
  const res = verifyRegistration({ ...a.register({ challenge }), expectedChallenge: challenge, expectedOrigin: ORIGIN, rpId: RP });
  assert.equal(res.ok, true, JSON.stringify(res));
  return { a, credential: (res as { credential: PasskeyCredential }).credential };
}

function assertWith(credential: PasskeyCredential, resp: ReturnType<ReturnType<typeof makeAuthenticator>['assert']>, challenge: string) {
  return verifyAssertion({ credential, ...resp, expectedChallenge: challenge, expectedOrigin: ORIGIN, rpId: RP });
}

const reg = (r: Record<string, string>, challenge: string) =>
  verifyRegistration({ attestationObject: r.attestationObject!, clientDataJSON: r.clientDataJSON!, expectedChallenge: challenge, expectedOrigin: ORIGIN, rpId: RP });

describe('webauthn', () => {
  it('newChallenge is 32 bytes base64url without padding', () => {
    const c = newChallenge();
    assert.match(c, /^[A-Za-z0-9_-]{43}$/);
    assert.equal(Buffer.from(c, 'base64url').length, 32);
  });

  for (const kind of ['ec', 'rsa'] as const) {
    it(`${kind === 'ec' ? 'ES256' : 'RS256'} register + assert ok`, () => {
      const { a, credential } = registerOk(kind);
      assert.equal(credential.alg, kind === 'ec' ? -7 : -257);
      assert.equal(credential.id, b64(Buffer.from('cred-id-0123456789')));
      const ch = newChallenge();
      const res = assertWith(credential, a.assert({ challenge: ch, count: 0 }), ch);
      assert.deepEqual(res, { ok: true, signCount: 0 });
    });
  }

  it('accepts padded base64url', () => {
    const a = makeAuthenticator('ec');
    const ch = newChallenge();
    const r = a.register({ challenge: ch });
    const pad = (s: string): string => s + '='.repeat((4 - (s.length % 4)) % 4);
    assert.equal(reg({ attestationObject: pad(r.attestationObject), clientDataJSON: pad(r.clientDataJSON) }, ch).ok, true);
  });

  it('registration rejects wrong rpId, origin, challenge, type, flags, fmt', () => {
    const a = makeAuthenticator('ec');
    const ch = newChallenge();
    const cases: [Parameters<typeof a.register>[0], string][] = [
      [{ challenge: ch, rpId: 'evil.example' }, 'rp-id-mismatch'],
      [{ challenge: ch, origin: 'https://evil.example' }, 'origin-mismatch'],
      [{ challenge: newChallenge() }, 'challenge-mismatch'],
      [{ challenge: ch, type: 'webauthn.get' }, 'client-data-type'],
      [{ challenge: ch, flags: 0x01 }, 'user-not-verified'],
      [{ challenge: ch, flags: 0x04 }, 'user-not-present'],
      [{ challenge: ch, fmt: 'packed' }, 'unsupported-attestation-fmt'],
      [{ challenge: ch, extra: Buffer.from([0]) }, 'cbor-trailing-bytes'],
    ];
    for (const [opts, reason] of cases) assert.deepEqual(reg(a.register(opts), ch), { ok: false, reason });
  });

  it('assertion rejects wrong rpId, origin, challenge, type, flags', () => {
    const { a, credential } = registerOk('ec');
    const ch = newChallenge();
    const cases: [Parameters<typeof a.assert>[0], string][] = [
      [{ challenge: ch, count: 1, rpId: 'evil.example' }, 'rp-id-mismatch'],
      [{ challenge: ch, count: 1, origin: 'https://evil.example' }, 'origin-mismatch'],
      [{ challenge: newChallenge(), count: 1 }, 'challenge-mismatch'],
      [{ challenge: ch, count: 1, type: 'webauthn.create' }, 'client-data-type'],
      [{ challenge: ch, count: 1, flags: 0x01 }, 'user-not-verified'],
      [{ challenge: ch, count: 1, flags: 0x04 }, 'user-not-present'],
    ];
    for (const [opts, reason] of cases) assert.deepEqual(assertWith(credential, a.assert(opts), ch), { ok: false, reason });
  });

  it('rejects a tampered signature', () => {
    for (const kind of ['ec', 'rsa'] as const) {
      const { a, credential } = registerOk(kind);
      const ch = newChallenge();
      const resp = a.assert({ challenge: ch, count: 1 });
      const sig = Buffer.from(resp.signature, 'base64url');
      sig[sig.length - 1]! ^= 0xff;
      assert.deepEqual(assertWith(credential, { ...resp, signature: b64(sig) }, ch), { ok: false, reason: 'bad-signature' });
    }
  });

  it('enforces strictly increasing counter', () => {
    const { a, credential } = registerOk('ec');
    const ch = newChallenge();
    const stored = { ...credential, signCount: 5 };
    assert.deepEqual(assertWith(stored, a.assert({ challenge: ch, count: 5 }), ch), { ok: false, reason: 'counter-regression' });
    assert.deepEqual(assertWith(stored, a.assert({ challenge: ch, count: 3 }), ch), { ok: false, reason: 'counter-regression' });
    assert.deepEqual(assertWith(stored, a.assert({ challenge: ch, count: 6 }), ch), { ok: true, signCount: 6 });
  });

  it('malformed input returns ok:false without throwing', () => {
    const { a, credential } = registerOk('ec');
    const ch = newChallenge();
    const good = a.register({ challenge: ch });
    const att = Buffer.from(good.attestationObject, 'base64url');
    const bad = [
      b64(att.subarray(0, att.length - 10)), // truncated
      b64(Buffer.from([0xbf, 0xff])), // indefinite map
      b64(Buffer.from([0xc2, 0x40])), // tag
      b64(Buffer.from([0x1c])), // reserved info
      b64(Buffer.alloc(0)),
      'not base64!',
    ];
    for (const attestationObject of bad) {
      const r = reg({ attestationObject, clientDataJSON: good.clientDataJSON }, ch);
      assert.equal(r.ok, false);
    }
    assert.equal(reg({ attestationObject: good.attestationObject, clientDataJSON: b64(Buffer.from('{oops')) }, ch).ok, false);
    const resp = a.assert({ challenge: ch, count: 1 });
    const truncated = b64(Buffer.from(resp.authenticatorData, 'base64url').subarray(0, 20));
    assert.deepEqual(assertWith(credential, { ...resp, authenticatorData: truncated }, ch), { ok: false, reason: 'auth-data-truncated' });
    assert.equal(assertWith({ ...credential, publicKeyJwk: { kty: 'EC' } }, resp, ch).ok, false);
  });
});
