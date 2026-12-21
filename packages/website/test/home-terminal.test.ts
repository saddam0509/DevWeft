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

/** The real href attributes in the Hero (TerminalStage has none).
 *  R-J05c story home: the secondary CTA scrolls to #see-it (the hash
 *  router owns `#/` routes, so the click handler prevents the hash
 *  change and scrolls instead). */
const EXPECTED_CTA_HREFS = [
  'https://github.com/saddam0509/DevWeft/blob/docs/foundation/README.md',
  '#see-it',
] as const;

/** R-J05c: Home composes Hero + chapter components; hero markup lives
 *  in Hero.tsx and the terminal in the see-it chapter. */
function heroSrc(): string { return read('src/components/Hero.tsx'); }
function seeItSrc(): string { return read('src/components/chapters/SeeItWork.tsx'); }

function read(rel: string): string {
  return readFileSync(join(pkgDir, rel), 'utf8');
}

test('home hero carries the header wordmark signal without duplicating it (R-J01 review)', () => {
  const home = heroSrc();
  // Architect correction 3: the hero does NOT repeat the DevWeft wordmark;
  // the header carries the brand on dark. Correction 4: the original PNG
  // inset lives on the Open source page, not in the hero.
  assert.doesNotMatch(home, /className="brand-signal/);
  assert.doesNotMatch(home, /className="logo-inset/);
  assert.doesNotMatch(home, /DevWeft%20Logo\.png/);
  // R-J01 (§02): dark surfaces use a text wordmark; the former pine/ochre
  // mark SVG is retired from header and hero (owner replacement pending).
  assert.doesNotMatch(home, /brand\/devweft-mark\.svg/);
  // Exactly one h1 in the composed home, and it stays the page title
  // the router focuses (R-J05c: the h1 lives in the Hero component).
  const composed = heroSrc() + read('src/components/chapters/Problem.tsx') + read('src/components/chapters/Why.tsx') + read('src/components/chapters/Idea.tsx') + read('src/components/chapters/SeeItWork.tsx') + read('src/components/chapters/Students.tsx') + read('src/components/chapters/Professionals.tsx') + read('src/components/chapters/Trust.tsx') + read('src/components/chapters/Start.tsx');
  assert.equal((composed.match(/<h1\b/g) ?? []).length, 1);
  assert.match(home, /<h1 id="page-title" tabIndex=\{-1\}>/);
  assert.match(home, /One workflow\. Many agents\.<br \/>\s*<span className="accent">You stay in control\./);
});

test('home hero states one hard fact and keeps exactly the two CTAs', () => {
  const home = heroSrc();
  assert.match(home, /className="hero-fact"/);
  assert.match(home, /single local controller owns the task store/);
  assert.match(home, /no paid DevWeft subscription/);
  assert.match(home, /hero hero-center wrap/);
  assert.doesNotMatch(home, /hero-split/);
  assert.match(home, /Captured\s+from the current build/);
  assert.match(home, /captured from the current build/i);
  const hrefs = [...home.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(hrefs, [...EXPECTED_CTA_HREFS]);
});

test('home hero follows the brand guide: eyebrow, accent line, flow panel, screenshot below (R-J03, updated R-J05c)', () => {
  const home = heroSrc();
  const idea = read('src/components/chapters/Idea.tsx');
  assert.match(home, /className="eyebrow">Open source · free to start</);
  assert.match(home, /One workflow\. Many agents\.<br \/>\s*<span className="accent">You stay in control\.<\/span>/);
  // R-J05c: the goal→plan→execute→verify flow now lives in the Idea
  // chapter (chapter 3), after the problem and why chapters.
  const order = ['Goal', 'Plan', 'Execute', 'Verify'].map((n) => idea.indexOf(`<strong>${n}</strong>`));
  assert.ok(order.every((i, k) => i > 0 && (k === 0 || i > order[k - 1])), `flow order ${order}`);
  assert.match(idea, /<ol className="flow"/);
  for (const role of ['Owner', 'Architect', 'Workers', 'Review']) assert.match(idea, new RegExp(`<small>${role}</small>`));
  // The screenshot sits in the hero recording slot, after the CTAs.
  assert.ok(home.indexOf('hero-recording-slot') > home.indexOf('Watch it build'));
  const css = read('src/styles.css');
  assert.match(css, /\.hero-center[^{]*\{[^}]*text-align:\s*center/);
  assert.match(css, /radial-gradient\(/);
  const nav = read('src/components/Nav.tsx');
  assert.match(nav, /<BrandIcon\b/);
  assert.match(nav, /<Wordmark\s*\/>/);
  assert.doesNotMatch(css, /\.nav-links a \{[^}]*font-family: var\(--font-mono\)/);
});

test('home hero shows the current-build dashboard screenshot in an app-frame', () => {
  const home = heroSrc();
  const seeIt = seeItSrc();
  // R-J05c: hero recording slot (verified capture until media lands)…
  assert.match(home, /className="app-frame hero-recording-slot"/);
  assert.match(home, /src=\{PRODUCT_ASSETS\.dashboardDark\}/);
  assert.match(home, /alt="DevWeft Overview of a seeded demo project: 10 of 42 tasks verified, 4 running, 5 awaiting review, with blocked, failed and cancelled tasks listed below"/);
  // …and the M15-02 chrome frame in the see-it chapter.
  assert.match(seeIt, /className="app-frame home-app-frame"/);
  assert.match(seeIt, /src=\{PRODUCT_ASSETS\.dashboardDark\}/);
  assert.match(seeIt, /alt="DevWeft Overview of a seeded demo project: 10 of 42 tasks verified, 4 running, 5 awaiting review, with blocked, failed and cancelled tasks listed below"/);
});

test('terminal stage is a CSS mock with an accessible name about ongoing work', () => {
  const home = seeItSrc();
  assert.match(home, /import \{ TerminalStage \} from '\.\.\/TerminalStage\.tsx';/);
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

test('terminal stage progressively reveals serve, lease, status and human merge', () => {
  const stage = read('src/components/TerminalStage.tsx');
  assert.match(stage, /data-terminal-stage/);
  assert.match(stage, /data-motion="progressive"/);
  // Each educational step carries a stable id and a --terminal-step
  // custom property the CSS stagger consumes. The line ids are
  // literal data attributes; the step list derives its id from the
  // same TERMINAL_LINES entry via data-terminal-step={line.id}.
  for (const id of ['serve', 'lease', 'status', 'human-merge']) {
    assert.match(stage, new RegExp(`id: '${id}'`), id);
    assert.match(stage, new RegExp(`data-terminal-step={line.id}`), id);
  }
  assert.match(stage, /data-terminal-line=\{line\.id\}/);
  assert.equal((stage.match(/--terminal-step/g) ?? []).length >= 2, true);
  // Order is the vision sequence, not a shuffled mock: the TERMINAL_LINES
  // entries appear serve, lease, status, human-merge in source order.
  const ids = ['serve', 'lease', 'status', 'human-merge'];
  let last = -1;
  for (const id of ids) {
    const at = stage.indexOf(`id: '${id}'`);
    assert.ok(at > last, `${id} in sequence`);
    last = at;
  }
});

test('terminal CSS staggers lines when motion is allowed and shows all static under reduced motion', () => {
  const css = read('src/styles.css');
  const block = css.slice(css.indexOf('/* M15-02 terminal+home */'), css.indexOf('/* R-J03'));
  assert.ok(block.length > 0, 'M15-02 block present');
  assert.match(block, /\.terminal-stage\[data-motion="progressive"\] \.terminal-line\s*\{[^}]*animation:/);
  assert.match(block, /@keyframes terminal-line-in/);
  assert.match(block, /--terminal-step/);
  // Reduced-motion path: every line forced visible, animation off.
  assert.match(
    block,
    /@media \(prefers-reduced-motion: reduce\) \{[\s\S]*\.terminal-stage\[data-motion="progressive"\] \.terminal-line,[\s\S]*animation: none;[\s\S]*opacity: 1;/,
  );
  // No third-party media host can creep into the mock.
  assert.doesNotMatch(block, /https?:\/\//);
  assert.doesNotMatch(block, /gradient/i);
});

test('home app-frame chrome has a muted status strip without invented social proof', () => {
  const home = heroSrc() + seeItSrc();
  assert.match(home, /className="app-frame home-app-frame"/);
  assert.match(home, /className="app-frame-bar"/);
  assert.match(home, /app-frame-status/);
  assert.match(home, /local · loopback/);
  // The real screenshot and its alt text survive the chrome addition.
  assert.match(home, /src=\{PRODUCT_ASSETS\.dashboardDark\}/);
  assert.match(home, /alt="DevWeft Overview of a seeded demo project: 10 of 42 tasks verified, 4 running, 5 awaiting review, with blocked, failed and cancelled tasks listed below"/);
  // Strip comments first (the header notes the ban in prose).
  const strip = home.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(strip, /testimonial/i);
  assert.doesNotMatch(strip, /star rating|★★|⭐/i);
  assert.doesNotMatch(strip, /customer logo/i);
});

test('placeholder panel CSS is gone from the stylesheet', () => {
  const css = read('src/styles.css');
  // Spelled via concatenation so this file itself cannot trip the
  // package-wide absence scan the hygiene task prescribes.
  const panelClass = 'placeholder' + '-panel';
  assert.doesNotMatch(css, new RegExp(panelClass));
  assert.doesNotMatch(css, new RegExp('Placeholder pages ' + 'for routes'));
});

test('terminal cursor exists in CSS and is static under reduced motion', () => {
  const css = read('src/styles.css');
  const block = css.slice(css.indexOf('/* M14-02'), css.indexOf('/* R-J03'));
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
