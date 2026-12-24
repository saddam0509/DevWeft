import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRateLimit } from './ratelimit.ts';

const now = 1_700_000_000_000; // fixed epoch ms

function headersOf(pairs: [string, string][]): Record<string, string> {
  return Object.fromEntries(pairs);
}

test('retry-after integer seconds → retryAfterMs', () => {
  const rl = parseRateLimit(headersOf([['retry-after', '30']]), now);
  assert.equal(rl.retryAfterMs, 30_000);
});

test('retry-after mixed case header name', () => {
  const rl = parseRateLimit(headersOf([['Retry-After', '60']]), now);
  assert.equal(rl.retryAfterMs, 60_000);
});

test('retry-after HTTP-date future → ms until date', () => {
  const future = new Date(now + 10_000).toUTCString();
  const rl = parseRateLimit(headersOf([['retry-after', future]]), now);
  assert.equal(rl.retryAfterMs, 10_000);
});

test('retry-after HTTP-date in the past → retryAfterMs 0', () => {
  const past = new Date(now - 50_000).toUTCString();
  const rl = parseRateLimit(headersOf([['retry-after', past]]), now);
  assert.equal(rl.retryAfterMs, 0);
});

test('retry-after garbage ignored', () => {
  const rl = parseRateLimit(headersOf([['retry-after', 'not-a-number']]), now);
  assert.equal(rl.retryAfterMs, undefined);
  assert.deepEqual(rl, {});
});

test('retry-after negative seconds ignored (garbage)', () => {
  const rl = parseRateLimit(headersOf([['retry-after', '-5']]), now);
  assert.equal(rl.retryAfterMs, undefined);
  assert.deepEqual(rl, {});
});

test('OpenRouter x-ratelimit remaining/limit/reset ms epoch (>1e12)', () => {
  const rl = parseRateLimit(
    headersOf([
      ['x-ratelimit-remaining', '7'],
      ['x-ratelimit-limit', '20'],
      ['x-ratelimit-reset', '1700000500000'],
    ]),
    now,
  );
  assert.equal(rl.remaining, 7);
  assert.equal(rl.limit, 20);
  assert.equal(rl.resetAt, 1_700_000_500_000);
});

test('OpenRouter reset epoch seconds (>1e9) converted to ms', () => {
  const rl = parseRateLimit(headersOf([['x-ratelimit-reset', '1700000500']]), now);
  assert.equal(rl.resetAt, 1_700_000_500_000);
});

test('OpenRouter reset seconds from now (<=1e9)', () => {
  const rl = parseRateLimit(headersOf([['x-ratelimit-reset', '120']]), now);
  assert.equal(rl.resetAt, now + 120_000);
});

test('Groq reset-requests duration → resetAt = now + duration', () => {
  const rl = parseRateLimit(headersOf([['x-ratelimit-reset-requests', '2m59.56s']]), now);
  assert.equal(rl.resetAt, now + 2 * 60_000 + 59_560);
});

test('Groq short durations (7.66s, 1h2m, 250ms)', () => {
  assert.equal(
    parseRateLimit(headersOf([['x-ratelimit-reset-requests', '7.66s']]), now).resetAt,
    now + 7_660,
  );
  assert.equal(
    parseRateLimit(headersOf([['x-ratelimit-reset-requests', '1h2m']]), now).resetAt,
    now + 3_600_000 + 120_000,
  );
  assert.equal(
    parseRateLimit(headersOf([['x-ratelimit-reset-requests', '250ms']]), now).resetAt,
    now + 250,
  );
});

test('Groq prefers -requests remaining/limit over plain', () => {
  const rl = parseRateLimit(
    headersOf([
      ['x-ratelimit-remaining', '3'],
      ['x-ratelimit-limit', '100'],
      ['x-ratelimit-remaining-requests', '7'],
      ['x-ratelimit-limit-requests', '50'],
    ]),
    now,
  );
  assert.equal(rl.remaining, 7);
  assert.equal(rl.limit, 50);
});

test('Groq falls back to -tokens when no -requests', () => {
  const rl = parseRateLimit(
    headersOf([
      ['x-ratelimit-remaining-tokens', '123'],
      ['x-ratelimit-limit-tokens', '1000'],
    ]),
    now,
  );
  assert.equal(rl.remaining, 123);
  assert.equal(rl.limit, 1000);
});

test('x-should-retry false → noRetry', () => {
  const rl = parseRateLimit(headersOf([['x-should-retry', 'false']]), now);
  assert.equal(rl.noRetry, true);
});

test('x-should-retry true → noRetry not set', () => {
  const rl = parseRateLimit(headersOf([['x-should-retry', 'true']]), now);
  assert.equal(rl.noRetry, undefined);
});

test('nothing parsed returns empty object', () => {
  const rl = parseRateLimit(headersOf([['content-type', 'application/json']]), now);
  assert.deepEqual(rl, {});
});

test('works with Headers object input', () => {
  const h = new Headers({ 'retry-after': '12', 'x-ratelimit-remaining': '4' });
  const rl = parseRateLimit(h, now);
  assert.equal(rl.retryAfterMs, 12_000);
  assert.equal(rl.remaining, 4);
});

test('architect review: negative counts and resets are ignored', () => {
  assert.deepEqual(
    parseRateLimit({ 'x-ratelimit-remaining': '-1', 'x-ratelimit-limit': '-5', 'x-ratelimit-reset': '-30' }, 1000),
    {},
  );
});
