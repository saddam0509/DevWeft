// Relative time formatting (M9-01 correction 1): visible relative
// text ("12 min ago") with the absolute stamp in a tooltip — never a
// raw ISO string. Fixed `now` keeps the buckets deterministic.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { absoluteTime, elapsedLabel, relativeTime, timeStamp } from '../src/time.ts';

const NOW = Date.parse('2026-12-11T12:00:00Z');
const ago = (ms: number): string => new Date(NOW - ms).toISOString();

test('recent stamps read "just now"', () => {
  assert.equal(relativeTime(ago(1000), NOW), 'just now');
  assert.equal(relativeTime(ago(4999), NOW), 'just now');
});

test('seconds, minutes, hours and days bucket with plurals', () => {
  assert.equal(relativeTime(ago(30_000), NOW), '30 seconds ago');
  assert.equal(relativeTime(ago(60_000), NOW), '1 min ago');
  assert.equal(relativeTime(ago(12 * 60_000), NOW), '12 mins ago');
  assert.equal(relativeTime(ago(3_600_000), NOW), '1 hour ago');
  assert.equal(relativeTime(ago(5 * 3_600_000), NOW), '5 hours ago');
  assert.equal(relativeTime(ago(86_400_000), NOW), '1 day ago');
  assert.equal(relativeTime(ago(4 * 86_400_000), NOW), '4 days ago');
});

test('epoch-ms inputs (store timestamps) format the same way', () => {
  assert.equal(relativeTime(NOW - 12 * 60_000, NOW), '12 mins ago');
});

test('unparseable and missing values are honest, never guessed', () => {
  assert.equal(relativeTime('not-a-date', NOW), 'unknown');
  assert.equal(relativeTime(null, NOW), 'unknown');
  assert.equal(relativeTime(undefined, NOW), 'unknown');
  assert.equal(absoluteTime('not-a-date'), '');
});

test('absolute tooltip is a full UTC stamp, not the raw ISO string', () => {
  assert.equal(absoluteTime('2026-12-11T09:12:00Z'), '11 Dec 2026, 09:12 UTC');
  assert.match(absoluteTime(ago(60_000)), /^\d{1,2} [A-Z][a-z]{2} \d{4}, \d{2}:\d{2} UTC$/);
});

test('timeStamp bundles relative text, tooltip and machine value', () => {
  const stamp = timeStamp('2026-12-11T11:48:00Z', NOW);
  assert.equal(stamp.relative, '12 mins ago');
  assert.equal(stamp.absolute, '11 Dec 2026, 11:48 UTC');
  assert.equal(stamp.iso, '2026-12-11T11:48:00.000Z');
});

test('elapsedLabel ticks mm:ss and rolls to h:mm:ss', () => {
  assert.equal(elapsedLabel('2026-12-11T11:47:26Z', NOW), '12:34');
  assert.equal(elapsedLabel(new Date(NOW - 3_723_000).toISOString(), NOW), '1:02:03');
  assert.equal(elapsedLabel(null, NOW), '—');
});
