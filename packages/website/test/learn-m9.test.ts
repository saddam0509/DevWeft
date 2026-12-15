// M9 Learn chapter + apartment demo contract (R-J07;
// openspec/changes/website-v2-story tasks.md 3.4 + spec
// "Learn chapter with an honest apartment demo"; DW-001/DW-003/
// DW-021/DW-026; ADR-028/035). TDD: written before the components;
// expected red until pages/Learn.tsx + components/modules/* exist.
//
// House style (mirrors modules-m7m8.test.ts): source-string
// contracts over rendered output, because this package has no DOM
// test harness. Behavioural logic that can be unit-tested (path
// selection, demo stepping, problem scoring, MVP selection, reset /
// replay) lives in pure exported helpers imported here.
//
// Node built-in test runner, no new deps.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  LEARN_PATHS,
  clampPathIndex,
  nextLearnPath,
  prevLearnPath,
} from '../src/components/modules/learn-paths.ts';
import {
  APARTMENT_CHECKS,
  APARTMENT_DEMO_LABEL,
  APARTMENT_MVP_OPTIONS,
  APARTMENT_PROBLEMS,
  APARTMENT_STAGES,
  initialApartmentState,
  toggleApartmentProblem,
  selectApartmentMvp,
  advanceApartmentStage,
  resetApartmentState,
  replayApartmentState,
  apartmentProgress,
} from '../src/components/modules/apartment-demo.ts';

const pkgDir = join(dirname(fileURLToPath(import.meta.url)), '..');

function read(rel: string): string {
  return readFileSync(join(pkgDir, rel), 'utf8');
}

const LEARN_PAGE = 'src/pages/Learn.tsx';
const PATHS_COMP = 'src/components/modules/LearnPaths.tsx';
const DEMO_COMP = 'src/components/modules/ApartmentDemo.tsx';
const MODULE_CSS = 'src/components/modules/modules.css';

const NETWORK_SURFACE =
  /\bfetch\s*\(|XMLHttpRequest|navigator\.sendBeacon|WebSocket|EventSource|\.(?:get|post|put|delete|patch)\s*\(\s*['"`]https?:/;
const STORAGE_SURFACE = /localStorage|sessionStorage|document\.cookie|indexedDB/;
const FORBIDDEN_FREE_CLAIMS =
  /free forever|forever free|guaranteed free|always free|unlimited (?:AI|free)|100%\s*free/i;

// ---------------------------------------------------------------------------
// Three-path selector (Learn / Build / Engineer shown equally)
// ---------------------------------------------------------------------------

test('M9 selector offers Learn, Build and Engineer with honest status copy', () => {
  assert.deepEqual(
    LEARN_PATHS.map((p) => p.id),
    ['learn', 'build', 'engineer'],
  );
  const byId = Object.fromEntries(LEARN_PATHS.map((p) => [p.id, p]));
  assert.equal(byId.learn!.label, 'Learn');
  assert.equal(byId.build!.label, 'Build');
  assert.equal(byId.engineer!.label, 'Engineer');
  // Each path is equally presented: a goal plus an outcome, and an
  // honest status word (available vs planned) — never a download.
  for (const path of LEARN_PATHS) {
    assert.ok(path.tagline.length >= 12, `${path.id}: tagline present`);
    assert.ok(path.detail.length >= 40, `${path.id}: detail present`);
    assert.match(path.status, /available|planned/, `${path.id}: honest status`);
    assert.ok(path.outcome.length >= 12, `${path.id}: outcome present`);
  }
  const src = read(PATHS_COMP);
  assert.match(src, /data-learn-paths/);
  assert.match(src, /role="tablist"/);
  assert.match(src, /role="tab"/);
  assert.match(src, /aria-selected/);
  assert.match(src, /role="tabpanel"/);
});

test('M9 path navigation moves with arrow keys and clamps at both ends', () => {
  assert.equal(clampPathIndex(-1, LEARN_PATHS.length), 0);
  assert.equal(clampPathIndex(0, LEARN_PATHS.length), 0);
  assert.equal(clampPathIndex(2, LEARN_PATHS.length), 2);
  assert.equal(clampPathIndex(99, LEARN_PATHS.length), 2);
  assert.equal(clampPathIndex(1, 0), 0);
  assert.equal(nextLearnPath(1, LEARN_PATHS.length), 2);
  assert.equal(nextLearnPath(2, LEARN_PATHS.length), 2);
  assert.equal(prevLearnPath(0, LEARN_PATHS.length), 0);
  assert.equal(prevLearnPath(2, LEARN_PATHS.length), 1);
  const src = read(PATHS_COMP);
  // Real buttons (Tab + Enter/Space) with arrow-key traversal.
  assert.match(src, /<button\b[^>]*type="button"/);
  assert.doesNotMatch(src, /<div[^>]*onClick/);
  assert.match(src, /ArrowRight/);
  assert.match(src, /ArrowLeft/);
  // Status is text, not colour alone.
  assert.match(src, /data-learn-path-status/);
  assert.match(src, /\.status|status\.toUpperCase|label}/);
});

// ---------------------------------------------------------------------------
// Apartment demo — deterministic stages, problems, MVP, checks
// ---------------------------------------------------------------------------

test('M9 demo stages follow chat → problems → MVP → OpenSpec → architecture → evidence', () => {
  assert.deepEqual(
    APARTMENT_STAGES.map((s) => s.id),
    ['chat', 'problems', 'mvp', 'spec', 'architecture', 'evidence'],
  );
  assert.equal(APARTMENT_DEMO_LABEL, 'Illustrative learning demo');
  for (const stage of APARTMENT_STAGES) {
    assert.ok(stage.title.length > 0, `${stage.id}: title`);
    assert.ok(stage.body.length >= 30, `${stage.id}: body`);
  }
  const chat = APARTMENT_STAGES[0]!;
  assert.match(chat.title, /chat|messages/i);
  assert.match(APARTMENT_STAGES[3]!.title, /spec/i);
  assert.match(APARTMENT_STAGES[4]!.title, /architecture/i);
  assert.match(APARTMENT_STAGES[5]!.title, /evidence|test/i);
});

test('M9 problem picker scores the seeded chat deterministically', () => {
  assert.ok(APARTMENT_PROBLEMS.length >= 4, 'substantive problem set');
  const seeded = APARTMENT_PROBLEMS.filter((p) => p.seeded);
  assert.ok(seeded.length >= 3, 'at least three seeded problems');
  for (const problem of APARTMENT_PROBLEMS) {
    assert.ok(problem.label.length >= 12, `${problem.id}: label`);
    assert.ok(problem.feedback.length >= 20, `${problem.id}: feedback`);
  }
  // Toggling a seeded problem on raises the score; off lowers it.
  const s0 = initialApartmentState();
  const s1 = toggleApartmentProblem(s0, seeded[0]!.id);
  assert.equal(apartmentProgress(s1).problemsFound, 1);
  const s2 = toggleApartmentProblem(s1, seeded[0]!.id);
  assert.equal(apartmentProgress(s2).problemsFound, 0);
  // A distractor does not count as found.
  const distractor = APARTMENT_PROBLEMS.find((p) => !p.seeded);
  if (distractor) {
    const s3 = toggleApartmentProblem(s0, distractor.id);
    assert.equal(apartmentProgress(s3).problemsFound, 0);
  }
  // Deterministic: same inputs, same outcome.
  assert.deepEqual(
    toggleApartmentProblem(s0, seeded[0]!.id),
    toggleApartmentProblem(s0, seeded[0]!.id),
  );
});

test('M9 MVP choice is a single deterministic selection with honest scope copy', () => {
  assert.ok(APARTMENT_MVP_OPTIONS.length >= 2, 'at least two scopes to compare');
  const s0 = initialApartmentState();
  assert.equal(s0.mvpId, null);
  const first = APARTMENT_MVP_OPTIONS[0]!;
  const s1 = selectApartmentMvp(s0, first.id);
  assert.equal(s1.mvpId, first.id);
  // Re-selecting switches (single choice, never a multi-select).
  const second = APARTMENT_MVP_OPTIONS[1]!;
  const s2 = selectApartmentMvp(s1, second.id);
  assert.equal(s2.mvpId, second.id);
  // Unknown ids are refused.
  assert.equal(selectApartmentMvp(s0, 'no-such-scope'), s0);
  for (const option of APARTMENT_MVP_OPTIONS) {
    assert.ok(option.label.length >= 12, `${option.id}: label`);
    assert.ok(option.detail.length >= 30, `${option.id}: detail`);
  }
  const src = read(DEMO_COMP);
  // MVP copy names what a first version includes and excludes, and
  // follows the brief's exclusions (no scraping, no payments).
  assert.match(src + APARTMENT_MVP_OPTIONS.map((o) => o.detail).join(' '), /excluded|excludes|not in/i);
});

test('M9 stage advance, reset and replay are pure and deterministic', () => {
  const s0 = initialApartmentState();
  assert.equal(s0.stageIndex, 0);
  assert.equal(s0.selectedProblems.size, 0);
  const s1 = advanceApartmentStage(s0);
  assert.equal(s1.stageIndex, 1);
  // Advance clamps at the final stage and never wraps.
  let s = s0;
  for (let i = 0; i < APARTMENT_STAGES.length + 2; i += 1) s = advanceApartmentStage(s);
  assert.equal(s.stageIndex, APARTMENT_STAGES.length - 1);
  // The final stage previews test/deployment/evidence checks.
  assert.ok(APARTMENT_CHECKS.length >= 3, 'checks previewed');
  assert.ok(APARTMENT_CHECKS.every((c) => c.label.length >= 12));
  // Reset returns to the initial state; replay returns to stage one
  // (the same deterministic starting point) ready for another run.
  const messy = advanceApartmentStage(
    toggleApartmentProblem(initialApartmentState(), APARTMENT_PROBLEMS[0]!.id),
  );
  assert.deepEqual(resetApartmentState(), initialApartmentState());
  assert.deepEqual(resetApartmentState(messy), initialApartmentState());
  assert.deepEqual(replayApartmentState(messy), initialApartmentState());
  assert.equal(apartmentProgress(resetApartmentState(messy)).stageIndex, 0);
  assert.equal(apartmentProgress(resetApartmentState(messy)).problemsFound, 0);
});

// ---------------------------------------------------------------------------
// Demo component contract — offline, accessible, honest labels
// ---------------------------------------------------------------------------

test('M9 demo is keyboard and touch operable with reset and replay controls', () => {
  const src = read(DEMO_COMP);
  assert.match(src, /data-apartment-demo/);
  assert.match(src, /Illustrative learning demo/);
  assert.match(src, /data-illustration-label/);
  // Real <button> controls only — no clickable divs.
  assert.match(src, /<button\b[^>]*type="button"/);
  assert.doesNotMatch(src, /<div[^>]*onClick/);
  // Reset and replay are visible, labelled controls.
  assert.match(src, /data-apartment-reset/);
  assert.match(src, /data-apartment-replay/);
  assert.match(src, />\s*Reset\s*</);
  assert.match(src, />\s*Replay\s*</);
  // Stage navigation with an announced progress position.
  assert.match(src, /data-apartment-next/);
  assert.match(src, /aria-live="polite"/);
  assert.match(src, /data-apartment-progress/);
  // Every stage is in the DOM as text (static fallback), not gated
  // behind interaction: the ordered simulation summary is always
  // rendered.
  assert.match(src, /data-apartment-alternative|data-apartment-summary/);
  // Problem picker uses real checkboxes/radios/labels.
  assert.match(src, /type="checkbox"|role="checkbox"/);
});

test('M9 demo and Learn page make no network requests and keep no personal input', () => {
  for (const file of [DEMO_COMP, PATHS_COMP, LEARN_PAGE]) {
    const src = read(file);
    assert.doesNotMatch(src, NETWORK_SURFACE, file);
    assert.doesNotMatch(src, STORAGE_SURFACE, file);
    assert.doesNotMatch(src, /<form\b/i, file);
    assert.doesNotMatch(src, /<input[^>]*type="(?:text|email|password)"/i, file);
    assert.doesNotMatch(src, FORBIDDEN_FREE_CLAIMS, file);
  }
  // No third-party media, fonts or trackers.
  const demo = read(DEMO_COMP);
  assert.doesNotMatch(demo, /giphy|tenor|gstatic|googleapis|analytics|gtag\(/i);
  assert.doesNotMatch(demo, /<img\b[^>]*src=\{?\s*['"`]https?:\/\//);
  // The pure data modules are equally network- and storage-free.
  for (const file of ['src/components/modules/apartment-demo.ts', 'src/components/modules/learn-paths.ts']) {
    const src = read(file);
    assert.doesNotMatch(src, NETWORK_SURFACE, file);
    assert.doesNotMatch(src, STORAGE_SURFACE, file);
  }
});

test('M9 demo content names the fictional residents, gaps and exclusions honestly', () => {
  const allText = [
    read(DEMO_COMP),
    read('src/components/modules/apartment-demo.ts'),
  ].join('\n');
  // Fictional seeded events from the brief example (4B / 7A / missed visit).
  assert.match(allText, /4B/);
  assert.match(allText, /7A/);
  // Gaps the learner must spot: lost follow-ups, missed visits, monthly cost.
  assert.match(allText, /follow-up|follow up/i);
  assert.match(allText, /missed|did not arrive|no-show/i);
  assert.match(allText, /monthly.*cost|cost.*record|expense/i);
  // MVP honesty: urgent hazards use the building emergency procedure,
  // and the demo excludes automatic WhatsApp ingestion / payments.
  assert.match(allText, /emergency/i);
  assert.match(allText, /WhatsApp/i);
});

test('M9 mission catalogue preview labels every mission available or planned, with roadmap links for planned ones', () => {
  const cat = read('src/components/modules/mission-catalogue.ts');
  assert.match(cat, /planned/);
  assert.match(cat, /available/);
  assert.match(cat, /ROADMAP/);
  // Every catalogue entry carries an honest status; planned entries
  // link to the roadmap, never to a command or a download.
  // (The data module is imported below for the behavioural check.)
});

test('M9 Learn page wires the route, selector, demo and catalogue with honest labels', () => {
  assert.ok(existsSync(join(pkgDir, LEARN_PAGE)), 'Learn page exists');
  const src = read(LEARN_PAGE);
  assert.match(src, /data-page-id="learn"/);
  assert.match(src, /<h1 id="page-title"/);
  assert.match(src, /LearnPaths/);
  assert.match(src, /ApartmentDemo/);
  assert.match(src, /MissionCatalogue|mission-catalogue/);
  assert.match(src, /Illustrative learning demo/);
  // No personal-data collection surface on the page.
  assert.doesNotMatch(src, /<form\b/i);
  assert.doesNotMatch(src, STORAGE_SURFACE);
});

// ---------------------------------------------------------------------------
// Route wiring — #/learn reachable from chrome, home, audiences, get-started
// ---------------------------------------------------------------------------

test('M9 #/learn route is declared in the router map and reachable from the nav', () => {
  const app = read('src/App.tsx');
  assert.match(app, /id:\s*['"]learn['"]/);
  assert.match(app, /path:\s*['"]\/learn['"]/);
  assert.match(app, /Learn/);
  // Nav renders every ROUTES entry, so the declared route is in chrome.
  assert.match(read('src/components/Nav.tsx'), /routes\.map/);
  // parseHash passes the live path through untouched.
  const core = read('src/router-core.ts');
  assert.doesNotMatch(core, /'\/learn':/);
});

test('M9 Learn is linked from home, for-students (audiences successor) and get-started', () => {
  const links = [
    read('src/components/chapters/Students.tsx'),
    read('src/pages/ForStudents.tsx'),
    read('src/pages/GetStarted.tsx'),
  ];
  for (const src of links) {
    assert.match(src, /href="#\/learn"/);
  }
  // Home chapter linking to Learn is rendered through the Students
  // chapter composition (Home.tsx composes Students).
  assert.match(read('src/pages/Home.tsx'), /<Students\s*\/>/);
});

test('M9 mission catalogue data: statuses are honest and planned missions link to the roadmap', async () => {
  const cat = await import('../src/components/modules/mission-catalogue.ts');
  assert.ok(cat.MISSION_CATALOGUE.length >= 3, 'substantive catalogue');
  for (const mission of cat.MISSION_CATALOGUE) {
    assert.ok(mission.title.length >= 8, `${mission.id}: title`);
    assert.ok(mission.outcome.length >= 20, `${mission.id}: outcome`);
    assert.ok(['available', 'planned'].includes(mission.status), `${mission.id}: status`);
    if (mission.status === 'planned') {
      assert.match(mission.href, /ROADMAP/, `${mission.id}: planned links to roadmap`);
      assert.doesNotMatch(mission.href, /dw\s|download|install/i, `${mission.id}: no command/download`);
    }
  }
  // The flagship apartment mission is present and labelled available:
  // it ships in the product's Learn area (the browser demo above it is
  // the illustrative simulation, not the product).
  const flagship = cat.MISSION_CATALOGUE.find((m) => /apartment/i.test(m.id + m.title));
  assert.ok(flagship, 'flagship apartment mission in catalogue');
  assert.equal(flagship!.status, 'available');
});

// ---------------------------------------------------------------------------
// Shared module chrome — brand tokens, reduced motion, no gated content
// ---------------------------------------------------------------------------

test('M9 module CSS uses brand tokens, honours reduced motion and never gates content', () => {
  assert.ok(existsSync(join(pkgDir, MODULE_CSS)), 'modules.css exists');
  const css = read(MODULE_CSS);
  assert.match(css, /\.learn-paths/);
  assert.match(css, /\.apartment-demo/);
  assert.match(css, /\.mission-catalogue/);
  assert.match(css, /var\(--p-accent\)/);
  assert.match(css, /var\(--p-surface\)/);
  assert.match(css, /var\(--p-line\)/);
  // Reduced motion: transitions/animations off, controls still work.
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(css, /animation:\s*none\s*!important/);
  // No entrance rule hides demo content pending animation.
  assert.doesNotMatch(css, /\.apartment-demo[^{]*\{[^}]*opacity:\s*0(?![.\d])[^}]*animation/);
  // 44px targets for touch.
  assert.match(css, /min-height:\s*2\.75rem/);
  // No fonts CDN or glow stacks in module styles.
  assert.doesNotMatch(css, /fonts\.googleapis\.com|fonts\.gstatic\.com/);
  assert.doesNotMatch(css, /box-shadow:\s*0\s+0\s+\d/);
});

test('M9 modules import their scoped stylesheet and are exposed for mounting', () => {
  assert.match(read(PATHS_COMP), /import '\.\/modules\.css'/);
  assert.match(read(DEMO_COMP), /import '\.\/modules\.css'/);
  assert.match(read(PATHS_COMP), /export function LearnPaths/);
  assert.match(read(DEMO_COMP), /export function ApartmentDemo/);
  // No third-party brand logos anywhere in the new modules.
  for (const file of [PATHS_COMP, DEMO_COMP, LEARN_PAGE]) {
    assert.doesNotMatch(read(file), /<img[^>]*src=[^>]*\.(?:svg|png)[^>]*alt="[^"]*(?:logo|brand)/i, file);
  }
});
