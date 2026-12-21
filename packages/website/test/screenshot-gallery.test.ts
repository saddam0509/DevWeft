import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const gallery = readFileSync(join(root, 'src/components/ScreenshotGallery.tsx'), 'utf8');
const css = readFileSync(join(root, 'src/components/ScreenshotGallery.css'), 'utf8');

test('screenshot gallery uses real current-build captures shipped in public/product', () => {
  const assets = readFileSync(join(root, 'src/assets.ts'), 'utf8');
  const keys = [...gallery.matchAll(/key: '([A-Za-z]+)'/g)].map((m) => m[1]);
  assert.equal(keys.length, 9);
  for (const key of keys) {
    assert.ok(new RegExp(`\\b${key}:`).test(assets), `asset ${key} exists in PRODUCT_ASSETS`);
  }
  for (const file of ['dashboard-1440-dark.png', 'learn-1440-dark.png', 'mission-progress-1440-dark.png']) {
    assert.ok(existsSync(join(root, 'public/product', file)), `${file} ships in public/product`);
  }
});

test('screenshot gallery motion disables under reduced motion and hides nothing without support', () => {
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(css, /animation: none !important/);
  assert.match(css, /@supports \(animation-timeline: view\(\)\)/);
  assert.match(gallery, /loading="lazy"/);
});

test('gallery columns are wide enough to read the captures, and each image opens full size', () => {
  const css = readFileSync(new URL('../src/components/ScreenshotGallery.css', import.meta.url), 'utf8');
  const tsx = readFileSync(new URL('../src/components/ScreenshotGallery.tsx', import.meta.url), 'utf8');
  assert.match(css, /minmax\(min\(100%,\s*30rem\)/);
  assert.match(tsx, /<a[^>]*className="shot-open"[^>]*target="_blank"[^>]*rel="noopener/s);
});
