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
  const { renderToStaticMarkup } = await import('react-dom/server');
  return renderToStaticMarkup(element as never);
}

test('bottom bar shows four primary areas plus a More affordance (R-H16)', { skip: available ? false : SKIP_MSG }, async () => {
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
  // Four primary areas + the More button = five nav buttons.
  assert.equal((html.match(/<button/g) ?? []).length, 5);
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
  // Main content is padded so nothing hides under the bar (the bar
  // measures 82 px at 390 px: 0.5rem padding ×2 + 44 px item + icon
  // excess; R-N07 raises the padding floor to 8px, WD-15).
  assert.match(css, /padding-bottom:\s*calc\(82px \+ env\(safe-area-inset-bottom/);
});

test('phone bottom-bar clearance: scrollable main reserves bar height and root scroll-padding matches', () => {
  // IMPL-MOBILE-SETTINGS regression: the reservation lived only on
  // the .app-shell grid container, which gains no document scroll
  // room when content is shorter than the viewport — focus/scroll-
  // into-view targets landed under the fixed bar (Providers measured
  // 61 px under it at 390 px). The scrolling content itself must
  // carry the clearance, and the root scroller must honour it.
  // R-H01 correction round 4 + R-N07 WD-15: the bar measures 82 px
  // (0.5rem padding ×2 + 44 px item min-height + icon/gap excess), so
  // the reservation is 82 px + safe area, with --space-3 preserved.
  const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
  const phone = css.slice(css.indexOf('@media (max-width: 720px)'));
  // .shell-main bottom padding >= bar height (82 px) + safe area,
  // with the pre-existing --space-3 bottom padding preserved.
  const mainStart = phone.indexOf('.shell-main {');
  const mainRule = phone.slice(mainStart, phone.indexOf('}', mainStart));
  assert.match(mainRule, /padding:\s*var\(--space-1\)\s*calc\(var\(--space-3\) \+ env\(safe-area-inset-right, 0px\)\)\s*calc\(82px \+ env\(safe-area-inset-bottom, 0px\) \+ var\(--space-3\)\)\s*calc\(var\(--space-3\) \+ env\(safe-area-inset-left, 0px\)\)/);
  // Root scroller scroll padding carries the same clearance so
  // keyboard focus and scrollIntoView stop above the bar.
  const rootStart = phone.indexOf(':root {');
  const rootRule = phone.slice(rootStart, phone.indexOf('}', rootStart));
  assert.match(rootRule, /scroll-padding-bottom:\s*calc\(82px \+ env\(safe-area-inset-bottom, 0px\) \+ var\(--space-3\)\)/);
  // The established .app-shell reservation follows the same height.
  const shellStart = phone.indexOf('.app-shell {');
  const shellRule = phone.slice(shellStart, phone.indexOf('}', shellStart));
  assert.match(shellRule, /padding-bottom:\s*calc\(82px \+ env\(safe-area-inset-bottom, 0px\)\)/);
});

test('phone main content keeps a --space-3 gutter with safe-area insets (R-J02)', () => {
  // R-L02: at 390px the Overview cards sat ~4px from the screen edges
  // (--space-1 horizontal padding). Phone main content must now carry
  // at least --space-3 on each side plus the safe-area insets.
  const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
  const phone = css.slice(css.indexOf('@media (max-width: 720px)'));
  const mainStart = phone.indexOf('.shell-main {');
  const mainRule = phone.slice(mainStart, phone.indexOf('}', mainStart));
  assert.match(mainRule, /calc\(var\(--space-3\) \+ env\(safe-area-inset-left, 0px\)\)/);
  assert.match(mainRule, /calc\(var\(--space-3\) \+ env\(safe-area-inset-right, 0px\)\)/);
  // The old 4px horizontal padding must not come back.
  assert.doesNotMatch(mainRule, /padding:\s*var\(--space-1\) var\(--space-1\)/);
});

test('Overview tiles stay three across at every width, shrinking on phones (R-H17, brand guide §03)', () => {
  const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
  const block = css.slice(css.indexOf('/* R-H17 guide overview */'));
  assert.match(block, /\.ov-stats\s*\{[^}]*grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(block, /\.ov-stat\s*\{[^}]*min-width:\s*0/);
});

test('flat app surfaces stay flat outside the R-H20 glass block (R-H01 correction, superseded by owner glass mandate)', () => {
  const css = readFileSync(new URL('../src/tokens.css', import.meta.url), 'utf8');
  const styles = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
  // The flat surface tokens still ship in both themes…
  assert.match(css, /--bg-base:/);
  assert.match(css, /--bg-surface:/);
  // …and still no aurora glow layer. Backdrop frost is now allowed
  // ONLY inside the appended `/* aa61b7c2` glass block (owner decision
  // 2026-12-14, architect correction: glass feel of the pre-13-Dec
  // build); the pre-existing stylesheet stays flat.
  const glassAt = styles.indexOf('/* aa61b7c2');
  assert.ok(glassAt > 0, 'glass block appended at end of styles.css');
  const beforeGlass = styles.slice(0, glassAt);
  assert.doesNotMatch(beforeGlass, /\.aurora-/);
  assert.doesNotMatch(beforeGlass, /backdrop-filter:\s*blur/);
  assert.match(beforeGlass, /border-radius:\s*var\(--radius-lg\)/);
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

test('reduced motion settles animated chrome (no aurora or thread layer remains)', () => {
  const styles = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
  const reduced = styles.slice(styles.indexOf('@media (prefers-reduced-motion: reduce)'));
  assert.doesNotMatch(styles, /\.thread-|\.board-card/);
  assert.doesNotMatch(reduced, /\.aurora-/);
});

test('no horizontal page overflow: border-box everywhere, shrinkable main track, 0-min main', () => {
  // Correction 2: the main column used to overflow every viewport by
  // its padding (content-box width:100% + 16px padding each side) and
  // wide children could force the 1fr track past the viewport. The
  // runtime check (Playwright probe) asserts scrollWidth <= innerWidth
  // at 1440/1024/390; this pins the three CSS rules that guarantee it.
  const styles = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  assert.match(styles, /\*,\s*\*::before,\s*\*::after\s*\{\s*box-sizing:\s*border-box/);
  assert.match(styles, /grid-template-columns:\s*224px minmax\(0,\s*1fr\)/);
  // The base page-column rule (R-H16 block): the one that places it.
  const mainStart = styles.indexOf('.shell-main {\n  grid-area: main;');
  assert.ok(mainStart >= 0);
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
