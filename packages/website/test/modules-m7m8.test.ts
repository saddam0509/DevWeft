// M7 student storyboard + M8 install picker contract (R-J05f;
// openspec/changes/website-v2-story tasks.md 3.3; DW-002/DW-003/
// DW-021; ADR-021/028/035). TDD: written before the components;
// expected red until `components/modules/` exists.
//
// House style (mirrors home-terminal/landing tests): source-string
// contracts over rendered output, because this package has no DOM
// test harness. Behavioural logic that can be unit-tested (step
// clamping, command selection, copy feedback state) lives in pure
// exported helpers in the component files and is imported here.
//
// Node built-in test runner, no new deps.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  STUDENT_STEPS,
  clampStepIndex,
  nextStudentStep,
  prevStudentStep,
} from '../src/components/modules/student-steps.ts';
import {
  INSTALL_OPTIONS,
  copyCommandText,
  initialCopyState,
  markCopied,
} from '../src/components/modules/install-options.ts';

const pkgDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = join(pkgDir, '..', '..');

function read(rel: string): string {
  return readFileSync(join(pkgDir, rel), 'utf8');
}

function repoRead(rel: string): string {
  return readFileSync(join(repoRoot, rel), 'utf8');
}

const STORY = 'src/components/modules/StudentStoryboard.tsx';
const PICKER = 'src/components/modules/InstallPicker.tsx';
const MODULE_CSS = 'src/components/modules/modules.css';

const FORBIDDEN_FREE_CLAIMS =
  /free forever|forever free|guaranteed free|always free|unlimited (?:AI|free)|100%\s*free/i;
const NETWORK_SURFACE = /\bfetch\s*\(|XMLHttpRequest|navigator\.sendBeacon|\.(?:get|post)\s*\(\s*['"`]https?:/;

// ---------------------------------------------------------------------------
// M7 — student storyboard
// ---------------------------------------------------------------------------

test('M7 storyboard shows the six design steps in order with an illustration label', () => {
  assert.deepEqual(
    STUDENT_STEPS.map((s) => s.title),
    [
      'Install DevWeft',
      'Free and local only',
      'Your first project',
      'Plan a task',
      'Review what landed',
      'Commit with confidence',
    ],
  );
  const src = read(STORY);
  assert.match(src, /data-student-storyboard/);
  assert.match(src, /Illustration/);
  assert.match(src, /data-illustration-label/);
  // Design callouts (design.md chapter 5).
  for (const callout of ['No card needed', 'Runs on your laptop', 'Explains every step']) {
    assert.ok(src.includes(callout), `callout present: ${callout}`);
  }
  // Every step body is short prose, no step is a stub.
  for (const step of STUDENT_STEPS) {
    assert.ok(step.body.length >= 40, `${step.title}: body present`);
    assert.ok(step.illustration.length > 0, `${step.title}: illustration declared`);
  }
});

test('M7 storyboard is keyboard and touch operable with a progress rail and text alternative', () => {
  const src = read(STORY);
  // Real buttons (Tab + Enter/Space), never divs with click handlers.
  assert.match(src, /<button\b[^>]*type="button"/);
  assert.doesNotMatch(src, /<div[^>]*onClick/);
  // Prev/Next controls anywhere in the component.
  assert.match(src, /aria-label="Previous step"/);
  assert.match(src, /aria-label="Next step"/);
  // Progress rail announces position without colour alone.
  assert.match(src, /data-story-progress/);
  assert.match(src, /Step \{/);
  // Touch: native scroll-snap container carries swipe; the cards are
  // real content, not a script-only carousel.
  assert.match(src, /data-story-track/);
  // Keyboard: arrow-key traversal moves between steps.
  assert.match(src, /onKeyDown/);
  assert.match(src, /ArrowRight/);
  assert.match(src, /ArrowLeft/);
  // Text alternative: an ordered list naming every step, always in
  // the DOM (not gated behind animation or JS state).
  assert.match(src, /<ol\b[^>]*data-story-alternative/);
  assert.match(src, /STUDENT_STEPS\.map/);
});

test('M7 step navigation clamps at both ends and never wraps', () => {
  assert.equal(clampStepIndex(-1, STUDENT_STEPS.length), 0);
  assert.equal(clampStepIndex(0, STUDENT_STEPS.length), 0);
  assert.equal(clampStepIndex(5, STUDENT_STEPS.length), 5);
  assert.equal(clampStepIndex(99, STUDENT_STEPS.length), 5);
  assert.equal(clampStepIndex(3, 0), 0);
  assert.equal(nextStudentStep(4, STUDENT_STEPS.length), 5);
  assert.equal(nextStudentStep(5, STUDENT_STEPS.length), 5);
  assert.equal(prevStudentStep(0, STUDENT_STEPS.length), 0);
  assert.equal(prevStudentStep(1, STUDENT_STEPS.length), 0);
  assert.equal(prevStudentStep(5, STUDENT_STEPS.length), 4);
});

test('M7 storyboard makes no network calls and uses no third-party media', () => {
  const src = read(STORY);
  assert.doesNotMatch(src, NETWORK_SURFACE);
  assert.doesNotMatch(src, /<img\b[^>]*src=\{?\s*['"`]https?:\/\//);
  assert.doesNotMatch(src, /giphy|tenor|gstatic|googleapis/i);
  assert.doesNotMatch(src, FORBIDDEN_FREE_CLAIMS);
});

// ---------------------------------------------------------------------------
// M8 — install picker
// ---------------------------------------------------------------------------

test('M8 picker offers Linux, macOS and Windows options with honest platform notes', () => {
  assert.deepEqual(
    INSTALL_OPTIONS.map((o) => o.id),
    ['linux', 'macos', 'windows'],
  );
  const src = read(PICKER);
  assert.match(src, /data-install-picker/);
  assert.match(src, /role="tablist"/);
  assert.match(src, /role="tab"/);
  assert.match(src, /aria-selected/);
  // Honest per-OS notes from README/Platforms (never a false "verified" claim).
  const byId = Object.fromEntries(INSTALL_OPTIONS.map((o) => [o.id, o]));
  assert.match(byId.linux!.note, /bubblewrap/);
  assert.match(byId.linux!.note, /L1/);
  assert.match(byId.macos!.note, /CI/);
  assert.match(byId.windows!.note, /L0/);
  assert.match(byId.windows!.note, /reduced isolation/);
  // Prerequisites named per README quick start.
  assert.match(src, /Node\.js 24/);
  assert.match(src, /Git/);
});

test('M8 commands appear verbatim in README.md or the install documentation', () => {
  // The verified corpus: README quick start + SEA packaging doc +
  // First 10 minutes guide — the install documentation on this repo.
  const corpus = [
    repoRead('README.md'),
    repoRead('docs/operations/SEA-PACKAGING.md'),
    repoRead('docs/operations/FIRST-10-MINUTES.md'),
  ].join('\n');
  const commands = INSTALL_OPTIONS.flatMap((o) => o.commands);
  assert.ok(commands.length >= 12, `expected a substantive command set, found ${commands.length}`);
  for (const command of commands) {
    assert.ok(
      corpus.includes(command),
      `command not verbatim in README/install docs: ${JSON.stringify(command)}`,
    );
    // No placeholder tokens, home paths or secrets may reach the picker.
    assert.doesNotMatch(command, /\/home\/[a-z]|~/, command);
    assert.doesNotMatch(command, /api[_-]?key|token\s*=|password\s*=|sk-[A-Za-z0-9]/i, command);
  }
  // The picker data must not invent a command: every command literal
  // it carries is covered by the corpus check above, and the windows
  // option must not smuggle PowerShell syntax (no verbatim PowerShell
  // install line exists in the corpus — WSL2/Linux is the documented
  // path, ADR-022/023). Check the data module, where commands live.
  const src = read('src/components/modules/install-options.ts');
  assert.doesNotMatch(src, FORBIDDEN_FREE_CLAIMS);
  assert.doesNotMatch(src, /\$env:|Set-Alias|Invoke-Expression|iex\s*\(/i);
});

test('M8 copy control reports success through an aria-live status', () => {
  // State machine (pure helpers): idle → copied → idle.
  assert.equal(initialCopyState, 'idle');
  assert.equal(markCopied('idle'), 'copied');
  // A second click while already copied stays copied (idempotent).
  assert.equal(markCopied('copied'), 'copied');
  const src = read(PICKER);
  assert.match(src, /navigator\.clipboard\.writeText/);
  assert.match(src, /Copied/);
  assert.match(src, /aria-live="polite"/);
  // Clipboard denial must not throw or claim success: the failure path
  // resets to idle and keeps the visible command for manual copying.
  assert.match(src, /catch/);
  assert.doesNotMatch(src, NETWORK_SURFACE);
});

test('M8 command text is the selected option commands joined for the clipboard', () => {
  const linux = INSTALL_OPTIONS.find((o) => o.id === 'linux')!;
  assert.equal(copyCommandText(linux), linux.commands.join('\n'));
  const windows = INSTALL_OPTIONS.find((o) => o.id === 'windows')!;
  assert.equal(copyCommandText(windows), windows.commands.join('\n'));
  assert.doesNotMatch(copyCommandText(windows), /\$env:/);
});

// ---------------------------------------------------------------------------
// Shared module chrome (both modules)
// ---------------------------------------------------------------------------

test('module CSS uses brand tokens, honours reduced motion and never gates content', () => {
  assert.ok(existsSync(join(pkgDir, MODULE_CSS)), 'modules.css exists');
  const css = read(MODULE_CSS);
  assert.match(css, /\.student-storyboard/);
  assert.match(css, /\.install-picker/);
  assert.match(css, /var\(--p-accent\)/);
  assert.match(css, /var\(--p-surface\)/);
  assert.match(css, /var\(--p-line\)/);
  // Reduced motion: transitions/animations off, controls still work.
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(css, /animation:\s*none\s*!important/);
  // No entrance rule may hide module content pending animation:
  // the storyboardming track stays fully visible from first paint.
  assert.doesNotMatch(css, /\.student-storyboard[^{]*\{[^}]*opacity:\s*0(?![.\d])[^}]*animation/);
  // Scroll-snap gives touch swipe without capturing page scroll.
  assert.match(css, /scroll-snap-type/);
  // No fonts CDN, glow stacks or off-token hues in module styles.
  assert.doesNotMatch(css, /fonts\.googleapis\.com|fonts\.gstatic\.com/);
  assert.doesNotMatch(css, /box-shadow:\s*0\s+0\s+\d/);
});

test('both modules are exposed for the story home to mount', () => {
  const story = read(STORY);
  const picker = read(PICKER);
  assert.match(story, /export function StudentStoryboard/);
  assert.match(picker, /export function InstallPicker/);
  // Each module imports its own scoped stylesheet (no global edit needed).
  assert.match(story, /import '\.\/modules\.css'/);
  assert.match(picker, /import '\.\/modules\.css'/);
});
