// Minimal WebAuthn (passkey) verification for phone-control re-confirm (ADR-046).
// Only node:crypto; attestation fmt 'none' only; ES256 and RS256 keys.
import { createHash, createPublicKey, randomBytes, timingSafeEqual, verify, type JsonWebKey as NodeJwk } from 'node:crypto';

export interface PasskeyCredential {
  id: string;
  publicKeyJwk: JsonWebKey;
  alg: -7 | -257;
  signCount: number;
}
export type VerifyFail = { ok: false; reason: string };

type Cbor = number | Buffer | string | boolean | null | Cbor[] | Map<Cbor, Cbor>;

class Fail extends Error {}
const fail = (reason: string): never => {
  throw new Fail(reason);
};

const FLAG_UP = 0x01;
const FLAG_UV = 0x04;
const FLAG_AT = 0x40;
const FLAG_ED = 0x80;
const MAX_DEPTH = 8;

export function newChallenge(): string {
  return randomBytes(32).toString('base64url');
}

function b64u(s: unknown, field: string): Buffer {
  if (typeof s !== 'string' || !/^[A-Za-z0-9_-]*={0,2}$/.test(s)) fail(`bad-base64url:${field}`);
  return Buffer.from((s as string).replace(/=+$/, ''), 'base64url');
}

function decodeItem(buf: Buffer, pos: number, depth: number): [Cbor, number] {
  if (depth > MAX_DEPTH) fail('cbor-too-deep');
  if (pos >= buf.length) fail('cbor-truncated');
  const head = buf[pos]!;
  const major = head >> 5;
  const info = head & 0x1f;
  pos++;
  if (major === 7) {
    if (info === 20) return [false, pos];
    if (info === 21) return [true, pos];
    if (info === 22) return [null, pos];
    return fail('cbor-unsupported-simple');
  }
  let arg: number;
  if (info < 24) arg = info;
  else if (info === 24 || info === 25 || info === 26 || info === 27) {
    const size = 1 << (info - 24);
    if (pos + size > buf.length) fail('cbor-truncated');
    if (size === 8) {
      const big = buf.readBigUInt64BE(pos);
      if (big > BigInt(Number.MAX_SAFE_INTEGER)) fail('cbor-int-too-large');
      arg = Number(big);
    } else arg = buf.readUIntBE(pos, size);
    pos += size;
  } else return fail('cbor-indefinite-or-reserved');

  switch (major) {
    case 0:
      return [arg, pos];
    case 1:
      return [-1 - arg, pos];
    case 2:
    case 3: {
      if (pos + arg > buf.length) fail('cbor-truncated');
      const bytes = buf.subarray(pos, pos + arg);
      return [major === 2 ? Buffer.from(bytes) : bytes.toString('utf8'), pos + arg];
    }
    case 4: {
      if (arg > buf.length - pos) fail('cbor-truncated');
      const out: Cbor[] = [];
      for (let i = 0; i < arg; i++) {
        const [v, next] = decodeItem(buf, pos, depth + 1);
        out.push(v);
        pos = next;
      }
      return [out, pos];
    }
    case 5: {
      if (arg * 2 > buf.length - pos) fail('cbor-truncated');
      const out = new Map<Cbor, Cbor>();
      for (let i = 0; i < arg; i++) {
        const [k, afterKey] = decodeItem(buf, pos, depth + 1);
        if (typeof k !== 'string' && typeof k !== 'number') fail('cbor-bad-map-key');
        if (out.has(k)) fail('cbor-duplicate-key');
        const [v, afterVal] = decodeItem(buf, afterKey, depth + 1);
        out.set(k, v);
        pos = afterVal;
      }
      return [out, pos];
    }
    default:
      return fail('cbor-unsupported-tag');
  }
}

/** Decodes one CBOR item starting at `pos`; returns the value and the end offset. */
function decodeCbor(buf: Buffer, pos = 0): [Cbor, number] {
  return decodeItem(buf, pos, 0);
}

function decodeCborExact(buf: Buffer): Cbor {
  const [v, end] = decodeCbor(buf);
  if (end !== buf.length) fail('cbor-trailing-bytes');
  return v;
}

function constantTimeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

function checkClientData(
  raw: Buffer,
  type: string,
  expectedChallenge: string,
  expectedOrigin: string,
): void {
  let cd: unknown;
  try {
    cd = JSON.parse(raw.toString('utf8'));
  } catch {
    fail('client-data-not-json');
  }
  if (typeof cd !== 'object' || cd === null) return fail('client-data-not-object');
  const c = cd as Record<string, unknown>;
  if (c.type !== type) fail('client-data-type');
  const strip = (s: string): string => s.replace(/=+$/, '');
  if (typeof c.challenge !== 'string' || !constantTimeEqual(strip(c.challenge), strip(expectedChallenge)))
    fail('challenge-mismatch');
  if (c.origin !== expectedOrigin) fail('origin-mismatch');
  if (c.crossOrigin === true) fail('cross-origin');
}

interface AuthData {
  flags: number;
  signCount: number;
  attested: { credId: Buffer; coseKey: Cbor } | undefined;
}

function parseAuthData(buf: Buffer, rpId: string): AuthData {
  if (buf.length < 37) fail('auth-data-truncated');
  const rpIdHash = createHash('sha256').update(rpId).digest();
  if (!timingSafeEqual(buf.subarray(0, 32), rpIdHash)) fail('rp-id-mismatch');
  const flags = buf[32]!;
  if (!(flags & FLAG_UP)) fail('user-not-present');
  if (!(flags & FLAG_UV)) fail('user-not-verified');
  const signCount = buf.readUInt32BE(33);
  let pos = 37;
  let attested: AuthData['attested'];
  if (flags & FLAG_AT) {
    if (pos + 18 > buf.length) fail('auth-data-truncated');
    const credIdLen = buf.readUInt16BE(pos + 16);
    pos += 18;
    if (credIdLen === 0 || pos + credIdLen > buf.length) fail('auth-data-truncated');
    const credId = Buffer.from(buf.subarray(pos, pos + credIdLen));
    pos += credIdLen;
    const [coseKey, next] = decodeCbor(buf, pos);
    pos = next;
    attested = { credId, coseKey };
  }
  if (flags & FLAG_ED) pos = decodeCbor(buf, pos)[1];
  // Nothing may follow the declared sections; leftover bytes mean a malformed or smuggled blob.
  if (pos !== buf.length) fail('auth-data-trailing-bytes');
  return { flags, signCount, attested };
}

function coseToJwk(key: Cbor): { jwk: JsonWebKey; alg: -7 | -257 } {
  if (!(key instanceof Map)) return fail('cose-not-map');
  const bytes = (label: number): Buffer => {
    const v = key.get(label);
    return Buffer.isBuffer(v) ? v : fail('cose-missing-param');
  };
  const kty = key.get(1);
  const alg = key.get(3);
  let jwk: JsonWebKey;
  if (kty === 2 && alg === -7) {
    if (key.get(-1) !== 1) fail('cose-unsupported-curve');
    const x = bytes(-2);
    const y = bytes(-3);
    if (x.length !== 32 || y.length !== 32) fail('cose-bad-ec-point');
    jwk = { kty: 'EC', crv: 'P-256', x: x.toString('base64url'), y: y.toString('base64url') };
  } else if (kty === 3 && alg === -257) {
    jwk = { kty: 'RSA', n: bytes(-1).toString('base64url'), e: bytes(-2).toString('base64url') };
  } else return fail('cose-unsupported-alg');
  try {
    createPublicKey({ key: jwk as NodeJwk, format: 'jwk' });
  } catch {
    fail('cose-key-invalid');
  }
  return { jwk, alg: alg as -7 | -257 };
}

function guard<T>(fn: () => T): T | VerifyFail {
  try {
    return fn();
  } catch (err) {
    return { ok: false, reason: err instanceof Fail ? err.message : 'malformed' };
  }
}

export function verifyRegistration(input: {
  attestationObject: string;
  clientDataJSON: string;
  expectedChallenge: string;
  expectedOrigin: string;
  rpId: string;
}): { ok: true; credential: PasskeyCredential } | VerifyFail {
  return guard(() => {
    checkClientData(b64u(input.clientDataJSON, 'clientDataJSON'), 'webauthn.create', input.expectedChallenge, input.expectedOrigin);
    const att = decodeCborExact(b64u(input.attestationObject, 'attestationObject'));
    if (!(att instanceof Map)) return fail('attestation-not-map');
    if (att.get('fmt') !== 'none') fail('unsupported-attestation-fmt');
    const stmt = att.get('attStmt');
    if (!(stmt instanceof Map) || stmt.size !== 0) fail('attestation-statement-not-empty');
    const authData = att.get('authData');
    if (!Buffer.isBuffer(authData)) return fail('auth-data-missing');
    const parsed = parseAuthData(authData, input.rpId);
    if (!parsed.attested) return fail('no-attested-credential');
    const { jwk, alg } = coseToJwk(parsed.attested.coseKey);
    return {
      ok: true as const,
      credential: { id: parsed.attested.credId.toString('base64url'), publicKeyJwk: jwk, alg, signCount: parsed.signCount },
    };
  });
}

export function verifyAssertion(input: {
  credential: PasskeyCredential;
  authenticatorData: string;
  clientDataJSON: string;
  signature: string;
  expectedChallenge: string;
  expectedOrigin: string;
  rpId: string;
}): { ok: true; signCount: number } | VerifyFail {
  return guard(() => {
    const clientData = b64u(input.clientDataJSON, 'clientDataJSON');
    checkClientData(clientData, 'webauthn.get', input.expectedChallenge, input.expectedOrigin);
    const authData = b64u(input.authenticatorData, 'authenticatorData');
    const parsed = parseAuthData(authData, input.rpId);
    const signed = Buffer.concat([authData, createHash('sha256').update(clientData).digest()]);
    const { alg, publicKeyJwk, signCount: stored } = input.credential;
    if (alg !== -7 && alg !== -257) fail('unsupported-alg');
    let good = false;
    try {
      // ES256 assertions are DER-encoded, which is node's default dsaEncoding; RSA defaults to PKCS1 v1.5.
      good = verify('sha256', signed, { key: publicKeyJwk as NodeJwk, format: 'jwk' }, b64u(input.signature, 'signature'));
    } catch {
      good = false;
    }
    if (!good) fail('bad-signature');
    if ((stored > 0 || parsed.signCount > 0) && parsed.signCount <= stored) fail('counter-regression');
    return { ok: true as const, signCount: parsed.signCount };
  });
}
