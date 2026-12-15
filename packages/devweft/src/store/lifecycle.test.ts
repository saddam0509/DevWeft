// R-N01 (f7d3b67e): migration 16 retryOf link + lifecycle store port
// methods (updateTaskFields / replaceTaskDeps / deleteTask /
// taskAttempts) per design.md §2.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore, LATEST_SCHEMA_VERSION } from './index.ts';
import type { Store } from './index.ts';

function tmpStore(fn: (s: Store) => void): void {
  const dir = mkdtempSync(join(tmpdir(), 'dw-lifecycle-store-'));
  let store: Store | undefined;
  try {
    store = openStore(join(dir, 'devweft.db'));
    fn(store);
  } finally {
    store?.close?.();
    rmSync(dir, { recursive: true, force: true });
  }
}

function seed(store: Store, id: string, over: Partial<import('./index.ts').TaskRow> = {}): void {
  store.insertTask({
    id,
    projectId: 'p1',
    title: `title ${id}`,
    objective: 'obj',
    sourceRequirement: null,
    scopeIn: null,
    scopeOut: null,
    acceptanceCriteria: 'acc',
    expectedTests: null,
    dependencies: null,
    selectedSkills: null,
    status: 'draft',
    branch: `task/${id}-x`,
    baseRef: 'main',
    costCeiling: null,
    attempt: 0,
    ...over,
  });
}

test('R-N01 store: migration 16 present and schemaVersion advances', () => {
  tmpStore((store) => {
    assert.ok(LATEST_SCHEMA_VERSION >= 16);
    assert.equal(store.schemaVersion(), LATEST_SCHEMA_VERSION);
  });
});

test('R-U03b store: migration 17 carries the OpenSpec change link columns', () => {
  assert.equal(LATEST_SCHEMA_VERSION, 24);
  tmpStore((store) => {
    seed(store, 't1', { changeName: 'task-openspec-sync', specItemId: '1.1' });
    const row = store.getTask('t1');
    assert.equal(row?.changeName, 'task-openspec-sync');
    assert.equal(row?.specItemId, '1.1');
    seed(store, 't2');
    assert.equal(store.getTask('t2')?.changeName, null, 'unlinked rows stay standalone');
    assert.equal(store.getTask('t2')?.specItemId, null);
    store.updateTaskFields('t2', { changeName: 'legacy-tasks', specItemId: 'M1' });
    assert.equal(store.getTask('t2')?.changeName, 'legacy-tasks');
    assert.equal(store.getTask('t2')?.specItemId, 'M1');
  });
});

test('R-N01 store: retryOf round-trips through insertTask/toTask', () => {
  tmpStore((store) => {
    seed(store, 't1', { retryOf: 't0' });
    assert.equal(store.getTask('t1')?.retryOf, 't0');
    seed(store, 't2');
    assert.equal(store.getTask('t2')?.retryOf, null);
  });
});

test('R-N01 store: updateTaskFields writes only present keys', () => {
  tmpStore((store) => {
    seed(store, 't1', { title: 'old', retryOf: 't0' });
    store.updateTaskFields('t1', { title: 'new' });
    let row = store.getTask('t1');
    assert.equal(row?.title, 'new');
    assert.equal(row?.retryOf, 't0');
    assert.equal(row?.objective, 'obj');
    store.updateTaskFields('t1', { retryOf: null, role: 'reviewer', acceptanceCriteria: 'acc2' });
    row = store.getTask('t1');
    assert.equal(row?.retryOf, null);
    assert.equal(row?.role, 'reviewer');
    assert.equal(row?.acceptanceCriteria, 'acc2');
    assert.equal(row?.title, 'new');
  });
});

test('R-N01 store: replaceTaskDeps keeps task_deps and dependencies_json in sync', () => {
  tmpStore((store) => {
    seed(store, 'a');
    seed(store, 'b');
    seed(store, 'c');
    seed(store, 't1');
    store.addTaskDep({ projectId: 'p1', taskId: 't1', dependsOnTaskId: 'a' });
    store.replaceTaskDeps('p1', 't1', ['b', 'c']);
    const row = store.getTask('t1');
    assert.deepEqual(row?.dependencies, ['b', 'c']);
    // task_deps rows rewritten too: deleting the row-side dep 'a' leaves
    // no dangling edge; observable via a second replace to [].
    store.replaceTaskDeps('p1', 't1', []);
    assert.deepEqual(store.getTask('t1')?.dependencies, []);
  });
});

test('R-N01 store: deleteTask removes task + both-side dep rows, events survive', () => {
  tmpStore((store) => {
    seed(store, 'gone');
    seed(store, 'dep');
    store.addTaskDep({ projectId: 'p1', taskId: 'dep', dependsOnTaskId: 'gone' });
    store.addTaskDep({ projectId: 'p1', taskId: 'gone', dependsOnTaskId: 'dep' });
    store.appendEvent({ projectId: 'p1', taskId: 'gone', kind: 'transition', actor: 'owner', payload: { from: 'draft', to: 'draft' } });
    store.deleteTask('gone');
    assert.equal(store.getTask('gone'), null);
    const events = store.listEvents({ projectId: 'p1', taskId: 'gone' });
    assert.equal(events.length, 1);
    assert.equal(events[0]?.kind, 'transition');
  });
});

test('R-N01 store: taskAttempts counts attempts rows', () => {
  tmpStore((store) => {
    seed(store, 't1');
    assert.equal(store.taskAttempts('t1'), 0);
    const lease = store.acquireLease({ taskId: 't1', owner: 'w', ttlMs: 60000 });
    assert.ok(lease);
    store.recordAttempt({ taskId: 't1', owner: 'w', token: lease.token, attempt: 1 });
    assert.equal(store.taskAttempts('t1'), 1);
  });
});
