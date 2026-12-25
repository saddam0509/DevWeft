// memory-pressure-gate 3.2: the RESOURCES swap row.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { machineRows, type TuiModelState } from './model.ts';

const base = { cpuPct: 10, load1: 1, memUsedPct: 50, memUsedMb: 8000, memTotalMb: 16000, diskUsedPct: 30, diskFreeMb: 1000, diskTotalMb: 2000 };
const text = (machine: unknown): string[] =>
  machineRows({ machine, systemCapacity: null, systemNote: null, systemChanges: 0, eventTimes: [] } as unknown as TuiModelState, 0, 20, 80)
    .map((r) => r.segs.map((s) => s.text).join(''));

test('swap row: shown with sizes, says workers wait under high pressure', () => {
  const rows = text({ ...base, swapPct: 78, swapUsedMb: 6353, swapTotalMb: 8191, pressure: 'high' });
  const swap = rows.find((r) => r.startsWith('swap'));
  assert.ok(swap);
  assert.match(swap, /78% · 6\.2G \/ 8\.0G · pressure high, workers wait/);
});

test('swap row: hidden when unknown or when the machine has no swap', () => {
  assert.equal(text({ ...base, swapPct: null }).some((r) => r.startsWith('swap')), false);
  assert.equal(text({ ...base, swapPct: 0, swapUsedMb: 0, swapTotalMb: 0, pressure: 'normal' }).some((r) => r.startsWith('swap')), false);
});
