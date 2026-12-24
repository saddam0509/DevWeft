import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyUpstream } from './classify.ts';
import type { Outcome } from './types.ts';

function expectOutcome(
  status: number,
  body: string,
  expected: Outcome,
  rl?: Parameters<typeof classifyUpstream>[2],
) {
  test(`status=${status} body=${JSON.stringify(body)} → ${expected}`, () => {
    assert.equal(classifyUpstream(status, body, rl), expected);
  });
}

// 2xx → ok.
expectOutcome(200, '{"ok": true}', 'ok');
expectOutcome(299, 'streaming partial', 'ok');

// 429 → quota-exhausted vs rate-limited.
expectOutcome(429, '{"error": "insufficient_quota"}', 'quota-exhausted');
expectOutcome(429, 'quota exceeded for this month', 'quota-exhausted');
expectOutcome(429, 'out of credits', 'quota-exhausted');
expectOutcome(429, 'credit balance is too low', 'quota-exhausted');
expectOutcome(429, 'credits too low', 'quota-exhausted');
expectOutcome(429, 'daily limit reached', 'quota-exhausted');
expectOutcome(429, 'FreeUsageLimit exceeded', 'quota-exhausted');
expectOutcome(429, 'rate limit hit, retry later', 'rate-limited');
expectOutcome(429, 'too many requests', 'rate-limited');

// 402 → quota-exhausted.
expectOutcome(402, 'payment required', 'quota-exhausted');

// 401 → auth.
expectOutcome(401, 'invalid api key', 'auth');
expectOutcome(401, '', 'auth');

// 403 → auth vs region.
expectOutcome(403, 'forbidden', 'auth');
expectOutcome(403, 'this model is not available in your region', 'region');
expectOutcome(403, 'country not supported', 'region');
expectOutcome(403, 'location blocked', 'region');

// Any status region signal (`.` in the spec regex matches the separator).
expectOutcome(400, 'unsupported country', 'region');
expectOutcome(422, 'region blocked', 'region');
expectOutcome(500, 'region restricted', 'region');

// 404 → model-unavailable.
expectOutcome(404, 'not found', 'model-unavailable');
expectOutcome(404, '', 'model-unavailable');

// model-unavailable body on 400/422 → model-unavailable.
expectOutcome(400, 'model is unavailable', 'model-unavailable');
expectOutcome(400, 'model not found', 'model-unavailable');
expectOutcome(400, 'model does not exist', 'model-unavailable');
expectOutcome(400, 'model unsupported', 'model-unavailable');
expectOutcome(400, 'no endpoints found', 'model-unavailable');
expectOutcome(422, 'model is unavailable', 'model-unavailable');

// model-unavailable body on 429 does NOT override quota/rate decision.
expectOutcome(429, 'model is unavailable', 'rate-limited');

// 400, 413, 422 otherwise → bad-request.
expectOutcome(400, 'invalid message shape', 'bad-request');
expectOutcome(413, 'request body too large', 'bad-request');
expectOutcome(422, 'unprocessable entity', 'bad-request');

// 5xx → server.
expectOutcome(500, 'internal error', 'server');
expectOutcome(503, 'overloaded', 'server');
expectOutcome(503, 'at capacity', 'server');
expectOutcome(502, 'bad gateway', 'server');
expectOutcome(599, 'connect timeout', 'server');

// status 0 → network.
expectOutcome(0, 'failed to fetch', 'network');
expectOutcome(0, '', 'network');

// anything else → server.
expectOutcome(301, 'moved', 'server');
expectOutcome(304, '', 'server');
expectOutcome(999, 'weird', 'server');

// rl argument is accepted but does not change the classification.
expectOutcome(
  429,
  'rate limited',
  'rate-limited',
  { remaining: 0, resetAt: Date.now() + 60_000, retryAfterMs: 30_000 },
);

test('architect review: Groq 413 over the tokens-per-minute limit fails over; other 413 stays bad-request', () => {
  assert.equal(classifyUpstream(413, '{"error":{"message":"Request too large: tokens per minute (TPM) limit","code":"rate_limit_exceeded"}}'), 'rate-limited');
  assert.equal(classifyUpstream(413, 'payload too large'), 'bad-request');
});

test('a gateway upstream key limit on 403 is quota, not auth (9.3 live finding)', () => {
  assert.equal(classifyUpstream(403, '{"error":{"message":"Provider message: Key limit exceeded (daily limit)."}}'), 'quota-exhausted');
  assert.equal(classifyUpstream(403, '{"error":"forbidden"}'), 'auth');
});

test('a model that cannot serve a plain chat is model-unavailable, so the router tries another (9.3 live finding)', () => {
  assert.equal(classifyUpstream(400, `{"error":{"message":"The toolcall model requires a non-empty 'tools' array; it can only respond with a tool choice"}}`), 'model-unavailable');
  assert.equal(classifyUpstream(400, '{"error":{"message":"google/lyria-3-clip-preview requires \\"modalities\\" to include \\"audio\\"."}}'), 'model-unavailable');
  assert.equal(classifyUpstream(400, '{"error":{"message":"messages: field required"}}'), 'bad-request');
});
