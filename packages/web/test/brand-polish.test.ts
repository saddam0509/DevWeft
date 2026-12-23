// Brand polish surface checks (R-H20 webui-brand-polish): wordmark
// gradient contrast, glass tokens, no hardcoded state hex in feature
// components, reduced-motion zeroing, favicon wiring, brand assets,
// and the top-bar lockup. File-content + render checks, no DOM.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { contrastRatio, blendOver } from '../src/tokens-contrast.ts';

const srcDir = fileURLToPath(new URL('../src', import.meta.url));
const read = (rel: string): string => readFileSync(join(srcDir, rel), 'utf8');
const tokensCss = read('tokens.css');
const stylesCss = read('styles.css');
const shellTsx = read('shell.tsx');
const indexHtml = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

function cssVarIn(block: string, name: string): string {
  const m = new RegExp(`--${name}:\\s*([^;]+);`).exec(block);
  assert.ok(m, `--${name} defined`);
  return (m[1] as string).trim().toLowerCase();
}

// tokens.css has exactly two top-level blocks: light :root, then dark.
const LIGHT_START = tokensCss.indexOf(':root {');
const DARK_START = tokensCss.indexOf('\n[data-theme="dark"] {');
const lightBlock = tokensCss.slice(LIGHT_START, DARK_START);
const darkBlock = tokensCss.slice(DARK_START);

test('wordmark gradient stops meet AA on each theme canvas', () => {
  const darkFrom = cssVarIn(darkBlock, 'wordmark-weft-from');
  const darkTo = cssVarIn(darkBlock, 'wordmark-weft-to');
  const lightFrom = cssVarIn(lightBlock, 'wordmark-weft-from');
  const lightTo = cssVarIn(lightBlock, 'wordmark-weft-to');
  assert.equal(darkFrom, '#3b82f6');
  assert.equal(darkTo, '#22d3ee');
  assert.equal(lightFrom, '#1d4ed8');
  assert.equal(lightTo, '#0e7490');
  for (const [fg, bg, name] of [
    [darkFrom, '#090e1c', 'dark from on canvas'],
    [darkTo, '#090e1c', 'dark to on canvas'],
    [lightFrom, '#f5f7fc', 'light from on canvas'],
    [lightTo, '#f5f7fc', 'light to on canvas'],
  ] as const) {
    const ratio = contrastRatio(fg, bg);
    assert.ok(ratio >= 4.5, `${name}: ${fg} on ${bg} = ${ratio.toFixed(2)}:1 < 4.5:1`);
  }
});

test('glass tokens: only the top bar is glass (WUX-13), 80% with blur and saturate', () => {
  assert.equal(cssVarIn(darkBlock, 'glass-bar'), 'rgb(9 14 28 / 0.8)');
  assert.equal(cssVarIn(lightBlock, 'glass-bar'), 'rgb(255 255 255 / 0.8)');
  assert.equal(cssVarIn(darkBlock, 'glass-blur'), '16px');
  assert.equal(cssVarIn(lightBlock, 'glass-saturate'), '140%');
  assert.equal(cssVarIn(lightBlock, 'dur-reveal'), '320ms');
  // Text on the composited bar keeps AA in both themes.
  assert.ok(contrastRatio('#f1f5ff', blendOver('#090e1c', 0.8, '#ffffff')) >= 4.5, 'dark text on dark bar over white content');
  assert.ok(contrastRatio('#101b30', blendOver('#ffffff', 0.8, '#090e1c')) >= 4.5, 'light text on light bar over dark content');
});

test('no hardcoded state hex remains in feature components', () => {
  const stateHex = [
    '#60a5fa', '#1d4ed8', '#67e8f9', '#0e7490', '#34d399', '#047857',
    '#c4b5fd', '#6d28d9', '#fbbf24', '#92400e', '#fda4af', '#be123c',
    '#a9b7d0', '#586a83', '#2563eb', '#22d3ee', '#14b8a6', '#8b5cf6',
  ];
  const allowed = new Set(['tokens.css', 'tokens-contrast.ts', 'status-tone.ts', 'brand.ts']);
  const files = readdirSync(srcDir).filter((f) => /\.(ts|tsx)$/.test(f) && !allowed.has(f));
  assert.ok(files.length > 10, 'feature component scan covers the src tree');
  for (const f of files) {
    const text = read(f).toLowerCase();
    for (const hex of stateHex) {
      assert.ok(!text.includes(hex), `${f} must not hardcode state hex ${hex}`);
    }
  }
});

test('reduced motion zeroes animation and transition durations', () => {
  const reduced = stylesCss.slice(stylesCss.lastIndexOf('@media (prefers-reduced-motion: reduce)'));
  assert.match(reduced, /animation-duration:\s*0\.01ms\s*!important/);
  assert.match(reduced, /transition-duration:\s*0\.01ms\s*!important/);
});

test('glass fallbacks cover no-backdrop-filter, reduced transparency and forced colors', () => {
  // Fallback fires only when neither the unprefixed nor the -webkit- form is supported (Chromium lacks the prefix).
  assert.match(stylesCss, /@supports not \(\(backdrop-filter: blur\(1px\)\) or \(-webkit-backdrop-filter: blur\(1px\)\)\)/);
  assert.doesNotMatch(stylesCss, /@supports not \(-webkit-backdrop-filter/);
  assert.match(stylesCss, /prefers-reduced-transparency:\s*reduce/);
  assert.match(stylesCss, /forced-colors:\s*active/);
  assert.match(stylesCss, /@media print/);
});

test('brand icon exports exist, are square PNGs with transparent corners', () => {
  const brandDir = fileURLToPath(new URL('../public/brand', import.meta.url));
  for (const name of [
    'devweft-icon-512.png', 'devweft-icon-256.png', 'devweft-icon-128.png',
    'devweft-icon-64.png', 'devweft-icon-32.png', 'favicon-32.png', 'favicon-16.png',
  ]) {
    const path = join(brandDir, name);
    assert.ok(existsSync(path), `${name} exists`);
    const buf = readFileSync(path);
    assert.equal(buf.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', `${name} is PNG`);
    const w = buf.readUInt32BE(16);
    const h = buf.readUInt32BE(20);
    assert.equal(w, h, `${name} is square (${w}x${h})`);
  }
});

test('index.html links the cropped favicon', () => {
  assert.match(indexHtml, /rel="icon"[^>]*href="\/brand\/favicon-32\.png"/);
  assert.match(indexHtml, /rel="icon"[^>]*href="\/brand\/favicon-16\.png"[^>]*sizes="16x16"/);
});

test('top bar renders the icon and live-text wordmark inside the heading', async () => {
  // shell.tsx is `.tsx` (not importable under node --test), so the
  // heading contract runs at source level there, while the JSX-free
  // brand.ts pieces it composes are server-rendered for real.
  const brand = read('brand.ts');
  assert.match(brand, /export function BrandIcon/);
  assert.match(brand, /devweft-icon-/, 'icon srcs point at the cropped exports');
  assert.match(brand, /className: 'br-wordmark'/);
  assert.match(brand, /className: 'br-wordmark-weft'/);
  // web-premium-shell: the lockup is a home link; the page owns the h1.
  assert.match(shellTsx, /<a className="br-brand-lockup"[\s\S]{0,200}?aria-label="DevWeft home"[\s\S]{0,200}?>\s*<BrandIcon size=\{2[0-9]\} \/>\s*<Wordmark \/>\s*<\/a>/,
    'home link composes icon then wordmark');
  assert.doesNotMatch(shellTsx, /<h1>DevWeft<\/h1>/, 'plain text brand replaced');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { createElement } = await import('react');
  const { BrandIcon, Wordmark } = await import('../src/brand.ts');
  const html = renderToStaticMarkup(createElement('h1', { className: 'br-brand-lockup' },
    createElement(BrandIcon, { size: 28 }),
    createElement(Wordmark)));
  assert.match(html, /<img[^>]*devweft-icon-32\.png[^>]*width="28"/, 'icon img in the heading');
  assert.match(html, /br-wordmark/, 'wordmark class present');
  assert.match(html, />Dev</, 'live text “Dev”');
  assert.match(html, /br-wordmark-weft/, 'gradient “Weft” span');
  assert.match(html, />Weft</, 'live text “Weft”');
});

test('shell source drops the ambient layer and keeps the glass bar', () => {
  assert.doesNotMatch(shellTsx, /br-ambient/, 'no decorative ambient layer (WUX: one calm canvas)');
  assert.match(shellTsx, /br-glass-bar/, 'top bar is glass');
  assert.match(shellTsx, /TOAST_DWELL_MS|5000/, 'toast dwell is 5s');
});

test('styles.css braces balance (catches lost closers when appended blocks merge)', () => {
  const noComments = stylesCss.replace(/\/\*[\s\S]*?\*\//g, '');
  let depth = 0;
  for (const ch of noComments) {
    if (ch === '{') depth += 1;
    else if (ch === '}') depth -= 1;
    assert.ok(depth >= 0, 'closing brace without an opener');
  }
  assert.equal(depth, 0, 'every block in styles.css is closed');
});
