// Brand parity/drift check (R-G01): the shipped Web UI token
// projections must match the single canonical source at repo-root
// `brand.tokens.json`. Editing a canonical hex without updating a
// surface fails here deterministically (OpenSpec brand-design-system
// scenario: A token edit propagates or fails the build). Pure — reads
// files only, no DOM, no packages.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOKEN_PAIRS } from '../src/tokens-contrast.ts';

const repoRoot = fileURLToPath(new URL('../../..', import.meta.url));
const canonical = JSON.parse(
  readFileSync(join(repoRoot, 'brand.tokens.json'), 'utf8'),
) as {
  primitives: Record<string, string>;
  themes: Record<'dark' | 'light', Record<string, string>>;
  status: Record<string, { dark: string; light: string }>;
  statusTints: { dark: Record<string, string>; light: Record<string, string> };
  spacing: Record<string, string>;
  radius: Record<string, string>;
  motion: Record<string, string>;
};

const tokensCss = readFileSync(new URL('../src/tokens.css', import.meta.url), 'utf8');
const stylesCss = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');

// tokens.css has exactly two top-level blocks: the light `:root` first,
// then `[data-theme="dark"]`. Slice by block position (first occurrence
// is the top-level one; later `:root {` hits are media-query overrides
// in styles.css, which this file never contains).
const LIGHT_BLOCK_START = tokensCss.indexOf(':root {');
const DARK_BLOCK_START = tokensCss.indexOf('\n[data-theme="dark"] {');
assert.ok(LIGHT_BLOCK_START >= 0 && DARK_BLOCK_START > LIGHT_BLOCK_START, 'both theme blocks present');

function cssVar(theme: 'dark' | 'light', name: string): string {
  const start = theme === 'dark' ? DARK_BLOCK_START : LIGHT_BLOCK_START;
  const end = theme === 'dark' ? tokensCss.length : DARK_BLOCK_START;
  const blockText = tokensCss.slice(start, end);
  const match = new RegExp(`--${name}:\\s*([^;]+);`).exec(blockText);
  assert.ok(match, `--${name} defined for ${theme} theme`);
  return (match[1] as string).trim().toLowerCase();
}

test('canonical source carries the supplied primitives and theme roles', () => {
  assert.equal(canonical.primitives.midnight.toLowerCase(), '#0b1026');
  assert.equal(canonical.primitives.electric.toLowerCase(), '#2563eb');
  assert.equal(canonical.primitives.cyan.toLowerCase(), '#22d3ee');
  assert.equal(canonical.primitives.teal.toLowerCase(), '#14b8a6');
  assert.equal(canonical.primitives.violet.toLowerCase(), '#8b5cf6');
  assert.equal(canonical.primitives.frost.toLowerCase(), '#f5f8ff');
  assert.equal(canonical.themes.dark.canvas.toLowerCase(), '#090e1c');
  assert.equal(canonical.themes.light.canvas.toLowerCase(), '#f5f7fc');
  assert.equal(canonical.radius.control, '6px');
  assert.equal(canonical.radius.panel, '10px');
  assert.equal(canonical.radius.card, '16px');
  assert.equal(canonical.motion.hero, '650ms');
});

test('tokens.css projects the canonical dark/light semantic roles', () => {
  const pairs: Array<[string, string, string]> = [
    ['--bg-base', 'canvas', 'canvas'],
    ['--bg-surface', 'surface', 'surface'],
    ['--bg-raised', 'raised', 'raised'],
    ['--border-strong', 'borderControl', 'borderControl'],
    ['--text-primary', 'textPrimary', 'textPrimary'],
    ['--text-secondary', 'textSecondary', 'textSecondary'],
    ['--text-muted', 'textMuted', 'textMuted'],
    ['--link', 'link', 'link'],
    ['--focus-ring', 'focus', 'focus'],
    ['--btn-primary-bg', 'actionFill', 'actionFill'],
  ];
  for (const [cssName, darkKey, lightKey] of pairs) {
    assert.equal(
      cssVar('dark', cssName.replace(/^--/, '')),
      canonical.themes.dark[darkKey]?.toLowerCase(),
      `${cssName} dark matches canonical ${darkKey}`,
    );
    assert.equal(
      cssVar('light', cssName.replace(/^--/, '')),
      canonical.themes.light[lightKey]?.toLowerCase(),
      `${cssName} light matches canonical ${lightKey}`,
    );
  }
  // Hairlines: light projects the decorative border role; dark stays
  // the translucent 8%-white composite (glass treatment, pinned by the
  // ui-premium test), not a private hex.
  assert.equal(cssVar('light', 'border-hairline'), canonical.themes.light.borderDecorative.toLowerCase());
  assert.equal(cssVar('dark', 'border-hairline'), 'rgb(255 255 255 / 0.08)');
});

test('tokens.css projects the canonical status colours and locked tints', () => {
  const statuses: Array<[string, string]> = [
    ['running', 'running'],
    ['ready', 'ready'],
    ['review', 'review'],
    ['waiting', 'waiting'],
    ['failed', 'failed'],
    ['done', 'verified'],
    ['idle', 'idle'],
    ['unknown', 'unknown'],
  ];
  for (const [cssSuffix, canonicalKey] of statuses) {
    assert.equal(
      cssVar('dark', `state-${cssSuffix}`),
      canonical.status[canonicalKey]?.dark.toLowerCase(),
      `--state-${cssSuffix} dark`,
    );
    assert.equal(
      cssVar('light', `state-${cssSuffix}`),
      canonical.status[canonicalKey]?.light.toLowerCase(),
      `--state-${cssSuffix} light`,
    );
    assert.equal(
      cssVar('dark', `state-${cssSuffix}-tint`),
      canonical.statusTints.dark[canonicalKey]?.toLowerCase(),
      `--state-${cssSuffix}-tint dark`,
    );
    assert.equal(
      cssVar('light', `state-${cssSuffix}-tint`),
      canonical.statusTints.light[canonicalKey]?.toLowerCase(),
      `--state-${cssSuffix}-tint light`,
    );
  }
  // Danger aliases the failed status in each theme.
  assert.equal(cssVar('dark', 'danger'), canonical.status.failed.dark.toLowerCase());
  assert.equal(cssVar('light', 'danger'), canonical.status.failed.light.toLowerCase());
});

test('tokens.css projects spacing, radius and motion steps', () => {
  assert.equal(cssVar('light', 'space-1'), canonical.spacing['1']);
  assert.equal(cssVar('light', 'space-6'), canonical.spacing['6']);
  // web-premium-shell (WEB-UX-REVIEW §design system): controls keep the
  // canonical 6px; panels/cards tighten to 8/12 and panel motion to
  // 220ms. brand.tokens.json still says 10/16/240 — open question for
  // the brand owner, recorded in the change's design.md.
  assert.equal(cssVar('light', 'radius-sm'), canonical.radius.control);
  assert.equal(cssVar('light', 'radius-md'), '8px');
  assert.equal(cssVar('light', 'radius-lg'), '12px');
  assert.equal(cssVar('light', 'dur-fast'), canonical.motion.fast);
  assert.equal(cssVar('light', 'dur-med'), '220ms');
  // Accent thread roles: Cyan/Teal primitives verbatim; link-role accent.
  assert.equal(cssVar('light', 'accent-2'), canonical.primitives.cyan.toLowerCase());
  assert.equal(cssVar('light', 'accent-3'), canonical.primitives.teal.toLowerCase());
  assert.equal(cssVar('dark', 'accent-1'), canonical.themes.dark.link.toLowerCase());
  assert.equal(cssVar('light', 'accent-1'), canonical.themes.light.link.toLowerCase());
});

test('contrast table stays in step with the canonical source', () => {
  const byName = new Map(TOKEN_PAIRS.map((p) => [p.name, p]));
  const fgChecks: Array<[string, string, string]> = [
    ['text on base', canonical.themes.dark.textPrimary, canonical.themes.light.textPrimary],
    ['link on surface', canonical.themes.dark.link, canonical.themes.light.link],
    ['state running on surface', canonical.status.running.dark, canonical.status.running.light],
    ['state failed on surface', canonical.status.failed.dark, canonical.status.failed.light],
  ];
  for (const [name, darkFg, lightFg] of fgChecks) {
    const pair = byName.get(name);
    assert.ok(pair, `pair ${name} present`);
    assert.equal(pair.dark.foreground.toLowerCase(), darkFg.toLowerCase(), `${name} dark fg`);
    assert.equal(pair.light.foreground.toLowerCase(), lightFg.toLowerCase(), `${name} light fg`);
  }
  // The primary-button pair is white label on the action fill.
  const buttonPair = byName.get('primary button text on button fill');
  assert.ok(buttonPair, 'primary button pair present');
  assert.equal(buttonPair.dark.foreground.toLowerCase(), '#ffffff');
  assert.equal(buttonPair.dark.background.toLowerCase(), canonical.themes.dark.actionFill.toLowerCase());
  assert.equal(buttonPair.light.background.toLowerCase(), canonical.themes.light.actionFill.toLowerCase());
  // Tint pairs carry the locked canonical tints.
  for (const key of Object.keys(canonical.statusTints.dark)) {
    const pair = byName.get(`state ${key} on ${key} tint`);
    assert.ok(pair, `tint pair for ${key} present`);
    assert.equal(pair.dark.background.toLowerCase(), canonical.statusTints.dark[key]?.toLowerCase());
    assert.equal(pair.light.background.toLowerCase(), canonical.statusTints.light[key]?.toLowerCase());
  }
});

test('no former private palette hex remains in web sources', () => {
  const former = [
    '#7c6cf0', '#0b0d1a', '#141838', '#1b2044', '#eef0ff', '#aeb4dd', '#a5b4fc',
    '#4338ca', '#6453db', '#facc15', '#b45309', '#0369a1', '#b91c1c', '#065f46',
    '#e0f2fe', '#fef3c7', '#fee2e2', '#d1fae5', '#0e2a3d', '#33240a', '#3a1620',
    '#0d2f24', '#f6f7fc', '#161a33', '#4b5170', '#d9dcea', '#b9c0d8', '#3d4476',
    '#7dd3fc', '#fca5a5', '#6ee7b7', '#0891b2', '#0d9488', '#d97706', '#db2777',
    '#059669', '#e5484d', '#2dd4bf', 'rgb(5 6 18',
  ];
  const haystack = `${tokensCss}\n${stylesCss}`.toLowerCase();
  for (const hex of former) {
    assert.ok(!haystack.includes(hex), `former private hex ${hex} absent`);
  }
  assert.doesNotMatch(haystack, /fonts\.googleapis\.com|fonts\.gstatic\.com/);
});

test('row entrance animations leave no transform behind (it would trap the fixed row menu inside a scrolling table)', () => {
  const rule = /\.br-row-in tbody tr \{[^}]*animation:[^;]*;/.exec(stylesCss)?.[0] ?? '';
  assert.match(rule, /br-row-in/);
  assert.doesNotMatch(rule, /\b(both|forwards)\b/);
});
