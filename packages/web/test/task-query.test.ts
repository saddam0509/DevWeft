// Task list query builder tests (web-premium-shell): asserts task list
// query/URL building extracted from main.tsx into task-query.ts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTaskQuery } from '../src/task-query.ts';

test('task query: page 0, size 25, all filter, no query -> limit/offset only', () => {
  assert.deepEqual(buildTaskQuery(0, 25, 'all', ''), { limit: 25, offset: 0 });
});

test('task query: page 2, size 10 -> offset 20', () => {
  assert.deepEqual(buildTaskQuery(2, 10, 'all', ''), { limit: 10, offset: 20 });
});

test('task query: status filter adds status', () => {
  assert.deepEqual(buildTaskQuery(0, 25, 'running', ''), { limit: 25, offset: 0, status: 'running' });
});

test('task query: search adds q', () => {
  assert.deepEqual(buildTaskQuery(0, 25, 'all', 'fix bug'), { limit: 25, offset: 0, q: 'fix bug' });
});

test('task query: trimmed search collapses surrounding whitespace', () => {
  assert.deepEqual(buildTaskQuery(0, 25, 'all', '  fix bug  '), { limit: 25, offset: 0, q: 'fix bug' });
});

test('task query: blank-only query does not add q', () => {
  assert.deepEqual(buildTaskQuery(0, 25, 'all', '   '), { limit: 25, offset: 0 });
});

test('task query: filter and query together', () => {
  assert.deepEqual(buildTaskQuery(1, 50, 'awaiting-review', 'review'), {
    limit: 50,
    offset: 50,
    status: 'awaiting-review',
    q: 'review',
  });
});
