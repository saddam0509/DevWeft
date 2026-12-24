// HealthTracker tests: injected fake clock, no network. (task 3.3)

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHealthTracker } from './health.ts';
import type { Candidate, Outcome } from './types.ts';

function clockAt(ms: number): { now: () => number } {
  return { now: () => ms };
}

function c(source: string, model: string): Candidate {
  return { source, model };
}

const ok: Outcome = 'ok';
const rateLimited: Outcome = 'rate-limited';
const quotaExhausted: Outcome = 'quota-exhausted';
const server: Outcome = 'server';
const network: Outcome = 'network';
const auth: Outcome = 'auth';
const region: Outcome = 'region';
const badRequest: Outcome = 'bad-request';
const modelUnavailable: Outcome = 'model-unavailable';

test('starts neutral for an unseen candidate', () => {
  const h = createHealthTracker(clockAt(1000));
  const got = h.get(c('s1', 'm1'));
  assert.equal(got.successRate, 0.7);
  assert.equal(got.latencyMs, null);
  assert.equal(got.coolingUntil, null);
  assert.equal(got.locked, null);
  assert.equal(h.isAvailable(c('s1', 'm1')), true);
});

test('ok pushes success rate up and sets latency', () => {
  const h = createHealthTracker(clockAt(1000));
  h.record(c('s1', 'm1'), ok, 120);
  const got = h.get(c('s1', 'm1'));
  assert.equal(got.latencyMs, 120);
  // alpha = 2/21; 0.7 + a*(1-0.7)
  assert.equal(got.successRate, 0.7 + (2 / 21) * 0.3);
});

test('ok clears a cooldown backoff level', () => {
  const h = createHealthTracker(clockAt(1000));
  h.record(c('s1', 'm1'), rateLimited, null, { retryAfterMs: 5000 });
  assert.equal(h.get(c('s1', 'm1')).coolingUntil, 6000);
  h.record(c('s1', 'm1'), ok, 100);
  assert.equal(h.get(c('s1', 'm1')).coolingUntil, null);
});

test('bad-request leaves health unchanged', () => {
  const h = createHealthTracker(clockAt(1000));
  h.record(c('s1', 'm1'), ok, 100);
  const before = h.get(c('s1', 'm1'));
  h.record(c('s1', 'm1'), badRequest, null);
  const after = h.get(c('s1', 'm1'));
  assert.equal(after.successRate, before.successRate);
  assert.equal(after.latencyMs, before.latencyMs);
  assert.equal(after.coolingUntil, before.coolingUntil);
});

test('any failure except bad-request pushes success rate toward zero', () => {
  const h = createHealthTracker(clockAt(1000));
  h.record(c('s1', 'm1'), server, null);
  assert.ok(h.get(c('s1', 'm1')).successRate < 0.7);
});

test('EWMA after 10 failures out of 10 is below 0.26 (spec: alpha 2/21, start 0.7)', () => {
  const h = createHealthTracker(clockAt(1000));
  for (let i = 0; i < 10; i++) h.record(c('s1', 'm1'), server, null);
  const rate = h.get(c('s1', 'm1')).successRate;
  assert.ok(rate < 0.26, `expected below 0.26, got ${rate}`);
  assert.ok(rate > 0.25, `expected above 0.25, got ${rate}`);
});

test('EWMA reaches below 0.2 after 13 failures', () => {
  const h = createHealthTracker(clockAt(1000));
  for (let i = 0; i < 13; i++) h.record(c('s1', 'm1'), server, null);
  assert.ok(h.get(c('s1', 'm1')).successRate < 0.2);
});

test('rate-limited: retry-after wins over backoff', () => {
  const h = createHealthTracker(clockAt(1000));
  h.record(c('s1', 'm1'), rateLimited, null, { retryAfterMs: 30000 });
  assert.equal(h.get(c('s1', 'm1')).coolingUntil, 31000);
  assert.equal(h.get(c('s1', 'm1')).coolingUntil, 31000);
});

test('rate-limited: resetAt in the future wins when no retry-after', () => {
  const h = createHealthTracker(clockAt(1000));
  h.record(c('s1', 'm1'), rateLimited, null, { resetAt: 5000 });
  assert.equal(h.get(c('s1', 'm1')).coolingUntil, 5000);
});

test('rate-limited: resetAt in the past falls back to backoff ladder', () => {
  const h = createHealthTracker(clockAt(1000));
  h.record(c('s1', 'm1'), rateLimited, null, { resetAt: 500 }); // in the past
  // first backoff = 60_000
  assert.equal(h.get(c('s1', 'm1')).coolingUntil, 1000 + 60_000);
});

test('rate-limited: backoff doubles and caps at 15 min', () => {
  const h = createHealthTracker(clockAt(1000));
  h.record(c('s1', 'm1'), rateLimited, null);
  assert.equal(h.get(c('s1', 'm1')).coolingUntil, 1000 + 60_000); // 1st
  h.record(c('s1', 'm1'), rateLimited, null);
  assert.equal(h.get(c('s1', 'm1')).coolingUntil, 1000 + 120_000); // 2nd
  h.record(c('s1', 'm1'), rateLimited, null);
  assert.equal(h.get(c('s1', 'm1')).coolingUntil, 1000 + 240_000); // 3rd
  // climb to the cap
  for (let i = 0; i < 6; i++) h.record(c('s1', 'm1'), rateLimited, null);
  const capped = h.get(c('s1', 'm1')).coolingUntil;
  assert.equal(capped, 1000 + 900_000); // 15 min cap
});

test('rate-limited: noRetry with known resetAt cools until resetAt', () => {
  const h = createHealthTracker(clockAt(1000));
  h.record(c('s1', 'm1'), rateLimited, null, { noRetry: true, resetAt: 9000 });
  assert.equal(h.get(c('s1', 'm1')).coolingUntil, 9000);
});

test('quota-exhausted: resets in the future cools until resetAt', () => {
  const h = createHealthTracker(clockAt(1000));
  h.record(c('s1', 'm1'), quotaExhausted, null, { resetAt: 5000 });
  assert.equal(h.get(c('s1', 'm1')).coolingUntil, 5000);
});

test('quota-exhausted: reset in the past cools until next UTC midnight', () => {
  const h = createHealthTracker(clockAt(Date.UTC(2026, 0, 1, 23, 0, 0, 0)));
  h.record(c('s1', 'm1'), quotaExhausted, null, { resetAt: 100 }); // past
  assert.equal(h.get(c('s1', 'm1')).coolingUntil, Date.UTC(2026, 0, 2, 0, 0, 0, 0));
});

test('server and network share one doubling ladder per candidate', () => {
  const h = createHealthTracker(clockAt(1000));
  h.record(c('s1', 'm1'), server, null);
  assert.equal(h.get(c('s1', 'm1')).coolingUntil, 1000 + 60_000);
  h.record(c('s1', 'm1'), network, null);
  // shared ladder continues doubling
  assert.equal(h.get(c('s1', 'm1')).coolingUntil, 1000 + 120_000);
});

test('auth locks the whole source; every model of that source is unavailable', () => {
  const h = createHealthTracker(clockAt(1000));
  h.record(c('s1', 'm1'), auth, null);
  assert.equal(h.get(c('s1', 'm1')).locked, 'auth');
  assert.equal(h.get(c('s1', 'm2')).locked, 'auth');
  assert.equal(h.isAvailable(c('s1', 'm1')), false);
  assert.equal(h.isAvailable(c('s1', 'm2')), false);
  // a different source is unaffected
  assert.equal(h.isAvailable(c('s2', 'm1')), true);
});

test('region locks the whole source too', () => {
  const h = createHealthTracker(clockAt(1000));
  h.record(c('s1', 'm1'), region, null);
  assert.equal(h.get(c('s1', 'm1')).locked, 'region');
  assert.equal(h.isAvailable(c('s1', 'm1')), false);
});

test('unlock clears locks and cooldowns for every model of that source', () => {
  const h = createHealthTracker(clockAt(1000));
  h.record(c('s1', 'm1'), rateLimited, null, { retryAfterMs: 900000 });
  h.record(c('s1', 'm1'), auth, null);
  h.unlock('s1');
  assert.equal(h.get(c('s1', 'm1')).locked, null);
  assert.equal(h.get(c('s1', 'm1')).coolingUntil, null);
  assert.equal(h.get(c('s1', 'm2')).locked, null);
  assert.equal(h.get(c('s1', 'm2')).coolingUntil, null);
  assert.equal(h.isAvailable(c('s1', 'm1')), true);
});

test('isAvailable is false while cooling, true once cooling ends', () => {
  let t = 1000;
  const h = createHealthTracker({ now: () => t });
  h.record(c('s1', 'm1'), rateLimited, null, { retryAfterMs: 5000 });
  assert.equal(h.isAvailable(c('s1', 'm1')), false); // cooling until 6000, now 1000
  t = 5999;
  assert.equal(h.isAvailable(c('s1', 'm1')), false); // still cooling
  t = 6000;
  assert.equal(h.isAvailable(c('s1', 'm1')), true); // now() < coolingUntil is strict
});

test('model-unavailable drops the model', () => {
  const h = createHealthTracker(clockAt(1000));
  h.record(c('s1', 'm1'), modelUnavailable, null);
  assert.equal(h.isDropped(c('s1', 'm1')), true);
  assert.equal(h.isDropped(c('s1', 'm2')), false);
});

test('clearDropped clears drops for every model of a source', () => {
  const h = createHealthTracker(clockAt(1000));
  h.record(c('s1', 'm1'), modelUnavailable, null);
  h.record(c('s1', 'm2'), modelUnavailable, null);
  h.clearDropped('s1');
  assert.equal(h.isDropped(c('s1', 'm1')), false);
  assert.equal(h.isDropped(c('s1', 'm2')), false);
  // another source untouched
  h.record(c('s2', 'm1'), modelUnavailable, null);
  assert.equal(h.isDropped(c('s2', 'm1')), true);
});

test('dropModel and isDropped are independent of health cooldown', () => {
  const h = createHealthTracker(clockAt(1000));
  h.record(c('s1', 'm1'), modelUnavailable, null);
  h.record(c('s1', 'm1'), ok, 10);
  assert.equal(h.isDropped(c('s1', 'm1')), true);
  assert.equal(h.get(c('s1', 'm1')).latencyMs, 10);
});
