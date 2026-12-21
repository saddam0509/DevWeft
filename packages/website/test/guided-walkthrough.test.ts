import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PRODUCT_ASSETS } from '../src/assets.ts';
import {
  SHOT_ALT,
  SHOT_SIZE,
  STEP_MS,
  WALKTHROUGHS,
  clampIndex,
  nextIndex,
  rectToPercent,
} from '../src/components/walkthrough-data.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (file: string): string => readFileSync(join(root, file), 'utf8');

test('walkthrough steps use shipped screenshots and in-bounds rectangles', () => {
  assert.ok(WALKTHROUGHS.length >= 3);
  for (const walk of WALKTHROUGHS) {
    assert.ok(walk.steps.length >= 3, `${walk.id} has steps`);
    for (const step of walk.steps) {
      const file = PRODUCT_ASSETS[step.image];
      assert.ok(existsSync(join(root, 'public', file)), `${file} ships`);
      assert.ok(SHOT_ALT[step.image], `${step.image} has alt text`);
      const { x, y, w, h } = step.rect;
      assert.ok(w > 0 && h > 0 && x >= 0 && y >= 0, `${step.id} rect is positive`);
      assert.ok(x + w <= SHOT_SIZE.width && y + h <= SHOT_SIZE.height, `${step.id} stays inside the capture`);
      assert.ok(step.title.length > 0 && step.text.length > 0, `${step.id} has a caption`);
    }
  }
});

test('step ids are unique inside each walkthrough', () => {
  for (const walk of WALKTHROUGHS) {
    const ids = walk.steps.map((s) => s.id);
    assert.equal(new Set(ids).size, ids.length, walk.id);
  }
});

test('helpers convert and clamp', () => {
  assert.deepEqual(rectToPercent({ x: 960, y: 540, w: 192, h: 108 }), {
    left: '50.000%',
    top: '50.000%',
    width: '10.000%',
    height: '10.000%',
  });
  assert.equal(nextIndex(0, 3), 1);
  assert.equal(nextIndex(2, 3), undefined);
  assert.equal(clampIndex(-4, 3), 0);
  assert.equal(clampIndex(9, 3), 2);
  assert.equal(clampIndex(1, 0), 0);
  assert.ok(STEP_MS >= 4000, 'each step stays long enough to read');
});

test('alt text no longer claims content the capture lacks', () => {
  for (const file of ['src/components/Hero.tsx', 'src/components/chapters/SeeItWork.tsx', 'src/pages/ProductTour.tsx', 'src/pages/HowItWorks.tsx']) {
    const src = read(file);
    assert.doesNotMatch(src, /ten agent-run tasks|five reviewed|real agents ran/, file);
  }
});

test('player is honest, accessible and stops at the end', () => {
  const src = read('src/components/GuidedWalkthrough.tsx');
  assert.match(src, /usePrefersReducedMotion\(\)/);
  assert.match(src, /useInView/);
  assert.match(src, /visibilitychange/);
  assert.match(src, /Replay/);
  assert.match(src, /aria-hidden="true" style=\{ring\}/);
  assert.match(src, /aria-current=/);
  assert.match(src, /Nothing here is a live connection/);
  assert.doesNotMatch(src, /setInterval|fetch\(|XMLHttpRequest|<video/);
});

test('walkthrough css has 44px controls and a reduced-motion block', () => {
  const css = read('src/components/GuidedWalkthrough.css');
  assert.match(css, /min-height: 44px/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(css, /transition: none/);
});

test('walkthrough is mounted on home and product tour', () => {
  assert.match(read('src/components/chapters/SeeItWork.tsx'), /<GuidedWalkthrough/);
  assert.match(read('src/pages/ProductTour.tsx'), /<GuidedWalkthrough/);
});
