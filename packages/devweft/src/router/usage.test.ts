// Usage counter tests: pure functions, no network. (task 3.4)

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  utcDay,
  addUsage,
  usageFor,
  withinLimits,
  headroomShare,
  type UsageCounts,
} from './usage.ts';
import type { SourceLimits } from './types.ts';

test('utcDay formats YYYY-MM-DD in UTC', () => {
  assert.equal(utcDay(Date.UTC(2026, 0, 1, 0, 0, 0, 0)), '2026-01-01');
  assert.equal(utcDay(Date.UTC(2026, 11, 31, 23, 59, 59, 999)), '2026-12-31');
  assert.equal(utcDay(Date.UTC(2026, 5, 9, 12, 30, 5, 7)), '2026-06-09');
});

test('utcDay rolls over at midnight UTC', () => {
  const before = utcDay(Date.UTC(2026, 0, 1, 23, 59, 59, 999));
  assert.equal(before, '2026-01-01');
  const after = utcDay(Date.UTC(2026, 0, 2, 0, 0, 0, 0));
  assert.equal(after, '2026-01-02');
  assert.notEqual(before, after);
});

test('addUsage increments requests and accumulates tokens keyed source|day', () => {
  const map = new Map<string, UsageCounts>();
  addUsage(map, 'kilo', '2026-01-01', 100);
  addUsage(map, 'kilo', '2026-01-01', 50);
  addUsage(map, 'kilo', '2026-01-02', 10);
  addUsage(map, 'other', '2026-01-01', 5);
  const today = usageFor(map, 'kilo', '2026-01-01');
  assert.equal(today.requests, 2);
  assert.equal(today.tokens, 150);
  const tomorrow = usageFor(map, 'kilo', '2026-01-02');
  assert.equal(tomorrow.requests, 1);
  assert.equal(tomorrow.tokens, 10);
  const missing = usageFor(map, 'kilo', '2026-01-03');
  assert.equal(missing.requests, 0);
  assert.equal(missing.tokens, 0);
  const other = usageFor(map, 'other', '2026-01-01');
  assert.equal(other.requests, 1);
  assert.equal(other.tokens, 5);
});

test('usageFor returns zero counts for unknown source/day', () => {
  const map = new Map<string, UsageCounts>();
  const c = usageFor(map, 's1', '2026-01-01');
  assert.equal(c.requests, 0);
  assert.equal(c.tokens, 0);
});

test('withinLimits: missing limit means unlimited', () => {
  const counts: UsageCounts = { requests: 1000, tokens: 100000 };
  assert.equal(withinLimits(counts, { note: 'x', verifiedOn: null }), true);
});

test('withinLimits: false exactly at the limit', () => {
  const rpd: SourceLimits = { rpd: 50, note: 'x', verifiedOn: null };
  assert.equal(withinLimits({ requests: 49, tokens: 0 }, rpd), true);
  assert.equal(withinLimits({ requests: 50, tokens: 0 }, rpd), false);
  const tpd: SourceLimits = { tpd: 1000, note: 'x', verifiedOn: null };
  assert.equal(withinLimits({ requests: 0, tokens: 999 }, tpd), true);
  assert.equal(withinLimits({ requests: 0, tokens: 1000 }, tpd), false);
});

test('withinLimits: both limits must be satisfied', () => {
  const limits: SourceLimits = { rpd: 10, tpd: 100, note: 'x', verifiedOn: null };
  assert.equal(withinLimits({ requests: 9, tokens: 99 }, limits), true);
  assert.equal(withinLimits({ requests: 10, tokens: 50 }, limits), false);
  assert.equal(withinLimits({ requests: 5, tokens: 100 }, limits), false);
});

test('headroomShare: null when neither limit exists', () => {
  assert.equal(headroomShare({ requests: 0, tokens: 0 }, { note: 'x', verifiedOn: null }), null);
});

test('headroomShare: 0.5 at half for rpd', () => {
  assert.equal(headroomShare({ requests: 25, tokens: 0 }, { rpd: 50, note: 'x', verifiedOn: null }), 0.5);
});

test('headroomShare: min over rpd and tpd', () => {
  const limits: SourceLimits = { rpd: 100, tpd: 200, note: 'x', verifiedOn: null };
  // rpd remaining 90/100 = 0.9; tpd remaining 150/200 = 0.75 → min 0.75
  assert.equal(headroomShare({ requests: 10, tokens: 50 }, limits), 0.75);
});

test('headroomShare: clamps to zero when over the limit', () => {
  assert.equal(headroomShare({ requests: 200, tokens: 0 }, { rpd: 100, note: 'x', verifiedOn: null }), 0);
});

test('headroomShare: tpd only', () => {
  assert.equal(headroomShare({ requests: 0, tokens: 75 }, { tpd: 100, note: 'x', verifiedOn: null }), 0.25);
});
