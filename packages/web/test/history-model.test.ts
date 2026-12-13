// R-H11: state history model. Gaps are unknown, never interpolated.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bandOf, stateSegments, type HistoryTransition } from '../src/history-model.ts';

const T0 = 1_000_000;
const tr = (id: number, taskId: string, from: string, to: string, at: number): HistoryTransition =>
  ({ id, taskId, from, to, at, attempt: null, reason: null });

test('bands map raw states to the guide bands', () => {
  assert.equal(bandOf('running'), 'running');
  assert.equal(bandOf('leased'), 'running');
  assert.equal(bandOf('awaiting-review'), 'review');
  for (const s of ['ready', 'draft', 'blocked', 'retryable', 'checkpointed']) assert.equal(bandOf(s), 'waiting');
  for (const s of ['reviewed', 'integrated', 'approved-merge', 'done']) assert.equal(bandOf(s), 'verified');
  assert.equal(bandOf('failed'), 'failed');
  assert.equal(bandOf('rejected'), 'failed');
  assert.equal(bandOf('weird'), 'unknown');
});

test('segments: gap before first transition is unknown, last segment is open to now', () => {
  const rows = stateSegments([tr(1, 'a', 'ready', 'running', T0 + 100), tr(2, 'a', 'running', 'awaiting-review', T0 + 300)], T0 + 500, T0);
  assert.equal(rows.length, 1);
  assert.deepEqual(rows[0]!.segments.map((s) => [s.state, s.start, s.end, s.open]), [
    ['unknown', T0, T0 + 100, false],
    ['running', T0 + 100, T0 + 300, false],
    ['awaiting-review', T0 + 300, T0 + 500, true],
  ]);
});

test('segments: a contradicting from marks the span unknown', () => {
  const rows = stateSegments([tr(1, 'a', 'ready', 'running', T0 + 100), tr(2, 'a', 'blocked', 'ready', T0 + 200)], T0 + 300, T0);
  assert.deepEqual(rows[0]!.segments.map((s) => s.state), ['unknown', 'ready']);
});

test('segments: multiple tasks, most recent activity first, max rows', () => {
  const rows = stateSegments([tr(1, 'a', 'ready', 'running', T0 + 10), tr(2, 'b', 'ready', 'running', T0 + 50)], T0 + 100, T0, 1);
  assert.deepEqual(rows.map((r) => r.taskId), ['b']);
  const all = stateSegments([tr(1, 'a', 'ready', 'running', T0 + 10), tr(2, 'b', 'ready', 'running', T0 + 50)], T0 + 100, T0);
  assert.deepEqual(all.map((r) => r.taskId), ['b', 'a']);
});

test('segments: transitions before the window start clip to it; none gives no rows', () => {
  const rows = stateSegments([tr(1, 'a', 'ready', 'running', T0 - 50)], T0 + 100, T0);
  assert.deepEqual(rows[0]!.segments.map((s) => [s.state, s.start, s.end]), [['running', T0, T0 + 100]]);
  assert.deepEqual(stateSegments([], T0 + 100, T0), []);
});
