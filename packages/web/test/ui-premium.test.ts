// Premium shell rendering (M9-01 correction 1): server-rendered
// checks over the JSX-free modules (`.tsx` views cannot be imported
// by node --test — same constraint as plugins-view). Covers the
// bottom bar (5 primary + More, fixed positioning class), the
// project dropdown trigger, the ⌘K hint, and relative timestamps.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dependencyAvailable } from './deps.ts';

const available = dependencyAvailable('react-dom');
const SKIP_MSG = 'SKIP: react-dom not installed (run npm install at the workspace root to install web dependencies)';

async function render(element: unknown): Promise<string> {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  return renderToStaticMarkup(element as never);
}

test('bottom bar shows five primary items plus a More affordance', { skip: available ? false : SKIP_MSG }, async () => {
  const React = (await import('react')).default;
  // `.tsx` imports fail under node --test by design; the JSX-free
  // bottom-bar module is the renderable surface instead.
  const bar = await import('../src/bottom-bar.ts');
  const html = await render(React.createElement(bar.BottomBar, {
    current: 'dashboard',
    onSelect: () => undefined,
    onMore: () => undefined,
  }));
  assert.match(html, /bottom-bar/);
  assert.match(html, /More/);
  // Five primary buttons + the More button = six nav buttons.
  assert.equal((html.match(/<button/g) ?? []).length, 6);
});

test('bottom-bar CSS pins it fixed to the viewport bottom with safe-area padding', () => {
  const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
  // The fixed rule lives in the phone media query; take the LAST
  // `.bottom-bar {` block (the base rule only sets display:none).
  const start = css.lastIndexOf('.bottom-bar {');
  const rule = css.slice(start, css.indexOf('}', start));
  assert.match(rule, /position:\s*fixed/);
  assert.match(rule, /bottom:\s*0/);
  assert.match(css, /env\(safe-area-inset-bottom/);
  // Main content is padded so nothing hides under the bar.
  assert.match(css, /padding-bottom:\s*calc\(72px \+ env\(safe-area-inset-bottom/);
});

test('phone bottom-bar clearance: scrollable main reserves bar height and root scroll-padding matches', () => {
  // IMPL-MOBILE-SETTINGS regression: the 72 px reservation lived only
  // on the .app-shell grid container, which gains no document scroll
  // room when content is shorter than the viewport — focus/scroll-
  // into-view targets landed under the fixed bar (Providers measured
  // 61 px under it at 390 px). The scrolling content itself must
  // carry the clearance, and the root scroller must honour it.
  const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
  const phone = css.slice(css.indexOf('@media (max-width: 720px)'));
  // .shell-main bottom padding >= bar height (72 px) + safe area,
  // with the pre-existing --space-3 bottom padding preserved.
  const mainStart = phone.indexOf('.shell-main {');
  const mainRule = phone.slice(mainStart, phone.indexOf('}', mainStart));
  assert.match(mainRule, /padding:\s*var\(--space-1\) var\(--space-1\)\s*calc\(72px \+ env\(safe-area-inset-bottom, 0px\) \+ var\(--space-3\)\)/);
  // Root scroller scroll padding carries the same clearance so
  // keyboard focus and scrollIntoView stop above the bar.
  const rootStart = phone.indexOf(':root {');
  const rootRule = phone.slice(rootStart, phone.indexOf('}', rootStart));
  assert.match(rootRule, /scroll-padding-bottom:\s*calc\(72px \+ env\(safe-area-inset-bottom, 0px\) \+ var\(--space-3\)\)/);
  // The established .app-shell reservation is unchanged.
  const shellStart = phone.indexOf('.app-shell {');
  const shellRule = phone.slice(shellStart, phone.indexOf('}', shellStart));
  assert.match(shellRule, /padding-bottom:\s*calc\(72px \+ env\(safe-area-inset-bottom, 0px\)\)/);
});

test('glass tokens ship the translucent fill, blur and hairline in both themes', () => {
  const css = readFileSync(new URL('../src/tokens.css', import.meta.url), 'utf8');
  assert.match(css, /--glass:/);
  assert.match(css, /--glass-blur:\s*16px/);
  const styles = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
  assert.match(styles, /backdrop-filter:\s*blur\(16px\)/);
  assert.match(styles, /border-radius:\s*var\(--radius-lg\)/);
  // The dark hairline is the 8%-white token the correction specifies.
  assert.match(css, /--border-hairline:\s*rgb\(255 255 255 \/ 0\.08\)/);
});

test('diff lines: added green-on-tint, removed red-on-tint (correction 2)', () => {
  const styles = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
  assert.match(styles, /\.diff-add\s*\{[^}]*background:\s*var\(--state-done-tint\)[^}]*color:\s*var\(--state-done\)/);
  assert.match(styles, /\.diff-del\s*\{[^}]*background:\s*var\(--state-failed-tint\)[^}]*color:\s*var\(--state-failed\)/);
  // The +/- glyph is the gutter marker and stays bold via ::first-letter.
  assert.match(styles, /\.diff-add::first-letter/);
  assert.match(styles, /\.diff-del::first-letter/);
});

test('aurora background is a fixed layer with slow drift', () => {
  const styles = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
  assert.match(styles, /\.aurora-layer/);
  assert.match(styles, /position:\s*fixed/);
  assert.match(styles, /60s/);
});

test('reduced motion freezes the aurora and the threads', () => {
  const styles = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
  const reduced = styles.slice(styles.indexOf('@media (prefers-reduced-motion: reduce)'));
  assert.match(reduced, /\.aurora-blob/);
  assert.match(reduced, /animation:\s*none/);
  assert.match(reduced, /\.thread-active/);
});

test('no horizontal page overflow: border-box everywhere, shrinkable main track, 0-min main', () => {
  // Correction 2: the main column used to overflow every viewport by
  // its padding (content-box width:100% + 16px padding each side) and
  // wide children could force the 1fr track past the viewport. The
  // runtime check (Playwright probe) asserts scrollWidth <= innerWidth
  // at 1440/1024/390; this pins the three CSS rules that guarantee it.
  const styles = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
  assert.match(styles, /\*,\s*\*::before,\s*\*::after\s*\{\s*box-sizing:\s*border-box/);
  assert.match(styles, /grid-template-columns:\s*auto minmax\(0,\s*1fr\)/);
  // First REAL rule: a leading comment quotes an old `.shell-main {`
  // snippet, so search past the `box-sizing` block.
  const afterReset = styles.indexOf('box-sizing: border-box;');
  const mainStart = styles.indexOf('.shell-main {', afterReset);
  const mainRule = styles.slice(mainStart, styles.indexOf('}', mainStart));
  assert.match(mainRule, /min-width:\s*0/);
  // No viewport-width sizing on the page column itself.
  assert.doesNotMatch(mainRule, /100vw/);
});

test('the switcher shows "No projects yet" with no registered selection (correction 3)', { skip: available ? false : SKIP_MSG }, async () => {
  const React = (await import('react')).default;
  const switcher = await import('../src/project-switcher.ts');
  const html = await render(React.createElement(switcher.ProjectSwitcher, {
    projects: [],
    current: '',
    onSelect: () => undefined,
    onAddProject: () => undefined,
  }));
  assert.match(html, /No projects yet/);
  assert.match(html, /aria-label="Project: No projects yet"/);
});

test('the project switcher trigger is a menu button; the menu carries the registry + Add', { skip: available ? false : SKIP_MSG }, async () => {
  const React = (await import('react')).default;
  const switcher = await import('../src/project-switcher.ts');
  const source = readFileSync(new URL('../src/project-switcher.ts', import.meta.url), 'utf8');
  // The menu renders only while open; pin its contents at source level
  // and the closed trigger's semantics at render level.
  assert.match(source, /Add project…/);
  assert.match(source, /role: 'menu'/);
  assert.match(source, /menuitemradio/);
  const html = await render(React.createElement(switcher.ProjectSwitcher, {
    projects: [{ id: 'alpha', repositoryPath: '/tmp/a', targetBranch: 'main', createdAt: null }],
    current: 'alpha',
    onSelect: () => undefined,
    onAddProject: () => undefined,
  }));
  assert.match(html, /alpha/);
  assert.match(html, /aria-haspopup="menu"/);
  assert.match(html, /aria-expanded="false"/);
});
