// Rate-limit header parsing for the free-model router. Pure: no I/O, clock
// injected via `now`. Header names are matched case-insensitively.
import type { RateLimitInfo } from './types.ts';

const HEADER = {
  retryAfter: 'retry-after',
  remaining: 'x-ratelimit-remaining',
  limit: 'x-ratelimit-limit',
  reset: 'x-ratelimit-reset',
  remainingRequests: 'x-ratelimit-remaining-requests',
  limitRequests: 'x-ratelimit-limit-requests',
  resetRequests: 'x-ratelimit-reset-requests',
  remainingTokens: 'x-ratelimit-remaining-tokens',
  limitTokens: 'x-ratelimit-limit-tokens',
  resetTokens: 'x-ratelimit-reset-tokens',
  shouldRetry: 'x-should-retry',
} as const;

function headerValue(
  headers: Headers | Record<string, string>,
  name: string,
): string | undefined {
  if ('get' in headers) {
    const v = (headers as Headers).get(name);
    return v === null ? undefined : v;
  }
  const record = headers as Record<string, string>;
  const key = Object.keys(record).find((k) => k.toLowerCase() === name.toLowerCase());
  return key === undefined ? undefined : record[key];
}

function parseIntSeconds(value: string): number | undefined {
  const n = Number(value);
  if (!Number.isFinite(n) || !Number.isInteger(n)) return undefined;
  return n;
}

/** Counts and reset times are never negative; a negative value is garbage. */
function parseCount(value: string): number | undefined {
  const n = parseIntSeconds(value);
  return n !== undefined && n >= 0 ? n : undefined;
}

/** Parse an HTTP-date into epoch ms, or undefined when it is not a date. */
function parseHttpDateMs(value: string): number | undefined {
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : undefined;
}

// Go-style duration: `<number><unit>` runs, e.g. `2m59.56s`, `7.66s`, `1h2m`, `250ms`.
// Units recognised: h, m, s, ms, us, µs, ns. The whole string must be consumed.
const DURATION_RE = /(\d+(?:\.\d+)?)\s*(ns|us|µs|ms|s|m|h)/g;

function parseDurationMs(value: string): number | undefined {
  const v = value.trim();
  if (v.length === 0) return undefined;
  let totalMs = 0;
  let matchedAny = false;
  let lastIndex = 0;
  for (const match of v.matchAll(DURATION_RE)) {
    if (match.index !== lastIndex) break; // gap → not a clean duration
    matchedAny = true;
    lastIndex = match[0].length + match.index;
    const num = Number(match[1]);
    let ms = 0;
    switch (match[2]) {
      case 'h':
        ms = num * 3_600_000;
        break;
      case 'm':
        ms = num * 60_000;
        break;
      case 's':
        ms = num * 1000;
        break;
      case 'ms':
        ms = num;
        break;
      case 'us':
      case 'µs':
        ms = num / 1000;
        break;
      case 'ns':
        ms = num / 1_000_000;
        break;
    }
    totalMs += ms;
  }
  if (!matchedAny || lastIndex !== v.length) return undefined;
  return totalMs;
}

export function parseRateLimit(
  headers: Headers | Record<string, string>,
  now: number,
): RateLimitInfo {
  const info: RateLimitInfo = {};

  // retry-after: integer seconds, or an HTTP-date (ms until that date, never negative).
  // Negative seconds are ignored (they are not a valid wait time). When the
  // value parses as an integer we do not fall through to date parsing.
  const ra = headerValue(headers, HEADER.retryAfter);
  if (ra !== undefined) {
    const seconds = parseIntSeconds(ra.trim());
    if (seconds !== undefined) {
      if (seconds >= 0) info.retryAfterMs = seconds * 1000;
    } else {
      const dateMs = parseHttpDateMs(ra.trim());
      if (dateMs !== undefined) {
        info.retryAfterMs = Math.max(0, dateMs - now);
      }
    }
  }

  // OpenRouter / standard integer headers.
  const remaining = headerValue(headers, HEADER.remaining);
  if (remaining !== undefined) {
    const n = parseCount(remaining.trim());
    if (n !== undefined) info.remaining = n;
  }
  const limit = headerValue(headers, HEADER.limit);
  if (limit !== undefined) {
    const n = parseCount(limit.trim());
    if (n !== undefined) info.limit = n;
  }
  const reset = headerValue(headers, HEADER.reset);
  if (reset !== undefined) {
    const n = parseCount(reset.trim());
    if (n !== undefined) {
      if (n > 1e12) {
        info.resetAt = n; // epoch ms
      } else if (n > 1e9) {
        info.resetAt = n * 1000; // epoch seconds
      } else {
        info.resetAt = now + n * 1000; // seconds from now
      }
    }
  }

  // Groq `-requests` values take precedence for remaining/limit when present.
  const remReq = headerValue(headers, HEADER.remainingRequests);
  const limReq = headerValue(headers, HEADER.limitRequests);
  const resetReq = headerValue(headers, HEADER.resetRequests);
  const hasRequests =
    remReq !== undefined || limReq !== undefined || resetReq !== undefined;

  if (hasRequests) {
    if (remReq !== undefined) {
      const n = parseCount(remReq.trim());
      if (n !== undefined) info.remaining = n;
    }
    if (limReq !== undefined) {
      const n = parseCount(limReq.trim());
      if (n !== undefined) info.limit = n;
    }
  } else {
    const remTok = headerValue(headers, HEADER.remainingTokens);
    if (remTok !== undefined) {
      const n = parseCount(remTok.trim());
      if (n !== undefined) info.remaining = n;
    }
    const limTok = headerValue(headers, HEADER.limitTokens);
    if (limTok !== undefined) {
      const n = parseCount(limTok.trim());
      if (n !== undefined) info.limit = n;
    }
  }

  // Groq `-requests` reset duration → resetAt = now + duration. Otherwise `-tokens`.
  if (resetReq !== undefined) {
    const d = parseDurationMs(resetReq.trim());
    if (d !== undefined) info.resetAt = now + d;
  } else if (!hasRequests) {
    const resetTok = headerValue(headers, HEADER.resetTokens);
    if (resetTok !== undefined) {
      const d = parseDurationMs(resetTok.trim());
      if (d !== undefined) info.resetAt = now + d;
    }
  }

  // x-should-retry: false → noRetry.
  const shouldRetry = headerValue(headers, HEADER.shouldRetry);
  if (shouldRetry !== undefined && shouldRetry.trim().toLowerCase() === 'false') {
    info.noRetry = true;
  }

  return info;
}
