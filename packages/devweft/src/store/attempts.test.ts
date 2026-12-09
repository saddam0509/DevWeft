import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from './index.ts';

test('attempt increment persists across reopen (scenario: Attempt increment persists)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-store-attempt-'));
  try {
    const file = join(dir, 'devweft.db');
    const first = openStore(file);
    first.insertTask({ id: 't1', projectId: 'p1', status: 'draft' });
    assert.equal(first.getTask('t1')?.attempt, 0);
    assert.equal(first.incrementAttempt('t1'), 1);
    assert.equal(first.incrementAttempt('t1'), 2);
    first.close();
    const second = openStore(file);
    assert.equal(second.getTask('t1')?.attempt, 2);
    second.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('increment on a missing task is refused (scenario: Increment on a missing task is refused)', () => {
  const store = openStore(':memory:');
  assert.throws(() => store.incrementAttempt('nope'), /not found/);
  store.close();
});
