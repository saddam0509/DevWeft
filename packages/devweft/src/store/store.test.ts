import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, statSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { openStore } from './index.ts';

function tmpDir(): string {
  return mkdtempSync(join(tmpdir(), 'devweft-store-'));
}

function cleanup(dir: string): void {
  rmSync(dir, { recursive: true, force: true });
}

test('open creates a WAL database with mode 0600 and FULL synchronous (scenario: Open creates a WAL database with restricted permissions)', () => {
  const dir = tmpDir();
  try {
    const file = join(dir, 'devweft.db');
    const store = openStore(file);
    const raw = new DatabaseSync(file, { readOnly: true });
    try {
      assert.equal(raw.prepare('PRAGMA journal_mode').get()?.journal_mode, 'wal');
      assert.equal(raw.prepare('PRAGMA synchronous').get()?.synchronous, 2);
      assert.equal(raw.prepare('PRAGMA foreign_keys').get()?.foreign_keys, 1);
    } finally {
      raw.close();
    }
    store.close();
    if (process.platform !== 'win32') {
      assert.equal(statSync(file).mode & 0o777, 0o600);
    }
  } finally {
    cleanup(dir);
  }
});

test('reopening keeps committed rows (scenario: Reopening keeps committed rows)', () => {
  const dir = tmpDir();
  try {
    const file = join(dir, 'devweft.db');
    const first = openStore(file);
    first.insertTask({ id: 't1', projectId: 'p1', status: 'draft' });
    first.close();
    const second = openStore(file);
    assert.equal(second.getTask('t1')?.projectId, 'p1');
    assert.equal(second.getTask('t1')?.status, 'draft');
    second.close();
  } finally {
    cleanup(dir);
  }
});

test(':memory: store works without a file', () => {
  const store = openStore(':memory:');
  store.insertTask({ id: 't1', projectId: 'p1', status: 'ready' });
  assert.equal(store.listTasks('p1').length, 1);
  assert.equal(store.listTasks('p2').length, 0);
  store.close();
});

test('withTransaction commits on success and returns the value', () => {
  const store = openStore(':memory:');
  const value = store.withTransaction(() => {
    store.insertTask({ id: 't1', projectId: 'p1', status: 'draft' });
    return 42;
  });
  assert.equal(value, 42);
  assert.equal(store.getTask('t1')?.id, 't1');
  store.close();
});

test('withTransaction rolls back when the callback throws (scenario: Explicit transaction rollback discards writes)', () => {
  const store = openStore(':memory:');
  assert.throws(
    () =>
      store.withTransaction(() => {
        store.insertTask({ id: 't1', projectId: 'p1', status: 'draft' });
        throw new Error('boom');
      }),
    /boom/,
  );
  assert.equal(store.getTask('t1'), null);
  store.close();
});

test('nested withTransaction is refused (scenario: Nested transaction is refused)', () => {
  const store = openStore(':memory:');
  assert.throws(
    () =>
      store.withTransaction(() => {
        store.withTransaction(() => undefined);
      }),
    /already in a transaction/,
  );
  store.close();
});

test('task-scoped queries filter by project (scenario: Task-scoped queries filter by project)', () => {
  const store = openStore(':memory:');
  store.insertTask({ id: 't1', projectId: 'p1', status: 'ready' });
  store.insertTask({ id: 't2', projectId: 'p2', status: 'ready' });
  assert.deepEqual(store.listTasks('p1').map((t) => t.id), ['t1']);
  assert.deepEqual(store.listTasks('p2').map((t) => t.id), ['t2']);
  store.close();
});

test('closed store refuses further work', () => {
  const store = openStore(':memory:');
  store.close();
  assert.throws(() => store.getTask('t1'), /closed/);
});
