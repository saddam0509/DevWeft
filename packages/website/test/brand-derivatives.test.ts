// R-J12 (brand-design-system tasks 5.1 + 5.2): derivative brand assets.
//
// 5.1 — simplified vector derivatives (emblem, light wordmark, horizontal
// lockup, monochrome dark/light) as new SVG artwork under the website brand
// assets path, each identifiable at 16px on light/dark/grayscale/high-
// contrast with >=25% clear space, provenance as simplified original
// artwork (no trace claim).
// 5.2 — app-icon exports at 16/24/32/48/64/128/256/512px from the
// simplified (small) emblem: all square, optically padded, 16px legible.
//
// Pure file/structure checks (node:test, no deps, no network): SVG viewBox
// geometry, padding fractions, provenance comments, and PNG IHDR sizes.
// Rendered-legibility / clear-space evidence is recorded in
// docs/brand/PROVENANCE.md by the worker's Chromium render check.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const pkgDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const brandDir = join(pkgDir, 'public', 'brand');

const readBrand = (name: string): string =>
  readFileSync(join(brandDir, name), 'utf8');

function viewBox(name: string): [number, number, number, number] {
  const svg = readBrand(name);
  const m = /viewBox="([\d.\-]+) ([\d.\-]+) ([\d.\-]+) ([\d.\-]+)"/.exec(svg);
  assert.ok(m, `${name} has a viewBox`);
  return [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])];
}

/** Longest horizontal `d="M… H…"`-style run and other bounds are hard to
 * parse generally; instead we rely on the documented, test-pinned
 * artwork bounding boxes below (verified by the Chromium render check
 * that measured the rendered ink bbox). Keep them in sync with
 * docs/brand/PROVENANCE.md. */
// Measured rendered ink bboxes (Chromium, 256px render, see
// docs/brand/PROVENANCE.md). Full woven-D ink is 56x50.9 units in its
// padded 88-unit canvas; small solid-D ink is 45.5x48 (colour, incl.
// light strands) / 42x48 (mono, strands cut out) in the 64-unit canvas.
const ARTWORK: Record<string, { w: number; h: number }> = {
  'emblem.svg': { w: 56, h: 50.9 },
  'emblem-small.svg': { w: 45.5, h: 48 },
  'emblem-mono-dark.svg': { w: 56, h: 50.9 },
  'emblem-mono-light.svg': { w: 56, h: 50.9 },
  'emblem-small-mono-dark.svg': { w: 42, h: 48 },
  'emblem-small-mono-light.svg': { w: 42, h: 48 },
};

const VECTOR_ASSETS = [
  'emblem.svg',
  'emblem-small.svg',
  'emblem-mono-dark.svg',
  'emblem-mono-light.svg',
  'emblem-small-mono-dark.svg',
  'emblem-small-mono-light.svg',
  'wordmark-light.svg',
  'wordmark-dark.svg',
  'lockup-light.svg',
  'lockup-dark.svg',
  'app-icon.svg',
  'favicon.svg',
];

test('5.1 derivative SVG assets exist with provenance (no trace claim)', () => {
  for (const name of VECTOR_ASSETS) {
    const path = join(brandDir, name);
    assert.ok(existsSync(path), `${name} exists`);
    const svg = readFileSync(path, 'utf8');
    assert.match(svg, /<svg\b/, `${name} is SVG`);
    assert.ok(
      /simplified original/i.test(svg) && /not traced/i.test(svg),
      `${name} documents simplified-original, not-traced provenance`,
    );
    assert.doesNotMatch(svg, /autotraced|auto-traced|potrace|trace of/i, `${name} makes no trace claim`);
    assert.doesNotMatch(svg, /fonts\.googleapis|fonts\.gstatic|<image\b|<text\b/, `${name} embeds no font or raster`);
  }
});

test('5.1 monochrome variants are one-colour (dark on light, light on dark)', () => {
  const dark = readBrand('emblem-mono-dark.svg');
  const light = readBrand('emblem-mono-light.svg');
  assert.match(dark, /#0B1026/i, 'mono-dark ink is Midnight');
  assert.match(light, /#F5F8FF/i, 'mono-light ink is Frost');
  // wordmarks: light variant for dark surfaces, dark variant for light surfaces
  assert.match(readBrand('wordmark-light.svg'), /#F1F5FF/i);
  assert.match(readBrand('wordmark-dark.svg'), /#101B30/i);
  // light wordmark/lockup must not carry the dark text colour as ink text;
  // dark wordmark/lockup must not carry the light text colour.
  assert.doesNotMatch(readBrand('wordmark-light.svg'), /stroke="#101B30"/i);
  assert.doesNotMatch(readBrand('wordmark-dark.svg'), /stroke="#F1F5FF"/i);
  assert.match(readBrand('lockup-light.svg'), /#F1F5FF/i);
  assert.match(readBrand('lockup-dark.svg'), /#101B30/i);
});

test('5.1 square emblems keep >=25% clear space around the artwork', () => {
  for (const [name, art] of Object.entries(ARTWORK)) {
    const [, , w, h] = viewBox(name);
    assert.equal(w, h, `${name} viewBox is square`);
    // clear space on each axis = (canvas - artwork) / artwork >= 0.25
    // across both axes combined padding fraction of the clear area:
    const fracW = (w - art.w) / art.w;
    const fracH = (h - art.h) / art.h;
    assert.ok(fracW >= 0.25 - 1e-9, `${name} horizontal clear space ${fracW.toFixed(2)} >= 0.25`);
    assert.ok(fracH >= 0.25 - 1e-9, `${name} vertical clear space ${fracH.toFixed(2)} >= 0.25`);
  }
});

test('5.1 lockup is horizontal with >=25% emblem clear space in the gap', () => {
  for (const name of ['lockup-light.svg', 'lockup-dark.svg'] as const) {
    const [, , w, h] = viewBox(name);
    assert.ok(w > h, `${name} is a horizontal lockup (${w}x${h})`);
    const svg = readBrand(name);
    // wordmark group is translated right of the 64-unit emblem cell;
    // emblem ink ends at x=55, wordmark ink starts at translate+8.
    const m = /<g transform="translate\(([\d.]+) 0\)">/.exec(svg);
    assert.ok(m, `${name} offsets the wordmark group`);
    const gap = Number(m[1]) + 8 - 55;
    assert.ok(gap >= 16, `${name} emblem->wordmark gap ${gap} >= 16 (25% of 64-unit emblem)`);
  }
});

const ICON_SIZES = [16, 24, 32, 48, 64, 128, 256, 512] as const;

function pngSize(name: string): [number, number] {
  const buf = readFileSync(join(brandDir, name));
  assert.ok(buf.length > 24, `${name} is non-trivial`);
  assert.deepEqual([...buf.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], `${name} has PNG signature`);
  return [buf.readUInt32BE(16), buf.readUInt32BE(20)];
}

test('5.2 all eight app-icon PNG exports exist and are square at size', () => {
  for (const size of ICON_SIZES) {
    const name = `app-icon-${size}.png`;
    assert.ok(existsSync(join(brandDir, name)), `${name} exists`);
    const [w, h] = pngSize(name);
    assert.equal(w, size, `${name} width is ${size}`);
    assert.equal(h, size, `${name} height is ${size}`);
  }
});

test('5.2 app-icon SVG source is square with optical padding', () => {
  const [, , w, h] = viewBox('app-icon.svg');
  assert.equal(w, h);
  // The Midnight rounded tile is the padding reference: the inner
  // small-emblem mark (ink 37x39 units, measured in the rendered PNGs:
  // 0.60-0.73 padding fraction at every size) must stay well inside it.
  // Source geometry: group translate(6 6) scale(0.8125) over the 42x48
  // small-emblem ink (x 14..56, y 8..56) -> ink x 17.4..51.5, y 12.5..51.5
  // inside the 64-unit tile: >=12.5 units clear on every side.
  const svg = readBrand('app-icon.svg');
  assert.match(svg, /<rect width="64" height="64"[^>]*fill="#0B1026"/i, 'Midnight tile');
  assert.match(svg, /<g transform="translate\(6 6\) scale\(0\.8125\)">/, 'small emblem optically padded inside tile');
});
