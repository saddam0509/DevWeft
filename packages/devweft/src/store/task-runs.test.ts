// task-acceptance-gate 2.3: task_runs store round-trip + cross-task isolation.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { openStore, LATEST_SCHEMA_VERSION } from './index.ts';

function tmpDir(): string {
  return mkdtempSync(join(tmpdir(), 'devweft-task-runs-'));
}

function cleanup(dir: string): void {
  rmSync(dir, { recursive: true, force: true });
}

test('task_runs migration 37 is present and schema advances (scenario: new schema version 37)', () => {
  assert.ok(LATEST_SCHEMA_VERSION >= 37);
  const dir = tmpDir();
  try {
    const file = join(dir, 'devweft.db');
    const store = openStore(file);
    assert.equal(store.schemaVersion(), LATEST_SCHEMA_VERSION);
    const raw = new DatabaseSync(file, { readOnly: true });
    try {
      const tables = raw
        .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='task_runs'")
        .all() as Array<{ name: string }>;
      assert.equal(tables.length, 1, 'task_runs table exists');
      const idx = raw
        .prepare("SELECT name FROM sqlite_master WHERE type='index' AND name='task_runs_task'")
        .all() as Array<{ name: string }>;
      assert.equal(idx.length, 1, 'task_runs_task index exists');
    } finally {
      raw.close();
    }
    store.close();
  } finally {
    cleanup(dir);
  }
});

test('insertTaskRun + listTaskRuns round-trip; oldest first (scenario: record and read runs)', () => {
  const dir = tmpDir();
  try {
    const store = openStore(join(dir, 'devweft.db'));
    store.insertTask({ id: 't1', projectId: 'p', status: 'running' });
    const now = 1_000_000;
    const id1 = store.insertTaskRun({
      taskId: 't1',
      projectId: 'p',
      passed: false,
      level: 'L0',
      failures: 1,
      results: [{ name: 'a', outcome: 'failed', exitCode: 1, ms: 10, tail: 'err1' }],
      now,
    });
    const id2 = store.insertTaskRun({
      taskId: 't1',
      projectId: 'p',
      passed: true,
      level: 'L0',
      failures: 0,
      results: [{ name: 'b', outcome: 'passed', exitCode: 0, ms: 20, tail: 'ok' }],
      now: now + 1,
    });
    const runs = store.listTaskRuns('t1');
    assert.deepEqual(runs.map((r) => [r.id, r.passed, r.failures, r.createdAt]), [
      [id1, false, 1, now],
      [id2, true, 0, now + 1],
    ]);
    assert.deepEqual(runs[0]!.results, [{ name: 'a', outcome: 'failed', exitCode: 1, ms: 10, tail: 'err1' }]);
    assert.deepEqual(runs[1]!.results, [{ name: 'b', outcome: 'passed', exitCode: 0, ms: 20, tail: 'ok' }]);
    store.close();
  } finally {
    cleanup(dir);
  }
});

test('cross-task isolation: listTaskRuns returns only that task\'s runs (scenario: task isolation)', () => {
  const dir = tmpDir();
  try {
    const store = openStore(join(dir, 'devweft.db'));
    store.insertTask({ id: 't1', projectId: 'p', status: 'running' });
    store.insertTask({ id: 't2', projectId: 'p', status: 'running' });
    store.insertTaskRun({ taskId: 't1', projectId: 'p', passed: false, level: 'L0', failures: 1, results: [], now: 1 });
    store.insertTaskRun({ taskId: 't2', projectId: 'p', passed: true, level: 'L0', failures: 0, results: [], now: 2 });
    assert.deepEqual(store.listTaskRuns('t1').length, 1);
    assert.deepEqual(store.listTaskRuns('t2').length, 1);
    assert.equal(store.listTaskRuns('t1')[0]!.taskId, 't1');
    assert.equal(store.listTaskRuns('t2')[0]!.taskId, 't2');
    assert.deepEqual(store.listTaskRuns('nonexistent'), []);
    store.close();
  } finally {
    cleanup(dir);
  }
});
