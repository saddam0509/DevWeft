// Owner-only bearer-token file (ADR-018): created 0600 when absent, read
// back to prove contents; a wider pre-existing mode is tightened on POSIX.
// Node built-ins only; no network calls.
import { randomBytes } from 'node:crypto';
import { chmodSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';

const CREATE_RACE_RETRIES = 50;
const CREATE_RACE_DELAY_MS = 10;

function sleepSync(ms: number): void {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}
import { dirname } from 'node:path';
import { ApiError } from './types.ts';

function isPosix(): boolean {
  return process.platform !== 'win32';
}

/** Read a token file's trimmed contents; `null` when empty/unreadable-absent. */
function readTokenFile(tokenFile: string): string | null {
  let raw: string;
  try {
    raw = readFileSync(tokenFile, 'utf8');
  } catch {
    return null;
  }
  const trimmed = raw.trim();
  return trimmed === '' ? null : trimmed;
}

/**
 * Return the bearer token from `tokenFile`, creating it (0600, parent 0700)
 * when absent. An existing empty file is refused rather than regenerated
 * silently. The token is compared in constant time by `admit()`.
 */
export function requireBearerToken(tokenFile: string): string {
  const existing = readTokenFile(tokenFile);
  if (existing !== null) {
    if (isPosix()) {
      try {
        if ((statSync(tokenFile).mode & 0o777) !== 0o600) chmodSync(tokenFile, 0o600);
      } catch {
        // Tightening is best-effort; the read above already succeeded.
      }
    }
    return existing;
  }

  // Distinguish "absent" (create) from "empty" (refuse). `readTokenFile`
  // conflates them, so check existence directly.
  let exists = true;
  try {
    statSync(tokenFile);
  } catch {
    exists = false;
  }
  if (exists) {
    throw new ApiError(`bearer token file ${tokenFile} is empty; refusing to admit`, 'bad-token-file', 500);
  }

  const parent = dirname(tokenFile);
  if (parent && parent !== '.') {
    mkdirSync(parent, { recursive: true, mode: 0o700 });
  }
  const token = randomBytes(32).toString('base64url');
  try {
    writeFileSync(tokenFile, `${token}\n`, { mode: 0o600, flag: 'wx' });
  } catch (err) {
    // Lost a create race: another process created the file first. Never
    // remove it. Read the winner's token; retry briefly in case the winner
    // has created the file but not finished writing the contents.
    if ((err as NodeJS.ErrnoException).code !== 'EEXIST') {
      throw new ApiError(`failed to create bearer token file ${tokenFile}: ${err instanceof Error ? err.message : String(err)}`, 'bad-token-file', 500);
    }
  }
  let created = readTokenFile(tokenFile);
  for (let i = 0; created === null && i < CREATE_RACE_RETRIES; i += 1) {
    sleepSync(CREATE_RACE_DELAY_MS);
    created = readTokenFile(tokenFile);
  }
  if (created === null) {
    throw new ApiError(`bearer token file ${tokenFile} could not be created`, 'bad-token-file', 500);
  }
  if (isPosix()) {
    try {
      if ((statSync(tokenFile).mode & 0o777) !== 0o600) chmodSync(tokenFile, 0o600);
    } catch {
      // Tightening is best-effort; the token was already read.
    }
  }
  return created;
}
