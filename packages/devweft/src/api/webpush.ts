// Web Push sender: RFC 8291 encryption and RFC 8292 VAPID on node:crypto only (ADR-046).
import { createCipheriv, createECDH, createPrivateKey, generateKeyPairSync, hkdfSync, randomBytes, sign } from 'node:crypto';
import type { JsonWebKey as NodeJwk } from 'node:crypto';

export interface VapidKeys {
  publicKey: string;
  privateKeyJwk: JsonWebKey;
}

export interface PushSubscriptionKeys {
  endpoint: string;
  p256dh: string;
  auth: string;
}

const RECORD_SIZE = 4096;
// RFC 8291 §4: 4096 minus the 86-byte header, the 16-byte tag and the padding delimiter.
const MAX_PAYLOAD = 3993;
const EXACT_HOSTS = ['fcm.googleapis.com', 'updates.push.services.mozilla.com'];
const HOST_SUFFIXES = ['.push.apple.com', '.notify.windows.com'];

export function generateVapidKeys(): VapidKeys {
  const jwk = generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey.export({ format: 'jwk' });
  const point = Buffer.concat([Buffer.from([4]), Buffer.from(jwk.x!, 'base64url'), Buffer.from(jwk.y!, 'base64url')]);
  return { publicKey: point.toString('base64url'), privateKeyJwk: jwk };
}

export function isAllowedPushEndpoint(endpoint: string): boolean {
  try {
    const url = new URL(endpoint);
    // URL drops an explicit :443, so any remaining port is non-default.
    if (url.protocol !== 'https:' || url.username !== '' || url.password !== '' || url.port !== '') return false;
    const host = url.hostname;
    return EXACT_HOSTS.includes(host) || HOST_SUFFIXES.some((s) => host.length > s.length && host.endsWith(s));
  } catch {
    return false;
  }
}

function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array | string, length: number): Buffer {
  return Buffer.from(hkdfSync('sha256', ikm, salt, info, length));
}

export function encryptPayload(
  sub: PushSubscriptionKeys,
  payload: Uint8Array,
  opts: { salt?: Uint8Array; asPrivateKeyJwk?: JsonWebKey } = {},
): Uint8Array {
  if (payload.length > MAX_PAYLOAD) throw new RangeError(`push payload exceeds ${MAX_PAYLOAD} bytes`);
  const uaPublic = Buffer.from(sub.p256dh, 'base64url');
  const auth = Buffer.from(sub.auth, 'base64url');
  const salt = opts.salt ?? randomBytes(16);

  const ecdh = createECDH('prime256v1');
  if (opts.asPrivateKeyJwk) ecdh.setPrivateKey(opts.asPrivateKeyJwk.d!, 'base64url');
  else ecdh.generateKeys();
  const asPublic = ecdh.getPublicKey();

  const keyInfo = Buffer.concat([Buffer.from('WebPush: info\0'), uaPublic, asPublic]);
  const ikm = hkdf(auth, ecdh.computeSecret(uaPublic), keyInfo, 32);
  const cipher = createCipheriv(
    'aes-128-gcm',
    hkdf(salt, ikm, 'Content-Encoding: aes128gcm\0', 16),
    hkdf(salt, ikm, 'Content-Encoding: nonce\0', 12),
  );

  const header = Buffer.alloc(21);
  header.set(salt, 0);
  header.writeUInt32BE(RECORD_SIZE, 16);
  header.writeUInt8(asPublic.length, 20);
  return Buffer.concat([
    header,
    asPublic,
    cipher.update(payload),
    cipher.update(Buffer.from([2])), // last-record delimiter
    cipher.final(),
    cipher.getAuthTag(),
  ]);
}

export function vapidAuthHeader(endpoint: string, keys: VapidKeys, subject: string, nowSec: number): string {
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const claims = { aud: new URL(endpoint).origin, exp: nowSec + 12 * 3600, sub: subject };
  const input = `${encode({ typ: 'JWT', alg: 'ES256' })}.${encode(claims)}`;
  const key = createPrivateKey({ key: keys.privateKeyJwk as NodeJwk, format: 'jwk' });
  const signature = sign('sha256', Buffer.from(input), { key, dsaEncoding: 'ieee-p1363' });
  return `vapid t=${input}.${signature.toString('base64url')}, k=${keys.publicKey}`;
}

export async function sendPush(
  sub: PushSubscriptionKeys,
  payload: Record<string, unknown>,
  keys: VapidKeys,
  opts: { subject: string; ttlSec?: number; nowSec?: number; fetchImpl?: typeof fetch; timeoutMs?: number },
): Promise<{ status: number; gone: boolean }> {
  if (!isAllowedPushEndpoint(sub.endpoint)) throw new Error('push endpoint is not on the allowlist');
  const nowSec = opts.nowSec ?? Math.floor(Date.now() / 1000);
  const res = await (opts.fetchImpl ?? fetch)(sub.endpoint, {
    method: 'POST',
    headers: {
      TTL: String(opts.ttlSec ?? 86400),
      Urgency: 'normal',
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      Authorization: vapidAuthHeader(sub.endpoint, keys, opts.subject, nowSec),
    },
    body: new Uint8Array(encryptPayload(sub, Buffer.from(JSON.stringify(payload)))),
    // A redirect would leave the allowlist.
    redirect: 'error',
    signal: AbortSignal.timeout(opts.timeoutMs ?? 10000),
  });
  await res.body?.cancel();
  return { status: res.status, gone: res.status === 404 || res.status === 410 };
}
