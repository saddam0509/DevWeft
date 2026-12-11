// Design-token contrast check (M9-01, DW-021; ADR-041/019): every
// text/background pair the views use must meet WCAG 2.2 AA (≥4.5:1 for
// normal text, ≥3:1 for large text and non-text UI indicators such as
// the focus ring). Pure — no DOM, no packages.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  contrastRatio,
  TOKEN_PAIRS,
  REQUIRED_RATIOS,
  type TokenPair,
} from '../src/tokens-contrast.ts';

test('relative luminance follows the WCAG formula (white on black is 21:1)', () => {
  const ratio = contrastRatio('#ffffff', '#000000');
  assert.ok(Math.abs(ratio - 21) < 0.05, `expected ~21, got ${ratio}`);
});

test('identical colours have a 1:1 ratio', () => {
  assert.equal(contrastRatio('#0b0d1a', '#0b0d1a'), 1);
});

test('\'#rgb\' shorthand expands like its long form', () => {
  assert.equal(contrastRatio('#fff', '#000'), contrastRatio('#ffffff', '#000000'));
});

test('every shipped token pair meets its required AA ratio (scenario: Token pairs meet AA contrast)', () => {
  const failures: string[] = [];
  for (const pair of TOKEN_PAIRS as readonly TokenPair[]) {
    const required = REQUIRED_RATIOS[pair.kind];
    for (const theme of ['dark', 'light'] as const) {
      const { foreground, background } = pair[theme];
      const ratio = contrastRatio(foreground, background);
      if (ratio < required) {
        failures.push(
          `${pair.name} (${theme}): ${foreground} on ${background} = ${ratio.toFixed(2)}:1 < ${required}:1`,
        );
      }
    }
  }
  assert.deepEqual(failures, []);
});

test('the token table covers both themes for every pair', () => {
  assert.ok(TOKEN_PAIRS.length >= 8, `expected at least 8 pairs, got ${TOKEN_PAIRS.length}`);
  for (const pair of TOKEN_PAIRS) {
    assert.match(pair.dark.foreground, /^#[0-9a-f]{6}$/i, `${pair.name} dark fg`);
    assert.match(pair.dark.background, /^#[0-9a-f]{6}$/i, `${pair.name} dark bg`);
    assert.match(pair.light.foreground, /^#[0-9a-f]{6}$/i, `${pair.name} light fg`);
    assert.match(pair.light.background, /^#[0-9a-f]{6}$/i, `${pair.name} light bg`);
  }
});
