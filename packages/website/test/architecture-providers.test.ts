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
  assert.match(page, /<section className="page wrap arch-page" aria-labelledby="page-title">/);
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

test('providers page names free/subscription/metered/local and dynamic merit selection', () => {
  const page = read('src/pages/Providers.tsx');
  assert.doesNotMatch(page, /PlaceholderPage/);
  assert.match(page, /data-page-id="providers"/);
  for (const lane of ['Free', 'Subscription', 'Metered', 'Local']) {
    assert.match(page, new RegExp(`title: '${lane}'`), lane);
  }
  assert.match(page, /\blocal\b/i);
  assert.match(page, /dynamic/i);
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
  assert.match(page, /not yet proven on a real Mac/i);
});
