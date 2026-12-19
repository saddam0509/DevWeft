import { test } from 'node:test';
import assert from 'node:assert/strict';
import { comparePerf } from './perf-gate.ts';

const MEASURED = { storeOpenMs: 10, insertEventsMs: 200, checkStoreMs: 20, listSnapshotsMs: 1, storeBytes: 4096 };

test('comparePerf enforces no limit while the budget is empty', () => {
  const rows = comparePerf(MEASURED, {});
  assert.equal(rows.length, 4);
  assert.ok(rows.every((r) => r.budget === null && r.over === false));
});

test('comparePerf reports only the metrics over their recorded budget', () => {
  const rows = comparePerf(MEASURED, { checkStoreMs: 5, storeOpenMs: 50 });
  assert.deepEqual(rows.map((r) => [r.metric, r.over]), [
    ['storeOpenMs', false],
    ['insertEventsMs', false],
    ['checkStoreMs', true],
    ['listSnapshotsMs', false],
  ]);
});
