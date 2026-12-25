// web-premium-shell 1.3/1.4: one component system and one type/spacing scale.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dependencyAvailable } from './deps.ts';

const available = dependencyAvailable('react-dom');
const SKIP = available ? false : 'SKIP: react-dom not installed';
const SRC = new URL('../src/', import.meta.url);
const css = readFileSync(new URL('styles.css', SRC), 'utf8');

async function render(el: unknown): Promise<string> {
  const { renderToStaticMarkup } = await import('react-dom/server');
  return renderToStaticMarkup(el as never);
}

test('SkeletonRows: live label sits outside the aria-hidden bars (M11-02)', { skip: SKIP }, async () => {
  const { createElement } = await import('react');
  const { SkeletonRows } = await import('../src/ui.ts');
  const html = await render(createElement(SkeletonRows, { count: 2, label: 'Loading things…' }));
  assert.match(html, /^<div aria-hidden="true" class="skeleton-group">(<div class="skeleton skeleton-row"><\/div>){2}<\/div><span class="sr-only" role="status">Loading things…<\/span>$/);
  const line = await render(createElement(SkeletonRows, { count: 1, label: 'x', variant: 'line' }));
  assert.match(line, /class="skeleton skeleton-line"/);
});

test('Tabs: roving tabindex, selection, panel wiring, counts', { skip: SKIP }, async () => {
  const { createElement } = await import('react');
  const { Tabs } = await import('../src/ui.ts');
  const html = await render(createElement(Tabs<'a' | 'b'>, {
    label: 'Sections', value: 'b', idPrefix: 't-', panelId: (id: string) => `p-${id}`, currentPage: true,
    items: [{ id: 'a', label: 'Alpha', count: 0 }, { id: 'b', label: 'Beta', count: 3 }],
    onChange: () => {},
  }));
  assert.match(html, /^<div class="tabs" role="tablist" aria-label="Sections">/);
  assert.match(html, /id="t-a" class="tab" aria-selected="false" aria-controls="p-a" tabindex="-1">Alpha<\/button>/);
  assert.match(html, /id="t-b" class="tab" aria-selected="true" aria-controls="p-b" aria-current="page" tabindex="0">Beta<span class="tab-count">3<\/span>/);
  assert.doesNotMatch(html, /Alpha<span class="tab-count"/, 'zero counts are hidden');
});

test('one implementation: no hand-rolled tablists or skeleton bars outside ui.ts', () => {
  for (const f of readdirSync(SRC).filter((n) => /\.tsx?$/.test(n) && n !== 'ui.ts')) {
    const text = readFileSync(new URL(f, SRC), 'utf8');
    assert.doesNotMatch(text, /role[=:]\s*['"]tablist['"]/, `${f}: use Tabs from ui.ts`);
    assert.doesNotMatch(text, /skeleton skeleton-row/, `${f}: use SkeletonRows from ui.ts`);
  }
});

test('stylesheet: at most ten font sizes, all from the type tokens', () => {
  const sizes = new Set<string>();
  for (const m of css.matchAll(/font-size:\s*([^;}]+)/g)) sizes.add(m[1]!.trim());
  // `font:` shorthand: the size is the token before the optional /line-height.
  for (const m of css.matchAll(/\bfont:\s*(?:\d{3}\s+)?([^\s/;}]+)/g)) if (m[1] !== 'inherit') sizes.add(m[1]!);
  const off = [...sizes].filter((s) => !/^var\(--text-[a-z0-9]+\)$/.test(s) && s !== 'inherit');
  assert.deepEqual(off, [], 'font sizes must use --text-* tokens');
  assert.ok(sizes.size <= 10, `${sizes.size} font sizes: ${[...sizes].join(', ')}`);
});

test('stylesheet: padding, margin and gap stay on the 4 px spacing scale', () => {
  // Allowed literals: 0, auto, hairline compensation (1px), --space-0_5 (2px), multiples of 4 px.
  const bad: string[] = [];
  for (const m of css.matchAll(/(?:^|[\s;{])((?:padding|margin|gap|row-gap|column-gap)(?:-[a-z]+)?):\s*([^;}]+)/g)) {
    for (const v of m[2]!.matchAll(/(-?[\d.]+)(px|rem)\b/g)) {
      const px = Math.abs(Number(v[1]) * (v[2] === 'rem' ? 16 : 1));
      if (px !== 1 && px !== 2 && px % 4 !== 0) bad.push(`${m[1]}: ${m[2]!.trim()}`);
    }
  }
  assert.deepEqual(bad, []);
});
