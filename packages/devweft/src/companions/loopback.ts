// Production loopback HTTP probe for companion detection (DW-025; ADR-028;
// change design-companions task 2.2, R-P01c): a bounded `node:http` GET to
// loopback hosts only (127.0.0.1, localhost, ::1), redirects refused.
// Unreachable, timed out or non-loopback resolves `null`; the caller words
// that as `unknown`, never as absent. Nothing here downloads or installs.
import { get as httpGet } from 'node:http';

/** True for loopback-only probe URLs, mirroring the discovery probe. */
export function isLoopbackUrl(url: string): boolean {
  try {
    const u = new URL(url);
    const host = u.hostname.toLowerCase();
    return u.protocol === 'http:' && (host === '127.0.0.1' || host === 'localhost' || host === '::1' || host === '[::1]');
  } catch {
    return false;
  }
}

/**
 * One bounded loopback GET. Resolves `{ status }` when any HTTP response
 * arrives (redirects are returned as their status, never followed), and
 * `null` when the URL is not loopback, unreachable, or times out. A fast
 * ECONNREFUSED resolves `{ status: 0 }` — conclusively nothing listening —
 * which {@link detectCompanion} words as not-found, never as unknown.
 */
export function httpGetLoopback(url: string, opts: { timeoutMs: number }): Promise<{ status: number } | null> {
  if (!isLoopbackUrl(url)) return Promise.resolve(null);
  return new Promise((resolve) => {
    const signal = AbortSignal.timeout(opts.timeoutMs);
    const req = httpGet(url, { signal }, (res) => {
      res.resume();
      resolve({ status: res.statusCode ?? 0 });
    });
    req.on('error', (err: NodeJS.ErrnoException) => {
      resolve(err.code === 'ECONNREFUSED' ? { status: 0 } : null);
    });
  });
}
