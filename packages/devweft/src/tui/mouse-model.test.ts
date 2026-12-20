import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  closeDeepestOverlay,
  createTuiModel,
  frameRows,
  mouseActionForEvent,
  setOpenProjectOpen,
} from './model.ts';
import type { TuiMouseEvent } from './mouse.ts';

function ev(partial: Partial<TuiMouseEvent>): TuiMouseEvent {
  return { kind: 'press', button: 'left', col: 1, row: 1, shift: false, alt: false, ctrl: false, raw: '', ...partial };
}

test('clicking the Tasks view tab switches views like the number key', () => {
  const state = createTuiModel();
  const cols = 120;
  const rows = 40;
  const frame = frameRows(state, cols, rows, 0);
  const tabLine = frame[1]!.segs.map((s) => s.text).join('');
  const at = tabLine.indexOf('2 Tasks');
  assert.ok(at >= 0, 'tab label must be rendered on row 2');
  const action = mouseActionForEvent(state, ev({ col: at + 2, row: 2 }), { cols, rows, nowMs: 0 });
  assert.deepEqual(action, { type: 'switch-view', view: 'tasks' });
});

test('wheel events scroll and clicking an overlay Esc hint closes the deepest overlay', () => {
  const cols = 120;
  const rows = 40;
  const state = createTuiModel();
  assert.deepEqual(mouseActionForEvent(state, ev({ kind: 'wheel-up', button: 'wheel', row: 10, col: 10 }), { cols, rows, nowMs: 0 }), { type: 'scroll', delta: -3 });
  assert.deepEqual(mouseActionForEvent(state, ev({ kind: 'wheel-down', button: 'wheel', row: 10, col: 10 }), { cols, rows, nowMs: 0 }), { type: 'scroll', delta: 3 });

  const opened = setOpenProjectOpen(createTuiModel(), true);
  const frame = frameRows(opened, cols, rows, 0);
  const escRow = frame.findIndex((r) => r.segs.map((s) => s.text).join('').includes('Esc back'));
  assert.ok(escRow >= 0, 'overlay must render an Esc hint');
  const action = mouseActionForEvent(opened, ev({ row: escRow + 1, col: 5 }), { cols, rows, nowMs: 0 });
  assert.deepEqual(action, { type: 'overlay-close' });
  assert.equal(closeDeepestOverlay(opened).openProjectOpen, false);
});

test('clicking a rendered task row selects that task', () => {
  const state = {
    ...createTuiModel(),
    tasks: [{ id: 'task-abc', status: 'running', projectId: 'p1', title: 'Example' }] as never,
  };
  const cols = 120;
  const rows = 40;
  const frame = frameRows(state, cols, rows, 0);
  const taskRow = frame.findIndex((r) => r.segs.map((s) => s.text).join('').includes('task-abc'));
  assert.ok(taskRow >= 0, 'task id must be rendered somewhere in the frame');
  const text = frame[taskRow]!.segs.map((s) => s.text).join('');
  const col = text.indexOf('task-abc') + 2;
  const action = mouseActionForEvent(state, ev({ row: taskRow + 1, col }), { cols, rows, nowMs: 0 });
  assert.deepEqual(action, { type: 'select-task', taskId: 'task-abc' });
});
