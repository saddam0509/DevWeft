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
  assert.match(rule, /padding:\s*0 var\(--space-2\) env\(safe-area-inset-bottom\)/);
  assert.match(rule, /height:\s*calc\(56px \+ env\(safe-area-inset-bottom\)\)/);
});

test('phone bottom-bar clearance: the scrolling page reserves the bar height plus safe area', () => {
  // IMPL-MOBILE-SETTINGS regression guard: the scrolling content itself
  // carries the clearance (56 px bar + gap + safe area).
  const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
  const phone = css.slice(css.lastIndexOf('@media (max-width: 767px)'));
  const pageStart = phone.indexOf('.page {');
  const pageRule = phone.slice(pageStart, phone.indexOf('}', pageStart));
  assert.match(pageRule, /calc\(64px \+ var\(--space-8\) \+ env\(safe-area-inset-bottom\)\)/);
  // R-J02: the phone gutter stays at least --space-4, never the old 4px.
  assert.match(pageRule, /padding:\s*var\(--space-4\) var\(--space-4\)/);
});

test('Overview tiles stay three across at every width, shrinking on phones (R-H17, brand guide §03)', () => {
  const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
  assert.match(css, /\.ov-stats\s*\{[^}]*grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(css, /\.ov-stat\s*\{[^}]*min-width:\s*0/);
});

test('glass only on the top bar: menus, dialogs and cards are opaque (WUX-13)', () => {
  const css = readFileSync(new URL('../src/tokens.css', import.meta.url), 'utf8');
  const styles = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
  assert.match(css, /--bg-base:/);
  assert.match(css, /--bg-surface:/);
  assert.doesNotMatch(styles, /\.aurora-/);
  // Every backdrop blur is the top bar's .br-glass-bar.
  const blurs = styles.match(/[^{}]*\{[^}]*backdrop-filter:\s*blur[^}]*\}/g) ?? [];
  assert.ok(blurs.length >= 1);
  for (const rule of blurs) assert.match(rule, /\.br-glass-bar/, rule.slice(0, 80));
  // Menus and dialogs paint the opaque elevated surface.
  assert.match(styles, /\.menu-popover, \.lc-menu, \.dropdown-menu\s*\{[^}]*background:\s*var\(--bg-elevated\)/);
  assert.match(styles, /\.modal-dialog-content, \.new-task-content\s*\{[^}]*background:\s*var\(--bg-elevated\)/);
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
  assert.match(styles, /grid-template-columns:\s*var\(--sidebar-w\) minmax\(0,\s*1fr\)/);
  const mainStart = styles.indexOf('.shell-main { grid-area: main;');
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
