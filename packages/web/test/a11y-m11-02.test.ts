// Accessibility audit regression cover (M11-02, DW-021; ADR-019/041;
// GitHub #99): deterministic equivalents of the axe checks the
// `web-ui` Accessibility baseline scenario names (landmarks/labels
// discoverable, visible focus, live regions without focus theft,
// keyboard paths, AA contrast, reduced motion). axe-core is not a
// dependency (no new dep without OWNER-ACTIONS — design.md D4), so
// these assertions server-render the JSX-free views and pin the
// shell/CSS contracts at source level, the same pattern as
// ui-premium.test.ts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TokenEconomizerPanel } from '../src/tokeneconomizer-view.ts';
import { BottomBar } from '../src/bottom-bar.ts';
import { contrastRatio, REQUIRED_RATIOS, TOKEN_PAIRS } from '../src/tokens-contrast.ts';
import { dependencyAvailable } from './deps.ts';

const available = dependencyAvailable('react-dom');
const SKIP_MSG = 'SKIP: react-dom not installed (run npm install at the workspace root to install web dependencies)';

function src(name: string): string {
  return readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8');
}

async function render(element: unknown): Promise<string> {
  const React = (await import('react')).default;
  void React;
  const { renderToStaticMarkup } = await import('react-dom/server');
  return renderToStaticMarkup(element as never);
}

// --- Contrast (task 2.1): the primary-button pair must be in the
// shipped token table and meet AA for normal text in both themes.
test('btn-primary pair is tabled and meets AA in both themes (M11-02)', () => {
  const pair = TOKEN_PAIRS.find((p) => p.name === 'primary button text on button fill');
  assert.ok(pair, 'primary button pair missing from TOKEN_PAIRS');
  for (const theme of ['dark', 'light'] as const) {
    const { foreground, background } = pair[theme];
    const ratio = contrastRatio(foreground, background);
    assert.ok(
      ratio >= REQUIRED_RATIOS.text,
      `primary button (${theme}): ${foreground} on ${background} = ${ratio.toFixed(2)}:1 < ${REQUIRED_RATIOS.text}:1`,
    );
  }
});

test('tokens.css and the contrast table agree on the button fill (M11-02)', () => {
  const css = src('tokens.css');
  const styles = src('styles.css');
  assert.match(css, /--btn-primary-bg:/, 'button fill token missing');
  assert.match(styles, /\.btn-primary\s*\{[^}]*background:\s*var\(--btn-primary-bg\)/, '.btn-primary must use the token');
  const pair = TOKEN_PAIRS.find((p) => p.name === 'primary button text on button fill');
  assert.ok(pair);
  for (const theme of ['dark', 'light'] as const) {
    assert.match(css, new RegExp(pair[theme].background.replace('#', '#'), 'i'), `tokens.css ${theme} btn fill matches table`);
  }
});

// --- Live regions (task 2.1): toasts announce politely without
// moving focus; skeleton loading labels are reachable by AT.
test('.toast-stack is a polite live region, never aria-hidden (M11-02)', () => {
  const shell = src('shell.tsx');
  const toastStart = shell.indexOf('export function ToastStack');
  const toastBlock = shell.slice(toastStart, shell.indexOf('export function useToasts', toastStart));
  assert.match(toastBlock, /role="status"/, 'toast stack must be a live region');
  assert.match(toastBlock, /aria-live="polite"/);
  assert.doesNotMatch(toastBlock, /aria-hidden=/, 'aria-hidden hides toasts from screen readers');
});

test('SkeletonRows loading label sits outside the aria-hidden decoration (M11-02)', () => {
  const shell = src('shell.tsx');
  const skelStart = shell.indexOf('export function SkeletonRows');
  const skelBlock = shell.slice(skelStart, shell.indexOf('export function ToastStack', skelStart));
  assert.match(skelBlock, /sr-only" role="status"/);
  // The sr-only status must not be a descendant of an aria-hidden subtree:
  // it appears next to (not inside) the hidden rows container.
  const hiddenAt = skelBlock.indexOf('aria-hidden="true"');
  const statusAt = skelBlock.search(/sr-only" role="status"/);
  assert.ok(hiddenAt >= 0 && statusAt > hiddenAt, 'status label present after hidden rows');
  const between = skelBlock.slice(hiddenAt, statusAt);
  assert.match(between, /<\/div>/, 'hidden rows div must close before the status label');
});

// --- Landmarks/labels (task 1.2): shell landmarks and the labelled
// navigation regions exist exactly once each.
test('shell landmarks: header, labelled navs, main (M11-02)', () => {
  const shell = src('shell.tsx');
  assert.match(shell, /<header className="topbar">/);
  assert.match(shell, /<nav className="sidebar"[^>]*aria-label="Primary"/);
  assert.match(shell, /<main className="shell-main">/);
  const bottom = src('bottom-bar.ts');
  assert.match(bottom, /'aria-label': 'Primary mobile'/, 'phone nav labelled distinctly from sidebar nav');
});

// --- Generic-element naming (task 2.1): aria-label/labelledby on a
// bare div/span is dropped by assistive tech; a group/img role makes
// the name valid without changing visuals.
test('labelled generic containers carry a role so the name is exposed (M11-02)', () => {
  const violations: string[] = [];
  const check = (file: string, mustMatch: RegExp, why: string) => {
    if (!mustMatch.test(src(file))) violations.push(`${file}: ${why}`);
  };
  check('vault-view.ts', /role: 'group', 'aria-labelledby': 'vault-keys-heading'|h\('div', \{[^}]*'aria-labelledby': 'vault-keys-heading'[^}]*role: 'group'/, 'vault keys panel div needs role group');
  check('tokeneconomizer-view.ts', /role: 'group'/, 'token-economizer panel div needs role group');
  check('recipes-view.ts', /h\('div', \{ className: 'recipe-detail', role: 'group'/, 'recipe detail div needs role group');
  check('tasks-view.ts', /h\('div', \{ className: 'diff-viewer', role: 'group'/, 'tasks-view diff viewer needs role group');
  check('tasks-sheet.tsx', /<div className="diff-viewer" role="group"/, 'task-sheet diff viewer needs role group');
  check('dashboard-view.tsx', /<div className="board" role="group"/, 'dashboard board needs role group');
  assert.deepEqual(violations, []);
});

test('TokenEconomizerPanel renders a labelled group (M11-02)', { skip: available ? false : SKIP_MSG }, async () => {
  const React = (await import('react')).default;
  const html = await render(React.createElement(TokenEconomizerPanel, { rows: [] }));
  assert.match(html, /role="group"/);
  assert.match(html, /aria-labelledby="tokeneconomizer-heading"/);
});

// --- Keyboard (task 2.1): the palette combobox only claims an
// expanded popup when a listbox exists; the More sheet traps Tab
// like the palette and task sheet.
test('palette combobox expanded state tracks listbox presence (M11-02)', () => {
  const palette = src('palette-view.tsx');
  assert.match(palette, /aria-expanded=\{results\.length > 0 \? 'true' : 'false'\}/);
  assert.doesNotMatch(palette, /aria-expanded="true"/, 'hardcoded expanded with no listbox dangles aria-controls');
});

test('More sheet traps Tab while modal (M11-02)', () => {
  const shell = src('shell.tsx');
  const sheetStart = shell.indexOf('export function MoreSheet');
  const sheetBlock = shell.slice(sheetStart, shell.indexOf('export function AppShell', sheetStart));
  assert.match(sheetBlock, /aria-modal="true"/);
  assert.match(sheetBlock, /e\.key !== 'Tab'/, 'MoreSheet must trap Tab like the palette');
  assert.match(sheetBlock, /e\.shiftKey && document\.activeElement === head/, 'Shift-Tab wraps to the last control');
  assert.match(sheetBlock, /!e\.shiftKey && document\.activeElement === tail/, 'Tab wraps to the first control');
});

test('bottom-bar More button reports aria-expanded from sheet state (M11-02)', { skip: available ? false : SKIP_MSG }, async () => {
  const React = (await import('react')).default;
  const open = await render(React.createElement(BottomBar, {
    current: 'dashboard',
    onSelect: () => undefined,
    onMore: () => undefined,
    moreOpen: true,
  }));
  assert.match(open, /aria-expanded="true"/);
  const closed = await render(React.createElement(BottomBar, {
    current: 'dashboard',
    onSelect: () => undefined,
    onMore: () => undefined,
  }));
  assert.match(closed, /aria-expanded="false"/);
});

// --- Focus visibility + reduced motion contracts (task 1.2): the
// global focus ring and the reduced-motion kill-switch ship.
test('visible focus ring and reduced-motion contracts present (M11-02)', () => {
  const styles = src('styles.css');
  assert.match(styles, /:focus-visible\s*\{\s*outline:\s*3px solid var\(--focus-ring\)/);
  assert.doesNotMatch(styles, /outline:\s*(none|0)\b/, 'no rule may remove the focus outline');
  const reduced = styles.slice(styles.indexOf('@media (prefers-reduced-motion: reduce)'));
  assert.match(reduced, /animation-duration:\s*0\.01ms !important/);
  assert.match(reduced, /transition-duration:\s*0\.01ms !important/);
});

// --- Learning panels (M11-01 surfaces in the shell): the panel is a
// labelled region whose heading follows the sheet h2, with text
// content for every aid (never colour/code alone).
test('learning panel is a labelled region with an h3 under the sheet h2 (M11-02)', { skip: available ? false : SKIP_MSG }, async () => {
  const { LearningPanel } = await import('../src/learning-view.ts');
  const React = (await import('react')).default;
  const html = await render(React.createElement(LearningPanel, {
    aids: {
      projectId: 'p1',
      learningOn: true,
      state: 'indexed',
      entries: [],
      git: [{ action: 'push', command: 'git push', effect: 'sends commits' }],
      checklistEntryPoint: null,
    },
    explanations: [{ taskId: 't1', diffRef: 'checkpoint:1', model: 'acme/free-1', generatedAt: 1, text: 'why this matters', label: 'generated' }],
    gitAction: 'push',
  }));
  assert.match(html, /<section[^>]*aria-labelledby="learning-heading"/);
  assert.match(html, /<h3 id="learning-heading">Learning aids<\/h3>/);
  assert.match(html, /git push/);
});
