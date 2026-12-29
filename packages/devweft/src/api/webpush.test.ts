import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDecipheriv, createECDH, createPublicKey, hkdfSync, randomBytes, verify } from 'node:crypto';
import type { ECDH } from 'node:crypto';
import { encryptPayload, generateVapidKeys, isAllowedPushEndpoint, sendPush, vapidAuthHeader } from './webpush.ts';

const b64 = (s: string) => Buffer.from(s, 'base64url');

function receiver(): { ecdh: ECDH; auth: Buffer; sub: { endpoint: string; p256dh: string; auth: string } } {
  const ecdh = createECDH('prime256v1');
  ecdh.generateKeys();
  const auth = randomBytes(16);
  const sub = {
    endpoint: 'https://fcm.googleapis.com/fcm/send/abc',
    p256dh: ecdh.getPublicKey('base64url'),
    auth: auth.toString('base64url'),
  };
  return { ecdh, auth, sub };
}

// The user-agent side of RFC 8291.
function decrypt(body: Buffer, ecdh: ECDH, auth: Buffer): Buffer {
  const salt = body.subarray(0, 16);
  assert.equal(body.readUInt32BE(16), 4096);
  assert.equal(body[20], 65);
  const asPublic = body.subarray(21, 86);
  const hkdf = (s: Buffer, ikm: Buffer, info: Buffer | string, n: number) =>
    Buffer.from(hkdfSync('sha256', ikm, s, info, n));
  const info = Buffer.concat([Buffer.from('WebPush: info\0'), ecdh.getPublicKey(), asPublic]);
  const ikm = hkdf(auth, ecdh.computeSecret(asPublic), info, 32);
  const decipher = createDecipheriv(
    'aes-128-gcm',
    hkdf(salt, ikm, 'Content-Encoding: aes128gcm\0', 16),
    hkdf(salt, ikm, 'Content-Encoding: nonce\0', 12),
  );
  decipher.setAuthTag(body.subarray(-16));
  const plain = Buffer.concat([decipher.update(body.subarray(86, -16)), decipher.final()]);
  assert.equal(plain.at(-1), 2);
  return plain.subarray(0, -1);
}

test('RFC 8291 Appendix A vector', () => {
  const body = encryptPayload(
    {
      endpoint: 'https://fcm.googleapis.com/x',
      p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
      auth: 'BTBZMqHH6r4Tts7J_aSIgg',
    },
    Buffer.from('When I grow up, I want to be a watermelon'),
    {
      salt: b64('DGv6ra1nlYgDCS1FRnbzlw'),
      asPrivateKeyJwk: { kty: 'EC', crv: 'P-256', d: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw' },
    },
  );
  const expected =
    'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN';
  assert.deepEqual(Buffer.from(body), b64(expected));
});

test('receiver decrypts a fresh payload, up to the size limit', () => {
  const { ecdh, auth, sub } = receiver();
  for (const plain of [Buffer.from('{"kind":"failed"}'), randomBytes(3993)]) {
    const body = Buffer.from(encryptPayload(sub, plain));
    assert.ok(body.length <= 4096);
    assert.deepEqual(decrypt(body, ecdh, auth), plain);
  }
});

test('oversized payload throws', () => {
  assert.throws(() => encryptPayload(receiver().sub, new Uint8Array(3994)), RangeError);
});

test('endpoint allowlist', () => {
  const allowed = [
    'https://fcm.googleapis.com/fcm/send/abc',
    'https://fcm.googleapis.com:443/x',
    'https://updates.push.services.mozilla.com/wpush/v2/abc',
    'https://web.push.apple.com/abc',
    'https://wns2-par02p.notify.windows.com/w/?token=abc',
  ];
  const refused = [
    'http://fcm.googleapis.com/x',
    'https://fcm.googleapis.com:8443/x',
    'https://user@fcm.googleapis.com/x',
    'https://user:pw@web.push.apple.com/x',
    'https://evil-push.apple.com.attacker.net/x',
    'https://web.push.apple.com.attacker.net/x',
    'https://xpush.apple.com/x',
    'https://push.apple.com/x',
    'https://.push.apple.com/x',
    'https://evilfcm.googleapis.com/x',
    'https://a.fcm.googleapis.com/x',
    'https://fcm.googleapis.com./x',
    'https://fcm.googleapis.com@attacker.net/x',
    'https://attacker.net\\@fcm.googleapis.com/x',
    'https://attacker.net/https://fcm.googleapis.com',
    'https://attacker.net#.push.apple.com',
    'https://notify.windows.com/x',
    'https://127.0.0.1/x',
    'https://[::1]/x',
    'https://localhost/x',
    'ftp://fcm.googleapis.com/x',
    'fcm.googleapis.com',
    'not a url',
    '',
  ];
  for (const url of allowed) assert.equal(isAllowedPushEndpoint(url), true, url);
  for (const url of refused) assert.equal(isAllowedPushEndpoint(url), false, url);
});

function checkVapid(header: string, keys: { publicKey: string }, now: number): void {
  const [, jwt, k] = /^vapid t=([^,]+), k=(.+)$/.exec(header)!;
  assert.equal(k, keys.publicKey);
  const [h, c, s] = jwt!.split('.');
  const point = b64(keys.publicKey);
  assert.equal(point.length, 65);
  const key = createPublicKey({
    key: {
      kty: 'EC',
      crv: 'P-256',
      x: point.subarray(1, 33).toString('base64url'),
      y: point.subarray(33).toString('base64url'),
    },
    format: 'jwk',
  });
  assert.ok(verify('sha256', Buffer.from(`${h}.${c}`), { key, dsaEncoding: 'ieee-p1363' }, b64(s!)));
  assert.deepEqual(JSON.parse(b64(h!).toString()), { typ: 'JWT', alg: 'ES256' });
  assert.deepEqual(JSON.parse(b64(c!).toString()), {
    aud: 'https://fcm.googleapis.com',
    exp: now + 43200,
    sub: 'mailto:owner@example.com',
  });
}

test('VAPID header verifies with the public key', () => {
  const keys = generateVapidKeys();
  const header = vapidAuthHeader('https://fcm.googleapis.com/fcm/send/abc', keys, 'mailto:owner@example.com', 1000);
  checkVapid(header, keys, 1000);
});

test('sendPush posts an encrypted body and reports gone', async () => {
  const { ecdh, auth, sub } = receiver();
  const keys = generateVapidKeys();
  for (const [status, gone] of [[201, false], [404, true], [410, true], [500, false]] as const) {
    let seen: RequestInit | undefined;
    const fetchImpl: typeof fetch = async (url, init) => {
      assert.equal(url, sub.endpoint);
      seen = init;
      return new Response(null, { status });
    };
    const opts = { subject: 'mailto:owner@example.com', nowSec: 1000, fetchImpl };
    assert.deepEqual(await sendPush(sub, { kind: 'failed' }, keys, opts), { status, gone });
    const headers = seen!.headers as Record<string, string>;
    assert.equal(seen!.method, 'POST');
    assert.equal(seen!.redirect, 'error');
    assert.ok(seen!.signal);
    assert.equal(headers['TTL'], '86400');
    assert.equal(headers['Urgency'], 'normal');
    assert.equal(headers['Content-Encoding'], 'aes128gcm');
    assert.equal(headers['Content-Type'], 'application/octet-stream');
    checkVapid(headers['Authorization']!, keys, 1000);
    assert.deepEqual(JSON.parse(decrypt(Buffer.from(seen!.body as Uint8Array), ecdh, auth).toString()), {
      kind: 'failed',
    });
  }
});

test('sendPush refuses a disallowed endpoint without fetching', async () => {
  let called = false;
  const fetchImpl: typeof fetch = async () => {
    called = true;
    return new Response(null);
  };
  const sub = { ...receiver().sub, endpoint: 'https://attacker.net/x' };
  await assert.rejects(
    sendPush(sub, {}, generateVapidKeys(), { subject: 'mailto:owner@example.com', fetchImpl }),
    /allowlist/,
  );
  assert.equal(called, false);
});
