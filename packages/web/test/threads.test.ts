// Thread connector geometry (M9-01 correction 1 + 2): the SVG
// overlay joins each live agent card to its own board card in the
// Running / Review column — but only for the hovered/focused pair.
// At rest NO line is drawn (pair dots carry the linkage instead).
// Only pairs with BOTH ends measured and visible draw a path — an
// unconnected line is a bug, pinned here. The curve routes through
// the lane between the panels, never diagonally through card text.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildThreadPaths,
  bottomCentre,
  PAIR_DOT_COUNT,
  pairDotIndex,
  rectInViewport,
  threadPathD,
  topCentre,
  type ThreadEnd,
} from '../src/threads.ts';

const agent = (taskId: string, rect = { left: 100, top: 40, width: 200, height: 120 }): ThreadEnd => ({
  taskId,
  rect,
  visible: true,
});

const board = (taskId: string, rect = { left: 300, top: 400, width: 220, height: 80 }): ThreadEnd => ({
  taskId,
  rect,
  visible: true,
});

test('anchors: agent exits bottom-centre, board enters top-centre', () => {
  const rect = { left: 100, top: 40, width: 200, height: 120 };
  assert.deepEqual(bottomCentre(rect), { x: 200, y: 160 });
  assert.deepEqual(topCentre(rect), { x: 200, y: 40 });
});

test('path drops vertically, runs along the lane, descends vertically (rounded corners)', () => {
  // No lane given → midpoint 280. r = min(14, 120/2) = 14 at both corners.
  const d = threadPathD({ x: 200, y: 160 }, { x: 410, y: 400 });
  assert.equal(d, 'M 200 160 L 200 266 Q 200 280, 214 280 L 396 280 Q 410 280, 410 294 L 410 400');
});

test('lane routing: the horizontal run sits ON laneY between the panels', () => {
  const d = threadPathD({ x: 200, y: 160 }, { x: 410, y: 400 }, 280);
  assert.equal(d, 'M 200 160 L 200 266 Q 200 280, 214 280 L 396 280 Q 410 280, 410 294 L 410 400');
  // A lane outside the anchor span clamps to the nearer anchor (to.y):
  // drop at from.x, then horizontal at the target height.
  const clamped = threadPathD({ x: 200, y: 160 }, { x: 410, y: 400 }, 9999);
  assert.equal(clamped, 'M 200 160 L 200 400 L 410 400');
  // Same x (agent directly above its board card): plain vertical.
  assert.equal(threadPathD({ x: 200, y: 160 }, { x: 200, y: 400 }, 280), 'M 200 160 L 200 400');
});

test('at rest (no focus) nothing draws — the pair dots carry the linkage', () => {
  assert.deepEqual(buildThreadPaths({ agents: [agent('t-1')], board: [board('t-1')] }), []);
  assert.deepEqual(buildThreadPaths({ agents: [agent('t-1')], board: [board('t-1')], focusTaskId: null }), []);
});

test('the focused pair draws exactly one path for that task', () => {
  const paths = buildThreadPaths({ agents: [agent('t-1')], board: [board('t-1')], focusTaskId: 't-1' });
  assert.equal(paths.length, 1);
  assert.equal(paths[0]?.taskId, 't-1');
  assert.match(paths[0]?.d ?? '', /^M /);
  assert.deepEqual(paths[0]?.from, { x: 200, y: 160 });
  assert.deepEqual(paths[0]?.to, { x: 410, y: 400 });
});

test('only the focused pair draws, even when others are connected', () => {
  const paths = buildThreadPaths({
    agents: [agent('t-1'), agent('t-2'), agent('t-3')],
    board: [board('t-1'), board('t-2'), board('t-3')],
    focusTaskId: 't-2',
  });
  assert.deepEqual(paths.map((p) => p.taskId), ['t-2']);
});

test('laneY flows into the focused path', () => {
  const paths = buildThreadPaths({
    agents: [agent('t-1')],
    board: [board('t-1')],
    focusTaskId: 't-1',
    laneY: 280,
  });
  assert.equal(paths[0]?.d, 'M 200 160 L 200 266 Q 200 280, 214 280 L 396 280 Q 410 280, 410 294 L 410 400');
});

test('a focused agent with no board card draws nothing (never an unconnected line)', () => {
  const paths = buildThreadPaths({ agents: [agent('t-orphan')], board: [board('t-other')], focusTaskId: 't-orphan' });
  assert.deepEqual(paths, []);
});

test('a hidden agent end draws nothing, even focused', () => {
  const paths = buildThreadPaths({
    agents: [{ ...agent('t-1'), visible: false }],
    board: [board('t-1')],
    focusTaskId: 't-1',
  });
  assert.deepEqual(paths, []);
});

test('a hidden board end draws nothing (e.g. the column is off-screen on a phone)', () => {
  const paths = buildThreadPaths({
    agents: [agent('t-1')],
    board: [{ ...board('t-1'), visible: false }],
    focusTaskId: 't-1',
  });
  assert.deepEqual(paths, []);
});

test('a zero-size rect (display:none measure) draws nothing', () => {
  const paths = buildThreadPaths({
    agents: [agent('t-1', { left: 0, top: 0, width: 0, height: 0 })],
    board: [board('t-1')],
    focusTaskId: 't-1',
  });
  assert.deepEqual(paths, []);
});

test('pairDotIndex is deterministic, in range, and icon-free for the empty id', () => {
  for (const id of ['t-1', 't-2', 't-314', 'alpha', '']) {
    const idx = pairDotIndex(id);
    assert.equal(pairDotIndex(id), idx);
    assert.ok(idx >= 0 && idx < PAIR_DOT_COUNT, `${id} -> ${idx}`);
  }
  // Distinct ids spread over the palette (not one colour for all).
  const seen = new Set(['t-1', 't-2', 't-3', 't-4', 't-5', 't-6', 't-7', 't-8'].map(pairDotIndex));
  assert.ok(seen.size >= 3, `expected spread, got ${seen.size}`);
});

test('rectInViewport rejects offscreen and zero-size rects', () => {
  assert.equal(rectInViewport({ left: 10, top: 10, width: 100, height: 50 }, 390, 844), true);
  assert.equal(rectInViewport({ left: -500, top: 10, width: 100, height: 50 }, 390, 844), false);
  assert.equal(rectInViewport({ left: 0, top: 0, width: 0, height: 0 }, 390, 844), false);
  assert.equal(rectInViewport({ left: 350, top: 10, width: 100, height: 50 }, 390, 844), false);
});
