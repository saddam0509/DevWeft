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

test('modelReport: per model and role, first-try passes and average retries (task-acceptance-gate 3.2)', () => {
  const dir = tmpDir();
  try {
    const store = openStore(join(dir, 'devweft.db'));
    const run = (taskId: string, passed: boolean): number => store.insertTaskRun({ taskId, projectId: 'p', passed, level: 'L0', failures: passed ? 0 : 1, results: [], now: 1 });
    store.insertTask({ id: 'a', projectId: 'p', status: 'running', model: 'm1' });
    store.insertTask({ id: 'b', projectId: 'p', status: 'running', model: 'm1' });
    store.insertTask({ id: 'c', projectId: 'p', status: 'running' });
    store.insertTask({ id: 'd', projectId: 'p', status: 'running', model: 'm1' });
    run('a', true);
    run('b', false); run('b', false); run('b', true);
    run('c', false);
    assert.deepEqual(store.modelReport(), [
      { model: 'm1', role: 'worker', tasks: 2, firstTryPassed: 1, avgRetries: 1 },
      { model: 'unknown', role: 'worker', tasks: 1, firstTryPassed: 0, avgRetries: 0 },
    ]);
    store.close();
  } finally {
    cleanup(dir);
  }
});

test('runs keep agent and model; the report groups by the first run model (acceptance-gate-gaps)', () => {
  const dir = tmpDir();
  try {
    const store = openStore(join(dir, 'devweft.db'));
    const run = (taskId: string, passed: boolean, model?: string): number => store.insertTaskRun({
      taskId, projectId: 'p', passed, level: 'L0', failures: passed ? 0 : 1, results: [], now: 1,
      ...(model !== undefined ? { agent: 'opencode', model } : {}),
    });
    for (const id of ['a', 'b']) store.insertTask({ id, projectId: 'p', status: 'running' });
    run('a', false, 'free/one'); run('a', true, 'free/two');
    run('b', true);
    assert.deepEqual(store.listTaskRuns('a').map((r) => [r.agent, r.model]), [['opencode', 'free/one'], ['opencode', 'free/two']]);
    assert.deepEqual(store.listTaskRuns('b').map((r) => [r.agent, r.model]), [[null, null]]);
    assert.deepEqual(store.modelReport().map((r) => r.model), ['free/one', 'unknown']);
    store.close();
  } finally {
    cleanup(dir);
  }
});
