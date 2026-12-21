// M15 website-craft-polish integration contract (tasks 3.4/4.1;
// openspec/changes/website-craft-polish/specs/website/spec.md;
// DW-001/DW-003/DW-024; ADR-028/035; website-v2-story 1.1: Audiences
// split into ForStudents/ForProfessionals, Architecture/Providers/
// Platforms retired as routes with content kept on disk): the four
// craft-pass pages (HowItWorks, ForStudents, OpenSource,
// GetStarted) keep one idea per
// section, absolute GitHub CTAs, and no free-forever / testimonial /
// star strings; the production SPA routes never wire
// PlaceholderPage; the terminal, provider and platform surfaces
// satisfy their OpenSpec scenarios in whichever form the merge
// leaves them (progressive React today, interactive lanes once
// M15-02 lands). Source-level assertions only — `website:build`
// covers the bundle.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const pkgDir = join(dirname(fileURLToPath(import.meta.url)), '..');

function read(rel: string): string {
  return readFileSync(join(pkgDir, rel), 'utf8');
}

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

const README_URL = 'https://github.com/saddam0509/DevWeft/blob/docs/foundation/README.md';
const FIRST_10_URL =
  'https://github.com/saddam0509/DevWeft/blob/docs/foundation/docs/operations/FIRST-10-MINUTES.md';
const REPO_URL = 'https://github.com/saddam0509/DevWeft';

const CRAFT_PAGES = [
  'src/pages/HowItWorks.tsx',
  'src/pages/ForStudents.tsx',
  'src/pages/OpenSource.tsx',
  'src/pages/GetStarted.tsx',
] as const;

test('M15: no PlaceholderPage is wired into the router or any live page', () => {
  // Spec scenario "Placeholder module is absent from the package":
  // App/router must not import it, and no page module may reference
  // it. (M15-01 deletes the file itself; until then the file may
  // exist unused — this test pins the wiring, not the file.)
  for (const rel of ['src/App.tsx', 'src/router.tsx']) {
    assert.doesNotMatch(read(rel), /PlaceholderPage/, rel);
  }
  for (const file of walk(join(pkgDir, 'src')).filter((f) => f.endsWith('.tsx'))) {
    const text = readFileSync(file, 'utf8');
    if (file.endsWith('PlaceholderPage.tsx')) continue; // sibling task deletes it
    assert.doesNotMatch(text, /PlaceholderPage/, file);
  }
  // Every v2 hash route names its dedicated component (the retired
  // Audiences/Architecture/Providers/Platforms pages are kept on
  // disk but no longer routed — see foundation-v2.test.ts).
  const app = read('src/App.tsx');
  for (const component of ['Home', 'ProductTour', 'HowItWorks', 'ForStudents', 'ForProfessionals', 'SecurityAndHonesty', 'OpenSource', 'GetStarted']) {
    assert.match(app, new RegExp(`component:\\s*${component}\\b`), component);
  }
});

test('M15: craft pages carry no free-forever, testimonial or star strings', () => {
  // Strip comments first: page headers name the bans in prose.
  // Anchor `//` at line start so `https://` URLs survive.
  const strip = (rel: string) =>
    read(rel).replace(/^\s*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const rel of CRAFT_PAGES) {
    const src = strip(rel);
    assert.doesNotMatch(src, /free forever|forever free|guaranteed free|always free/i, rel);
    assert.doesNotMatch(src, /testimonial/i, rel);
    assert.doesNotMatch(src, /star rating|★★|⭐/i, rel);
    assert.doesNotMatch(src, /customer logo/i, rel);
  }
});

test('M15: craft pages keep absolute GitHub CTAs (internal hash links excepted)', () => {
  const strip = (rel: string) =>
    read(rel).replace(/^\s*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
  const expected: Record<string, string[]> = {
    'src/pages/HowItWorks.tsx': [README_URL],
    'src/pages/ForStudents.tsx': [FIRST_10_URL],
    'src/pages/OpenSource.tsx': [README_URL, FIRST_10_URL],
    'src/pages/GetStarted.tsx': [README_URL, FIRST_10_URL],
  };
  for (const [rel, urls] of Object.entries(expected)) {
    // Whitespace-normalised: JSX wraps long hrefs across lines.
    // Also catch data-driven hrefs (Audiences linkHref fields).
    const text = strip(rel).replace(/\s+/g, ' ');
    const hrefs = [
      ...text.matchAll(/href="([^"]+)"/g),
      ...text.matchAll(/linkHref:\s*'([^']+)'/g),
      ...text.matchAll(/linkHref:\s*"([^"]+)"/g),
    ].map((m) => m[1]!);
    for (const url of urls) {
      assert.ok(hrefs.includes(url), `${rel} links ${url} (has: ${hrefs.join(', ')})`);
    }
    for (const href of hrefs) {
      if (href.startsWith('#/')) continue; // in-site hash route
      assert.match(href, /^https:\/\/github\.com\/saddam0509\/DevWeft(?:\/|$)/, `${rel}: ${href}`);
    }
  }
  // OpenSource keeps the bare repository CTA as well.
  const oss = strip('src/pages/OpenSource.tsx');
  assert.ok([...oss.matchAll(/href="([^"]+)"/g)].map((m) => m[1]).includes(REPO_URL));
});

test('M15: HowItWorks progress strip mirrors the four chapter ids with real buttons', () => {
  const src = read('src/pages/HowItWorks.tsx');
  // Progress nav: labelled, one entry per chapter, real <button>s
  // (keyboard operable; plain `#step` hrefs would be parsed as
  // routes by the hash router).
  assert.match(src, /<nav className="how-progress" aria-label="Chapter progress">/);
  assert.match(src, /data-how-progress=/);
  assert.match(src, /<button\b[^>]*className="how-progress-link"/);
  assert.doesNotMatch(src, /href=\{`#\$\{step\.id\}`\}/);
  // Reduced-motion aware in-page jump helper.
  assert.match(src, /matchMedia\(['"]\(prefers-reduced-motion: reduce\)['"]\)/);
  assert.match(src, /scrollIntoView\(/);
  // Chapter copy still carries the M14 facts.
  assert.match(src, /awaiting-review/);
  assert.match(src, /protected branch/i);
});

test('M15: split audience pages keep the VISION lines (website-v2-story 1.1)', () => {
  // The retired /audiences rail split into dedicated pages; each
  // carries its VISION.md line verbatim and an absolute GitHub CTA.
  const students = read('src/pages/ForStudents.tsx');
  assert.match(students, /discover free models, learn by building, understand code and architecture,\s*control costs/);
  assert.match(students, /FIRST-10-MINUTES/);
  const professionals = read('src/pages/ForProfessionals.tsx');
  assert.match(professionals, /Reproducible requirements, independently assigned tasks, review and\s*evidence, safe Git integration/);
  assert.match(professionals, /README\.md/);
});

test('M15: OpenSource doctor note and GetStarted proof lines stay claim-scoped', () => {
  const oss = read('src/pages/OpenSource.tsx');
  assert.match(oss, /className="page-copy oss-doctor"/);
  assert.match(oss, /dw doctor/);
  assert.match(oss, /Apache-2\.0/);
  assert.match(oss, /No telemetry/);

  const gs = read('src/pages/GetStarted.tsx');
  // Every outlined step names the command that proves it.
  assert.equal((gs.match(/className="install-step-proof"/g) ?? []).length, 4);
  assert.match(gs, /data-get-started-step="install"/);
  assert.match(gs, /data-get-started-step="scratch-home"/);
  assert.match(gs, /data-get-started-step="doctor-serve"/);
  assert.match(gs, /data-get-started-step="first-task"/);
  assert.match(gs, /dw doctor/);
  assert.match(gs, /dw status/);
});

test('M15: terminal surface covers serve -> lease -> status -> human merge, static under reduced motion', () => {
  // Spec scenarios: progressive reveal when motion allowed,
  // full static sequence under reduced motion, vision-scoped copy.
  const stage = read('src/components/TerminalStage.tsx');
  const css = read('src/styles.css');
  for (const fragment of [/dw serve/, /leased to a worker/, /awaiting your review|awaiting human review/, /human approves the merge/]) {
    assert.match(stage, fragment, String(fragment));
  }
  assert.doesNotMatch(stage, /<img\b|https?:\/\//);
  // Progressive reveal (CSS stagger or tiny React index) lands with
  // M15-01 (task 2.1). Until it merges this tree ships the static
  // M14 mock, which already covers the reduced-motion scenario;
  // assert the mechanism only when present so the test does not
  // pin a sibling branch's unfinished work.
  const progressive =
    /terminal-line-reveal|data-motion=|aria-live/.test(stage + css) ||
    /@keyframes\s+terminal-line|animation-delay/.test(css);
  if (progressive) {
    assert.match(stage + css, /terminal-line/);
    assert.match(stage, /terminal-cursor/);
  }
  // Reduced-motion path: all lines visible at once, no staggered
  // animation — either the global kill-switch plus a static rule,
  // or an explicit data-motion/static branch in the component.
  const staticPath =
    /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[\s\S]{0,400}terminal|cursor\s*\{[^}]*animation:\s*none/.test(css) ||
    /prefers-reduced-motion/.test(stage);
  assert.ok(staticPath, 'terminal reduced-motion static path present');
  assert.match(stage, /terminal-cursor/);
});

test('M15: provider lanes and platform honesty scenarios hold in merged form', () => {
  // Spec scenario "Provider lane selection updates the explanation":
  // M15-02 adds aria-pressed lane buttons + aria-live detail panel.
  // Until it merges, the static lanes must still name all four
  // classes with the unknown-price rule and per-dispatch selection.
  // website-v2-story 1.1: provider/platform honesty now lives on
  // the security-and-honesty route (the old pages stay on disk,
  // unrouted). Lanes named, unknown-price rule, Windows L0 explicit.
  const security = read('src/pages/SecurityAndHonesty.tsx');
  for (const lane of ['free', 'subscription', 'metered', 'local']) {
    assert.match(security, new RegExp(lane, 'i'), lane);
  }
  assert.match(security, /unknown\s+price counts as paid/i);
  assert.match(security, /re-checked at every\s+dispatch/i);
  assert.doesNotMatch(security, /forever free|free forever|guaranteed free/i);

  // Spec scenario "Platforms state Windows honesty": all three OS
  // named, Windows L0 / reduced isolation explicit.
  for (const os of ['Linux', 'macOS', 'Windows']) {
    assert.match(security, new RegExp(os), os);
  }
  assert.match(security, /L0 only/);
  assert.match(security, /reduced isolation/i);
});

test('M15: appended M15-04 pages CSS uses locked tokens only', () => {
  const css = read('src/styles.css');
  const start = css.indexOf('/* M15-04 pages */');
  assert.ok(start >= 0, 'M15-04 pages block exists');
  const block = css.slice(start);
  for (const cls of ['how-progress', 'how-progress-link', 'audience-verb', 'audience-link', 'oss-doctor', 'install-step-proof']) {
    assert.match(block, new RegExp(`\\.${cls}\\b`), cls);
  }
  assert.match(block, /var\(--p-accent\)/);
  assert.match(block, /var\(--p-surface\)/);
  assert.match(block, /var\(--p-line\)/);
  assert.match(block, /var\(--radius-control\)/);
  assert.doesNotMatch(block, /fonts\.googleapis\.com|fonts\.gstatic\.com/);
  assert.doesNotMatch(block, /violet|purple|lavender/i);
  assert.doesNotMatch(block, /border-radius:\s*(999|50%)/);
  // Reduced-motion: progress control stays operable, motion off.
  assert.match(block, /@media \(prefers-reduced-motion: reduce\) \{[\s\S]*\.how-progress-link\s*\{[^}]*transition: none/);
});

test('M15: Home app-frame chrome stays free of invented metrics (spec scenario)', () => {
  // R-J05c: the home app frame lives in the Hero recording slot now.
  const home = read('src/components/Hero.tsx');
  const strip = home.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.match(home, /PRODUCT_ASSETS\.dashboardDark/);
  assert.match(home, /alt="DevWeft Overview of a seeded demo project: 10 of 42 tasks verified, 4 running, 5 awaiting review, with blocked, failed and cancelled tasks listed below"/);
  assert.doesNotMatch(strip, /testimonial|star rating|★★|⭐|uptime|users online|\d[\d,]*\s*users/i);
  // Status strip / live cue is optional chrome (M15-01); when the
  // merged home carries one, it must not invent numbers either.
  if (/app-frame-status|live-cue|status-strip/.test(home)) {
    assert.doesNotMatch(strip, /\d+\s*%|\d[\d,]*\s*(users|stars|downloads)/i);
  }
});
