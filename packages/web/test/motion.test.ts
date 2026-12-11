// Motion budget and reduced-motion mapping (M9-01, DW-021; ADR-041):
// navigation animations never exceed 400 ms; under the
// reduced-motion preference every preset collapses to instant and
// counters settle on their final value. Pure — no DOM.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  NAVIGATION_MAX_MS,
  SPRING_PRESETS,
  STAGGER_MS,
  counterValue,
  transitionFor,
} from '../src/motion.ts';

test('spring presets stay within the navigation budget (scenario: Navigation animation stays within budget)', () => {
  for (const [name, preset] of Object.entries(SPRING_PRESETS)) {
    assert.ok(
      preset.durationMs <= NAVIGATION_MAX_MS,
      `${name} runs ${preset.durationMs}ms > ${NAVIGATION_MAX_MS}ms`,
    );
    assert.ok(preset.durationMs > 0, `${name} duration must be positive`);
  }
});

test('staggered entry stays within the navigation budget (scenario: Navigation animation stays within budget)', () => {
  assert.ok(STAGGER_MS >= 0 && STAGGER_MS <= NAVIGATION_MAX_MS);
});

test('reduced motion makes every transition instant (scenario: Reduced motion disables animation)', () => {
  for (const preset of Object.values(SPRING_PRESETS)) {
    const t = transitionFor(preset, true);
    assert.equal(t.duration, 0);
  }
});

test('full motion keeps the preset duration (scenario: Reduced motion disables animation)', () => {
  const t = transitionFor(SPRING_PRESETS.panel, false);
  assert.equal(t.duration, SPRING_PRESETS.panel.durationMs / 1000);
});

test('counters settle on the final value under reduced motion (scenario: Reduced motion disables animation)', () => {
  assert.equal(counterValue(45, 120, 0.5, true), 120);
  assert.equal(counterValue(45, 120, 0, true), 120);
});

test('counters interpolate under full motion (scenario: Reduced motion disables animation)', () => {
  assert.equal(counterValue(0, 100, 0, false), 0);
  assert.equal(counterValue(0, 100, 0.5, false), 50);
  assert.equal(counterValue(0, 100, 1, false), 100);
  assert.equal(counterValue(0, 100, 2, false), 100);
});
