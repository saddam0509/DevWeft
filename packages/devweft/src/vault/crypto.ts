// Vault cryptography (ADR-041 decision 2; DW-006): AES-256-GCM with a
// scrypt-derived key (`node:crypto` only — no new dependency). Used by the
// encrypted-file fallback backend and the export/import bundle. A wrong
// passphrase fails GCM authentication and is refused; plaintext is never
// logged or echoed.
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'node:crypto';

const SCRYPT_N = 16_384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LEN = 32;
const IV_LEN = 12;
const TAG_LEN = 16;

/** Derive the 32-byte vault key from a user passphrase (scrypt). */
export function deriveKey(passphrase: string, salt: Buffer): Buffer {
  return scryptSync(passphrase, salt, KEY_LEN, { N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P });
}

/** Encrypt `plaintext` for `passphrase`; returns the `v1` bundle bytes. */
export function encryptWithPassphrase(plaintext: string, passphrase: string): Buffer {
  const salt = randomBytes(16);
  const iv = randomBytes(IV_LEN);
  const key = deriveKey(passphrase, salt);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  // Layout: magic(2) | saltLen(1) | salt | ivLen(1) | iv | tag | ciphertext.
  const header = Buffer.concat([
    Buffer.from('dv', 'utf8'),
    Buffer.from([salt.length]),
    salt,
    Buffer.from([iv.length]),
    iv,
    tag,
  ]);
  return Buffer.concat([header, ciphertext]);
}

/**
 * Decrypt a `v1` bundle with `passphrase`. Throws on any malformation or
 * wrong passphrase (GCM authentication) — the caller refuses the operation
 * and changes nothing.
 */
export function decryptWithPassphrase(bundle: Buffer, passphrase: string): string {
  let off = 0;
  const take = (n: number): Buffer => {
    if (off + n > bundle.length) throw new Error('malformed vault bundle');
    const slice = bundle.subarray(off, off + n);
    off += n;
    return Buffer.from(slice);
  };
  const magic = take(2).toString('utf8');
  if (magic !== 'dv') throw new Error('malformed vault bundle');
  const saltLen = take(1)[0] as number;
  const salt = take(saltLen);
  const ivLen = take(1)[0] as number;
  const iv = take(ivLen);
  const tag = take(TAG_LEN);
  const ciphertext = bundle.subarray(off);
  const key = deriveKey(passphrase, salt);
  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
}

/** Fingerprint for a secret: its last 4 characters only (e.g. `…a9F2`). */
export function fingerprintOf(secret: string): string {
  return `…${secret.slice(-4)}`;
}
