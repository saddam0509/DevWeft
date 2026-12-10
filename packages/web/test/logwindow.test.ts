// Virtualised log windowing (M5-01): bounded rendered range for a
// 100k-line history; live-tail scroll anchoring. Pure math, no DOM.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { visibleRange, nextScrollTopAfterAppend } from '../src/logwindow.ts';

test('100k-line history renders a bounded window (scenario: Large history renders a bounded window)', () => {
  const range = visibleRange({ total: 100_000, scrollTop: 500_000, viewportHeight: 400, rowHeight: 20, overscan: 5 });
  const rendered = range.end - range.start;
  assert.ok(rendered <= 400 / 20 + 2 * 5, `rendered=${rendered}`);
  assert.ok(range.start >= 0 && range.end <= 100_000);
});

test('window at top starts at zero with top spacer zero (scenario: Large history renders a bounded window)', () => {
  const range = visibleRange({ total: 1000, scrollTop: 0, viewportHeight: 200, rowHeight: 20, overscan: 3 });
  assert.equal(range.start, 0);
  assert.equal(range.topSpacer, 0);
  assert.equal(range.bottomSpacer, (1000 - range.end) * 20);
});

test('window clamps at the end of history (scenario: Large history renders a bounded window)', () => {
  const range = visibleRange({ total: 50, scrollTop: 10_000, viewportHeight: 200, rowHeight: 20, overscan: 3 });
  assert.equal(range.end, 50);
  assert.equal(range.bottomSpacer, 0);
});

test('scrolled-back view keeps its position on append (scenario: Live tail does not yank scroll position)', () => {
  const next = nextScrollTopAfterAppend({
    scrollTop: 1000, viewportHeight: 400, rowHeight: 20,
    prevTotal: 100, nextTotal: 110,
  });
  assert.equal(next, 1000);
});

test('at-bottom view follows the tail on append (scenario: Live tail does not yank scroll position)', () => {
  // prevTotal 100 * 20 = 2000 content height; scrollTop 1600 + 400 viewport = bottom.
  const next = nextScrollTopAfterAppend({
    scrollTop: 1600, viewportHeight: 400, rowHeight: 20,
    prevTotal: 100, nextTotal: 110,
  });
  assert.equal(next, 110 * 20 - 400);
});
