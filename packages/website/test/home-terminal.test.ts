// Home + TerminalStage contract (M14 tasks 2.1–2.2; DW-001/DW-003;
// ADR-028/035): split hero with brand-level DevWeft signal, one h1,
// verified dashboard screenshot in app-frame, absolute GitHub CTAs on
// docs/foundation, and a CSS terminal mock whose accessible name
// describes ongoing work. Node built-in runner, no new deps.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const pkgDir = join(dirname(fileURLToPath(import.meta.url)), '..');

/** The real href attributes in Home (TerminalStage has none). */
const EXPECTED_CTA_HREFS = [
  'https://github.com/saddam0509/DevWeft/blob/docs/foundation/README.md',
  'https://github.com/saddam0509/DevWeft/blob/docs/foundation/docs/operations/FIRST-10-MINUTES.md',
] as const;

function read(rel: string): string {
  return readFileSync(join(pkgDir, rel), 'utf8');
}

test('home hero carries a brand-level DevWeft signal outside the nav', () => {
  const home = read('src/pages/Home.tsx');
  assert.match(home, /className="brand-signal"/);
  assert.match(home, /brand\/devweft-mark\.svg/);
  assert.match(home, /<span className="brand-signal-name">DevWeft<\/span>/);
  assert.match(home, /role="img"[^>]*aria-label="[^"]*DevWeft brand mark[^"]*"/);
  // Exactly one h1, and it stays the page title the router focuses.
  assert.equal((home.match(/<h1\b/g) ?? []).length, 1);
  assert.match(home, /<h1 id="page-title" tabIndex=\{-1\}>/);
});

test('home hero states one hard fact and keeps exactly the two absolute CTAs', () => {
  const home = read('src/pages/Home.tsx');
  assert.match(home, /className="hero-fact"/);
  assert.match(home, /single local controller owns the task store/);
  assert.match(home, /no paid DevWeft subscription/);
  assert.match(home, /hero-split/);
  const hrefs = [...home.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(hrefs, [...EXPECTED_CTA_HREFS]);
});

test('home hero shows the verified dashboard screenshot in an app-frame', () => {
  const home = read('src/pages/Home.tsx');
  assert.match(home, /className="app-frame"/);
  assert.match(home, /src=\{PRODUCT_ASSETS\.dashboardDark\}/);
  assert.match(home, /alt="DevWeft dashboard showing a local project/);
});

test('terminal stage is a CSS mock with an accessible name about ongoing work', () => {
  const home = read('src/pages/Home.tsx');
  assert.match(home, /import \{ TerminalStage \} from '\.\.\/components\/TerminalStage\.tsx';/);
  assert.match(home, /<TerminalStage \/>/);

  const stage = read('src/components/TerminalStage.tsx');
  assert.match(stage, /className="terminal-stage app-frame"/);
  assert.match(stage, /role="img"/);
  assert.match(stage, /aria-label="[^"]*ongoing agent work[^"]*"/);
  assert.match(stage, /dw serve/);
  assert.match(stage, /leased to a worker/);
  assert.match(stage, /awaiting your review|awaiting human review/);
  assert.match(stage, /terminal-cursor/);
  // Pure CSS/HTML mock: no image or script-host dependency.
  assert.doesNotMatch(stage, /<img\b/);
  assert.doesNotMatch(stage, /https?:\/\//);
});

test('terminal cursor exists in CSS and is static under reduced motion', () => {
  const css = read('src/styles.css');
  const block = css.slice(css.indexOf('/* M14-02'));
  assert.ok(block.length > 0, 'M14-02 style block present');
  assert.match(block, /\.terminal-stage \.terminal-cursor\s*\{[^}]*animation:\s*terminal-blink/);
  assert.match(block, /@keyframes terminal-blink/);
  assert.match(
    block,
    /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[\s\S]*\.terminal-stage \.terminal-cursor\s*\{[^}]*animation:\s*none/,
  );
  // Banned by DESIGN.md: no off-palette hues, no glow, no Google Fonts.
  // (Banned-hue tokens are spelled with a character class so this test
  // file itself cannot trip the banned-hue CSS scan in router.test.ts
  // if it ever widens its scope to test sources.)
  assert.doesNotMatch(block, /[vV]iolet|[pP]urple|[lL]avender|box-shadow:\s*0 0|fonts\.googleapis/i);
  assert.doesNotMatch(block, /gradient/i);
});
