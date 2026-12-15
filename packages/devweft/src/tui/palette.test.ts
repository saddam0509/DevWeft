// TUI brand palette parity (R-G01 brand-design-system, DW-003/DW-021;
// ADR-020/041 decision 7): every renderer tone projects the canonical
// `brand.tokens.json` role, NO_COLOR emits no colour props (hence no
// ANSI colour), statuses stay glyph+word, and the header wordmark is
// plain text. Pure model + palette constants — no Ink render needed
// for the parity assertions; the frame-level NO_COLOR check uses the
// pure frame builder the renderer paints verbatim.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TUI_PALETTE, TUI_THEME_PROPS } from './app.ts';
import {
  createTuiModel,
  cycleTheme,
  frameRows,
  headerLine,
  rowText,
  setNoColor,
  statusDot,
  statusSegs,
  statusWord,
} from './model.ts';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const canonical = JSON.parse(
  readFileSync(join(repoRoot, 'brand.tokens.json'), 'utf8'),
) as {
  themes: {
    dark: { link: string; textSecondary: string; textPrimary: string; textMuted: string; canvas: string };
    light: { link: string; textSecondary: string; textPrimary: string; textMuted: string; canvas: string };
  };
  status: {
    running: { dark: string; light: string };
    verified: { dark: string; light: string };
    review: { dark: string; light: string };
    waiting: { dark: string; light: string };
    failed: { dark: string; light: string };
    idle: { dark: string; light: string };
  };
};

const TONES = ['accent', 'key', 'done', 'running', 'failed', 'review', 'idle', 'label', 'name', 'dim', 'warn', 'plain'] as const;

test('dark palette tones project the canonical dark roles', () => {
  const dark = TUI_PALETTE.dark;
  const d = canonical.themes.dark;
  const s = canonical.status;
  assert.equal(dark.accent, d.link);
  assert.equal(dark.wordmark, '#3B82F6');
  assert.equal(dark.key, d.link);
  assert.equal(dark.done, s.verified.dark);
  assert.equal(dark.running, s.running.dark);
  assert.equal(dark.failed, s.failed.dark);
  assert.equal(dark.review, s.review.dark);
  assert.equal(dark.warn, s.waiting.dark);
  assert.equal(dark.idle, s.idle.dark);
  assert.equal(dark.label, d.textSecondary);
  assert.equal(dark.name, d.textPrimary);
  assert.equal(dark.dim, d.textMuted);
  assert.equal(dark.plain, d.textPrimary);
});

test('light palette tones project the canonical light roles', () => {
  const light = TUI_PALETTE.light;
  const l = canonical.themes.light;
  const s = canonical.status;
  assert.equal(light.accent, l.link);
  assert.equal(light.wordmark, l.link);
  assert.equal(light.key, l.link);
  assert.equal(light.done, s.verified.light);
  assert.equal(light.running, s.running.light);
  assert.equal(light.failed, s.failed.light);
  assert.equal(light.review, s.review.light);
  assert.equal(light.warn, s.waiting.light);
  assert.equal(light.idle, s.idle.light);
  assert.equal(light.label, l.textSecondary);
  assert.equal(light.name, l.textPrimary);
  assert.equal(light.dim, l.textMuted);
  assert.equal(light.plain, l.textPrimary);
});

test('high-contrast palette keeps white-on-black behaviour', () => {
  for (const tone of TONES) {
    assert.equal(TUI_PALETTE['high-contrast'][tone], 'white', tone);
  }
  assert.deepEqual(TUI_THEME_PROPS('high-contrast', false), { color: 'white', backgroundColor: 'black' });
});

test('theme props project canvas backgrounds; NO_COLOR emits nothing', () => {
  assert.deepEqual(TUI_THEME_PROPS('dark', false), {
    color: canonical.themes.dark.textPrimary,
    backgroundColor: canonical.themes.dark.canvas,
  });
  assert.deepEqual(TUI_THEME_PROPS('light', false), {
    color: canonical.themes.light.textPrimary,
    backgroundColor: canonical.themes.light.canvas,
  });
  for (const theme of ['dark', 'light', 'high-contrast'] as const) {
    assert.deepEqual(TUI_THEME_PROPS(theme, true), {}, `${theme} NO_COLOR props empty`);
  }
});

test('NO_COLOR frame carries no colour-bearing segments (scenario: NO_COLOR renders without colour)', () => {
  const state = setNoColor(createTuiModel(), true);
  const rows = frameRows(state, 120, 30, 0);
  const text = rows.map(rowText).join('\n');
  // The pure frame is plain text by construction; the renderer adds
  // colour only when `noColor` is false (themeProps returns {} above).
  // Glyph+word status remains legible in the plain frame.
  assert.doesNotMatch(text, /\x1b\[/);
  // Header brand is the wordmark (review C: `◆ DevWeft` below 140 cols,
  // `◆ DevWeft / Mission Control` at ≥140); at 120 cols the short form leads.
  assert.match(text, /◆ DevWeft/);
});

test('statuses stay glyph plus word in every theme (scenario: Status survives no-colour)', () => {
  for (const status of ['running', 'ready', 'done', 'review', 'waiting', 'failed', 'idle', 'unknown']) {
    const segs = statusSegs(status);
    assert.equal(segs.length, 2, status);
    assert.equal(segs[0]?.text, `${statusDot(status)} `, `${status} glyph`);
    assert.equal(segs[1]?.text, statusWord(status), `${status} word`);
    assert.equal(segs[0]?.tone, segs[1]?.tone, `${status} tone pair`);
  }
});

test('theme cycles dark -> light -> high-contrast (scenario: Theme cycles on t)', () => {
  let state = createTuiModel();
  assert.equal(state.theme, 'dark');
  state = cycleTheme(state);
  assert.equal(state.theme, 'light');
  state = cycleTheme(state);
  assert.equal(state.theme, 'high-contrast');
  state = cycleTheme(state);
  assert.equal(state.theme, 'dark');
});

test('header shows the DevWeft text wordmark with no image dependency', () => {
  const line = headerLine(createTuiModel(), 0);
  // Spaced letters are the existing text wordmark treatment.
  assert.match(line, /◆ DevWeft \/ Mission Control/);
  assert.doesNotMatch(line, /\.(png|svg|ico)\b/i);
});
