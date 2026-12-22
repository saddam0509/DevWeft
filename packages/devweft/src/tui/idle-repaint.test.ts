// tui-idle-no-repaint: an idle TUI performs no repaint when nothing it
// displays has changed. The app re-renders only when its state object (or
// its clock frame) changes, so these tests drive the same model actions the
// 5 s task poll, the dashboard poll and the 2 s machine sampler call, and
// require the identical state object and frame back on every idle tick.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createTuiModel,
  frameLines,
  headerRow,
  lastUpdateLabel,
  rowText,
  setDashboard,
  setLastUpdate,
  setMachine,
  setTasks,
} from './model.ts';
import type { TuiMachineReading, TuiModelState, TuiTaskRow } from './model.ts';

const T0 = Date.parse('2026-12-22T21:00:00Z');
const tasks = (): TuiTaskRow[] => [{ id: 't1', status: 'running', projectId: 'p1', branch: 'task/t1', attempt: 1, title: 'One' }];
const dashboard = () => ({
  agents: [],
  providers: [{ id: 'omniroute', healthy: true, quotaUsedPct: null }],
  extra: { runs: { freeRuns: 3, paidRuns: 0, agentTimeMs: null, lastMs: null, avgMs: null }, architects: [{ projectId: 'p1', holder: 'claude', epoch: 2, live: true }], overview: null, taskCounts: null },
});
const machine = (jitter: number): TuiMachineReading => ({
  cpuPct: 12.2 + jitter, load1: 0.5, memUsedPct: 40.1 + jitter, memUsedMb: 12_000 + jitter * 10, memTotalMb: 30_000,
  swapPct: 0, diskUsedPct: 55.2, diskFreeMb: 100_000 + jitter * 10, diskTotalMb: 220_000,
});

/** One idle poll round: fresh-but-equal objects, as the HTTP seams return. */
function idleTick(s: TuiModelState, nowMs: number, jitter: number): TuiModelState {
  const d = dashboard();
  let next = setLastUpdate(setTasks(s, tasks()), nowMs);
  next = setDashboard(next, d.agents, d.providers, { ...d.extra, nowMs });
  return setMachine(next, machine(jitter));
}

test('idle polls with unchanged data keep the state object and frame (tui-idle-no-repaint)', () => {
  let s = idleTick(createTuiModel(), T0, 0);
  const painted = frameLines(s, 160, 44, T0).join('\n');
  let renders = 0;
  // 10 idle rounds, 2 s apart (the machine cadence), all within one minute.
  for (let i = 1; i <= 10; i += 1) {
    const nowMs = T0 + i * 2000;
    const next = idleTick(s, nowMs, (i % 3) * 0.01); // jitter below display precision
    if (next !== s) renders += 1;
    s = next;
    assert.equal(frameLines(s, 160, 44, nowMs).join('\n'), painted, `tick ${i}: frame unchanged`);
  }
  assert.equal(renders, 0, 'no state change ⇒ no React render over idle ticks');
});

test('real changes still update: new task data, visible gauge move, dashboard change', () => {
  const s = idleTick(createTuiModel(), T0, 0);
  assert.notEqual(setTasks(s, [...tasks(), { id: 't2', status: 'ready', projectId: 'p1', branch: 'task/t2', attempt: 0 }]), s);
  assert.notEqual(setMachine(s, machine(5)), s, 'a move the gauge prints repaints');
  const d = dashboard();
  assert.notEqual(setDashboard(s, d.agents, [{ id: 'omniroute', healthy: false, quotaUsedPct: null }], d.extra), s);
});

test('time text has minute resolution: clock and LAST UPDATE do not tick per second', () => {
  const s = setLastUpdate(createTuiModel(), T0);
  assert.equal(rowText(headerRow(s, 160, T0 + 1000)), rowText(headerRow(s, 160, T0 + 59_000)), 'header clock is HH:MM');
  assert.notEqual(rowText(headerRow(s, 160, T0)), rowText(headerRow(s, 160, T0 + 60_000)), 'minute rollover repaints');
  assert.equal(lastUpdateLabel(s, T0 + 3000), 'just now');
  assert.equal(lastUpdateLabel(s, T0 + 59_000), 'just now');
  assert.equal(lastUpdateLabel(s, T0 + 61_000), '1m ago', 'a stalled refresh still shows its age');
  assert.equal(setLastUpdate(s, T0 + 29_000), s, 'refresh inside the just-now window keeps the state');
  assert.notEqual(setLastUpdate(s, T0 + 30_000), s);
});

test('load-average jitter below one decimal does not repaint', () => {
  const s = setMachine(createTuiModel(), { ...machine(0), load1: 3.41 });
  assert.equal(setMachine(s, { ...machine(0), load1: 3.44 }), s, '3.41 → 3.44 prints "3.4" both times');
  assert.notEqual(setMachine(s, { ...machine(0), load1: 3.62 }), s, '3.4 → 3.6 is visible');
});
