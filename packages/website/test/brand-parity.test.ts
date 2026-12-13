// Brand parity/drift check (R-G01): the shipped website CSS custom
// properties must match the single canonical source at repo-root
// `brand.tokens.json` (dark theme projection). Editing a canonical hex
// without updating the surface fails here deterministically. Also pins
// the unmodified original-logo copy. Pure — reads files only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const pkgDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = join(pkgDir, '..', '..');

function read(rel: string): string {
  return readFileSync(join(pkgDir, rel), 'utf8');
}

const canonical = JSON.parse(
  readFileSync(join(repoRoot, 'brand.tokens.json'), 'utf8'),
) as {
  primitives: Record<string, string>;
  themes: Record<'dark' | 'light', Record<string, string>>;
  radius: Record<string, string>;
  derivedActionStates: { electricHover: string; electricPressed: string };
};

const css = read('src/styles.css');
const design = read('docs/DESIGN.md');

function cssVar(name: string): string {
  const match = new RegExp(`--${name.replace(/-/g, '\\-')}:\\s*([^;]+);`).exec(css);
  assert.ok(match, `--${name} defined in styles.css`);
  return (match[1] as string).trim().toLowerCase();
}

test('site token projection matches the canonical dark theme', () => {
  const dark = canonical.themes.dark;
  assert.equal(cssVar('p-bg'), dark.canvas?.toLowerCase());
  assert.equal(cssVar('p-surface'), dark.surface?.toLowerCase());
  assert.equal(cssVar('p-ink'), dark.textPrimary?.toLowerCase());
  assert.equal(cssVar('p-muted'), dark.textMuted?.toLowerCase());
  assert.equal(cssVar('p-accent'), canonical.primitives.electric.toLowerCase());
  assert.equal(cssVar('p-accent-ink'), dark.actionForeground?.toLowerCase());
  assert.equal(cssVar('p-line'), dark.borderDecorative?.toLowerCase());
  assert.equal(cssVar('p-accent-hover'), canonical.derivedActionStates.electricHover.toLowerCase());
  assert.equal(cssVar('p-accent-pressed'), canonical.derivedActionStates.electricPressed.toLowerCase());
  assert.equal(cssVar('radius-control'), canonical.radius.control);
  assert.equal(cssVar('radius-frame'), canonical.radius.panel);
  assert.equal(cssVar('radius-card'), canonical.radius.card);
});

test('DESIGN.md locks the six primitives and both theme role sets', () => {
  // Hex case is insignificant (doc mixes canonical and projection case).
  const docLower = design.toLowerCase();
  for (const hex of Object.values(canonical.primitives)) {
    assert.ok(docLower.includes(hex.toLowerCase()), `primitive ${hex} in DESIGN.md`);
  }
  for (const theme of ['dark', 'light'] as const) {
    for (const hex of Object.values(canonical.themes[theme])) {
      assert.ok(docLower.includes(hex.toLowerCase()), `${theme} role ${hex} in DESIGN.md`);
    }
  }
  assert.doesNotMatch(design, /banned:\s*\**violet|no violet/i);
  assert.match(design, /fonts\.googleapis\.com/);
});

test('no former pine/ochre token hex remains in site sources', () => {
  const former = ['#0c1210', '#151c18', '#e8f0e9', '#8a9a8e', '#d9a441', '#2a3830', '#c79336', '#b8862f'];
  const haystack = `${css}\n${read('src/pages/Home.tsx')}`.toLowerCase();
  for (const hex of former) {
    assert.ok(!haystack.includes(hex), `former hex ${hex} absent`);
  }
  assert.doesNotMatch(haystack, /fonts\.googleapis\.com|fonts\.gstatic\.com/);
});

test('original logo copy is byte-identical to the repo original', () => {
  const digest = (buf: Buffer): string => createHash('sha256').update(buf).digest('hex');
  const original = readFileSync(join(repoRoot, 'DevWeft Logo.png'));
  const copyPath = join(pkgDir, 'public', 'DevWeft Logo.png');
  assert.ok(existsSync(copyPath), 'website public copy exists');
  const copy = readFileSync(copyPath);
  assert.equal(digest(copy), digest(original), 'copy digest equals original digest');
  assert.equal(
    digest(original),
    '39cbd985ba825e57b955b2dbb8aff48316f4527c07eba4b955753d4794020b1c',
    'original digest matches the recorded INTEGRITY.md value',
  );
});
