// M14 tasks 4.1-4.3 (DW-001/DW-024; ADR-017/021/022/023): interactive
// architecture hub, provider-neutral lanes without free-forever
// promises, and platform cards with the Windows L0 disclosure.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const pkgDir = join(dirname(fileURLToPath(import.meta.url)), '..');

function read(rel: string): string {
  return readFileSync(join(pkgDir, rel), 'utf8');
}

test('architecture page is a real page with hub landmark and step controls', () => {
  const page = read('src/pages/Architecture.tsx');
  const diagram = read('src/components/ArchitectureDiagram.tsx');
  // Real page content, not the M14-01 placeholder slot.
  assert.doesNotMatch(page, /PlaceholderPage/);
  assert.match(page, /data-page-id="architecture"/);
  // M16-03: the section now also carries data-moment="hub-pulse".
  assert.match(page, /<section className="page wrap arch-page" data-moment="hub-pulse" aria-labelledby="page-title">/);
  assert.match(page, /<ArchitectureDiagram \/>/);

  // Interactive contract: marked interactive, real <button> step
  // controls, state change on click/hover/focus, live detail panel.
  assert.match(diagram, /data-interactive="true"/);
  assert.match(diagram, /<button\b/);
  assert.match(diagram, /aria-pressed=\{activeId === step\.id\}/);
  assert.match(diagram, /onClick=\{\(\) => setActiveId\(step\.id\)\}/);
  assert.match(diagram, /onMouseEnter=\{\(\) => setActiveId\(step\.id\)\}/);
  assert.match(diagram, /onFocus=\{\(\) => setActiveId\(step\.id\)\}/);
  assert.match(diagram, /useState<StepId>/);
  assert.match(diagram, /aria-live="polite"/);
  assert.match(diagram, /className=\{nodeClass\(activeId, 'controller'\)\}/);
  assert.match(diagram, /is-active/);

  // Diagram copy: local controller, plan/build/review, one writer.
  for (const word of [/local controller/i, /plan/i, /build/i, /review/i, /one writer/i]) {
    assert.match(diagram + page, word, String(word));
  }
});

test('architecture styles are tokenised, sharp, and static under reduced-motion', () => {
  const css = read('src/styles.css');
  assert.match(css, /\/\* M14-04/);
  const hub = /\.arch-hub\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';
  assert.match(hub, /var\(--p-surface\)/);
  assert.match(hub, /border-radius:\s*var\(--radius-frame\)/);
  assert.match(css, /\.arch-step-btn\[aria-pressed="true"\]\s*\{[^}]*var\(--p-accent\)/s);
  // Reduced-motion block kills hub transitions (static, still usable).
  assert.match(
    css,
    /@media \(prefers-reduced-motion: reduce\) \{[^}]*\/\* M14-04:[\s\S]*?\.arch-node,\s*\.arch-step-btn\s*\{\s*transition: none !important;/,
  );
  // No violet/Google Fonts/new-dep creep in the M14-04 block.
  const block = css.slice(css.indexOf('/* M14-04'));
  assert.doesNotMatch(block, /fonts\.googleapis\.com|fonts\.gstatic\.com/);
  assert.doesNotMatch(block, /violet|purple|lavender/i);
});

test('providers page names free/subscription/metered/local and per-dispatch merit selection (R-J01 slice 3)', () => {
  const page = read('src/pages/Providers.tsx');
  assert.doesNotMatch(page, /PlaceholderPage/);
  assert.match(page, /data-page-id="providers"/);
  for (const lane of ['Free', 'Subscription', 'Metered', 'Local']) {
    assert.match(page, new RegExp(`title: '${lane}'`), lane);
  }
  assert.match(page, /\blocal\b/i);
  // Slice 3 voice: selection is re-run per dispatch, never a static pick.
  assert.match(page, /re-derived on every\s+dispatch/);
  // Merit inputs follow the real ranking port (capability, catalogue,
  // passRate, preference, headroom) without inventing new signals.
  for (const input of ['Capability', 'Catalogue', 'Pass rate', 'Preference', 'Headroom']) {
    assert.match(page, new RegExp(`name: '${input}'`), input);
  }
  assert.match(page, /unknown price counts\s+as paid/i);
  assert.match(page, /free-only/i);
  // No free-forever promise may creep back in.
  assert.doesNotMatch(page, /forever free/i);
  assert.doesNotMatch(page, /guaranteed free/i);
  assert.doesNotMatch(page, /free forever/i);
  assert.doesNotMatch(page, /100%\s*free|always free/i);
});

test('providers lanes are real pressed buttons driving one live detail panel (M15-03)', () => {
  const page = read('src/pages/Providers.tsx');
  assert.match(page, /import \{ useState \} from 'react';/);
  assert.match(page, /useState<LaneId>\('free'\)/);
  // Real <button> lane controls: keyboard Tab + Enter/Space activate
  // them natively, aria-pressed exposes the active lane, click /
  // hover / focus all select (same contract as the architecture hub).
  assert.match(page, /<button\b[^>]*type="button"/);
  assert.match(page, /aria-pressed=\{activeId === lane\.id\}/);
  assert.match(page, /onClick=\{\(\) => setActiveId\(lane\.id\)\}/);
  assert.match(page, /onMouseEnter=\{\(\) => setActiveId\(lane\.id\)\}/);
  assert.match(page, /onFocus=\{\(\) => setActiveId\(lane\.id\)\}/);
  assert.match(page, /data-lane-btn=\{lane\.id\}/);
  // Default-focus / pressed styles live in the M15-03 CSS block.
  const css = read('src/styles.css');
  const block = css.slice(css.indexOf('/* M15-03 interactive'));
  assert.ok(block.length > 0, 'M15-03 block present');
  assert.match(block, /\.provider-lane-btn\[aria-pressed="true"\]\s*\{[^}]*var\(--p-accent\)/s);
  assert.match(block, /\.provider-lane-btn\s*\{[^}]*min-height:/s);
  assert.doesNotMatch(block, /fonts\.googleapis\.com|fonts\.gstatic\.com/);
  assert.doesNotMatch(block, /violet|purple|lavender/i);
  assert.doesNotMatch(block, /border-radius:\s*(?:999|50%)/);
});

test('providers detail panel teaches per-dispatch selection without free-forever promises (M15-03, R-J01 slice 3)', () => {
  const page = read('src/pages/Providers.tsx');
  // aria-live detail panel keyed to the pressed lane.
  assert.match(page, /aria-live="polite"/);
  assert.match(page, /className="provider-detail"/);
  assert.match(page, /Provider lane \{laneIndex\} of \{LANES\.length\}/);
  assert.match(page, /\{active\.title\} lane/);
  assert.match(page, /id:\s*'free'/);
  assert.match(page, /id:\s*'subscription'/);
  assert.match(page, /id:\s*'metered'/);
  assert.match(page, /id:\s*'local'/);
  // Slice 3 voice: the panel owns the plain "same two steps" sentence;
  // the removed "Dynamic worker selection" jargon must not return.
  assert.match(page, /Every lane goes through the same two steps/);
  assert.doesNotMatch(page, /Dynamic worker selection/);
  assert.match(page, /eligibility/i);
  // Honesty rules from DESIGN.md spine / ADR-021.
  assert.match(page, /unknown price counts as paid/i);
  assert.match(page, /free-only/i);
  assert.match(page, /no promise that any provider keeps a model free/i);
  assert.doesNotMatch(page, /forever free|free forever|guaranteed free|always free|100%\s*free/i);
});

test('platforms page names Linux, macOS and Windows with Windows L0 disclosure', () => {
  const page = read('src/pages/Platforms.tsx');
  assert.doesNotMatch(page, /PlaceholderPage/);
  assert.match(page, /data-page-id="platforms"/);
  for (const os of ['Linux', 'macOS', 'Windows']) {
    assert.match(page, new RegExp(`title: '${os}'`), os);
  }
  // README honesty: Windows L0 / reduced isolation, no L1/L2 there.
  assert.match(page, /Windows L0 disclosure/);
  assert.match(page, /L0 only/);
  assert.match(page, /reduced isolation/i);
  assert.match(page, /no L1 or L2/i);
  // Linux/macOS sandbox facts from README stay accurate.
  assert.match(page, /bubblewrap/);
  assert.match(page, /Seatbelt/);
  // R-J01 slice 2 (OA-20): only Linux is verified on hardware. macOS
  // levels are GitHub-runner CI evidence, never verified behaviour on
  // a real Mac, and Windows carries no verified sandbox claim.
  assert.match(page, /only OS verified on real hardware/i);
  assert.match(page, /exercised on GitHub macOS runners in CI/i);
  assert.match(page, /not yet verified on a real Mac/i);
  assert.doesNotMatch(page, /proven on GitHub macOS runners/i);
  assert.doesNotMatch(page, /proven on a real Mac/i);
  assert.match(page, /macOS levels are CI-only evidence/i);
});

test('platforms matrix is keyboard-operable with visible pressed state (M15-03)', () => {
  const page = read('src/pages/Platforms.tsx');
  assert.match(page, /useState<PlatformId>/);
  // Real <button> OS controls with pressed state; click / hover /
  // focus select, so the matrix stays operable without a pointer.
  assert.match(page, /<button\b[^>]*type="button"/);
  assert.match(page, /aria-pressed=\{activeId === card\.id\}/);
  assert.match(page, /onClick=\{\(\) => setActiveId\(card\.id\)\}/);
  assert.match(page, /onMouseEnter=\{\(\) => setActiveId\(card\.id\)\}/);
  assert.match(page, /onFocus=\{\(\) => setActiveId\(card\.id\)\}/);
  assert.match(page, /data-platform-btn=\{card\.id\}/);
  // Highlight follows the pressed control; Windows stays L0-labelled.
  assert.match(page, /activeId === card\.id \? 'platform-card is-active' : 'platform-card'/);
  assert.match(page, /aria-live="polite"/);
  assert.match(page, /L0 · reduced isolation/);
  // Slice 3: the panel prefix already names the OS, so the detail
  // sentence starts "The honest exception…" (no duplicated label).
  assert.match(page, /The honest exception: it runs at sandbox level L0 only/);
  assert.doesNotMatch(page, /Windows is the honest exception/);
  assert.match(page, /no L1 or L2 available on Windows yet/);
  // M15-03 CSS: pressed ochre state, sharp radius, no slop.
  const css = read('src/styles.css');
  const block = css.slice(css.indexOf('/* M15-03 interactive'));
  assert.match(block, /\.platform-btn\[aria-pressed="true"\]\s*\{[^}]*var\(--p-accent\)/s);
  assert.match(block, /\.platform-card\.is-active\s*\{[^}]*var\(--p-accent\)/s);
  assert.doesNotMatch(block, /violet|purple|lavender|border-radius:\s*(?:999|50%)/i);
});

test('architecture hub stays keyboard-complete; reduced-motion kills only thread motion (M15-03)', () => {
  const diagram = read('src/components/ArchitectureDiagram.tsx');
  // Native buttons with pressed state + click/focus — Tab + Enter/Space
  // walk every step without a pointer; the live panel announces it.
  assert.match(diagram, /data-step-btn=\{step\.id\}/);
  assert.match(diagram, /aria-pressed=\{activeId === step\.id\}/);
  assert.match(diagram, /aria-live="polite"/);
  for (const id of ['controller', 'plan', 'build', 'review', 'store']) {
    assert.match(diagram, new RegExp(`id: '${id}'`), id);
  }
  // M15-03 CSS: decorative thread flow runs only when motion is
  // allowed; reduced-motion disables that motion and nothing else —
  // step buttons and the detail panel remain fully operable.
  const css = read('src/styles.css');
  // R-J01 slice 2: the M15-03 thread-flow rule and keyframes are
  // retired; one token-driven rule (arch-thread-flow-m16 below) owns
  // the thread motion now, still gated on no-preference.
  const block = css.slice(css.indexOf('/* M15-03 interactive'));
  assert.match(block, /@media \(prefers-reduced-motion: reduce\)\s*\{[\s\S]*?\.arch-hub \.arch-thread\s*\{[^}]*animation:\s*none/);
  assert.doesNotMatch(block, /@keyframes arch-thread-flow\s*\{/);
  const m16 = css.slice(css.indexOf('[data-moment="hub-pulse"]'));
  assert.match(m16, /@media \(prefers-reduced-motion: no-preference\)\s*\{[\s\S]*?\.arch-hub \.arch-thread\s*\{[^}]*animation:/);
  assert.match(m16, /@keyframes arch-thread-flow-m16/);
  // Reduced-motion must not hide or disable selection controls.
  assert.doesNotMatch(block, /\.arch-step-btn[^{]*\{[^}]*(?:display:\s*none|visibility:\s*hidden|pointer-events:\s*none)/);
  assert.doesNotMatch(block, /violet|purple|lavender/i);
});
