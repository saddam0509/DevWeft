// Website v2 modules M1+M2 contract (task 3.1 of website-v2-story;
// openspec/changes/website-v2-story/specs/website/spec.md
// "Interactive explainer modules" + "Illustrations are labelled" +
// "Reduced motion shows static content"; DW-003/DW-010/DW-021;
// ADR-028/035). Source-level assertions in the established website
// test style — `website:build` covers the bundle. Live keyboard
// behaviour is asserted structurally: real <button> nodes in tab
// order, no tabindex tricks, Arrow/Home/End handlers on the graph
// group, and a visible ordered-list alternative for both modules.
// Coverage: keyboard traversal, list alternative, illustration label,
// no network, reduced-motion static mode, in-view pause hooks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const pkgDir = join(dirname(fileURLToPath(import.meta.url)), '..');

function read(rel: string): string {
  return readFileSync(join(pkgDir, rel), 'utf8');
}

const QUOTA = 'src/components/modules/QuotaRelay.tsx';
const GRAPH = 'src/components/modules/OrchestrationGraph.tsx';
const MODULES_CSS_MARKER = '/* Website v2 modules M1+M2 (task 3.1) */';

function modulesCss(): string {
  const css = read('src/styles.css');
  const start = css.indexOf(MODULES_CSS_MARKER);
  assert.ok(start >= 0, `styles.css carries the "${MODULES_CSS_MARKER}" block`);
  return css.slice(start);
}

test('M1+M2: both module components exist and are exported', () => {
  for (const rel of [QUOTA, GRAPH]) {
    assert.ok(existsSync(join(pkgDir, rel)), `${rel} exists`);
  }
  assert.match(read(QUOTA), /export function QuotaRelay\(\)/);
  assert.match(read(GRAPH), /export function OrchestrationGraph\(\)/);
});

test('M1+M2: illustration labels are visible and name the fiction', () => {
  const quota = read(QUOTA);
  const graph = read(GRAPH);
  // M1: "Illustration of DevWeft's handover"; times shown as fictional.
  assert.match(quota, /Illustration of DevWeft's handover/);
  assert.match(quota, /<figcaption[\s>]/);
  assert.match(quota, /fictional/i);
  assert.match(quota, /limit reached · resets 15:00/);
  assert.match(quota, /checkpoint/i);
  // M2: illustration label in visible copy, no metrics invented.
  assert.match(graph, />Illustration</);
  assert.doesNotMatch(graph, /\d+\s*%|\d+x|10× faster|x faster/i);
  // Neither module invents social proof or forbidden claims.
  for (const [label, src] of [['QuotaRelay', quota], ['OrchestrationGraph', graph]] as const) {
    assert.doesNotMatch(src, /free forever|guaranteed free|always free|100%\s*free/i, label);
    assert.doesNotMatch(src, /★|★★|testimonial/i, label);
  }
});

test('M1: quota relay shows three provider lanes and the handover beat', () => {
  const src = read(QUOTA);
  assert.match(src, /data-quota-relay/);
  // Three lanes, named A/B/C so no real provider is implied.
  assert.match(src, /Provider A/);
  assert.match(src, /Provider B/);
  assert.match(src, /Provider C/);
  // Lane A runs, hits its limit, hands the checkpoint to lane B.
  assert.match(src, /limit reached · resets 15:00/);
  assert.match(src, /hands over|moves to|continues/i);
  assert.match(src, /standby/i);
  // Play/Replay control + a step control for keyboard users.
  assert.match(src, /'(Play|Replay)'/);
  assert.match(src, /aria-label="[^"]*(Play|Replay)|aria-label=\{[^}]*(Play|Replay)/);
  // Timeline is an SVG with an accessible name describing the relay.
  assert.match(src, /<svg\b[^>]*role="img"/);
  assert.match(src, /aria-label="[^"]*handover|aria-label="[^"]*quota/i);
});

test('M1: quota relay has a text alternative listing every beat in order', () => {
  const src = read(QUOTA);
  assert.match(src, /<ol[^>]*className="[^"]*module-alt-list/);
  assert.match(src, /Provider A runs/);
  assert.match(src, /limit reached/);
  assert.match(src, /Provider B continues/);
  assert.match(src, /Provider A resumes standby|resumes standby/);
  // The alternative is visible copy, not sr-only-only.
  assert.doesNotMatch(src, /className="[^"]*sr-only[^"]*module-alt/);
});

test('M2: orchestration graph shows goal → architect → workers → review → verified', () => {
  const src = read(GRAPH);
  assert.match(src, /data-orchestration-graph/);
  for (const label of ['Goal', 'Architect', 'Workers', 'Review', 'Verified']) {
    assert.match(src, new RegExp(`label: '${label}'|>${label}<|>${label}\\s`), label);
  }
  // Workers fan out across providers in parallel; review gates verified.
  assert.match(src, /parallel/i);
  assert.match(src, /verified/i);
  assert.match(src, /<svg\b[^>]*role="img"/);
  assert.match(src, /aria-label="[^"]*orchestration/i);
});

test('M2: every graph node is a real button reachable by keyboard', () => {
  const src = read(GRAPH);
  // Nodes are <button type="button"> so Tab/Enter/Space work natively.
  // The five nodes render from one mapped template, so assert the
  // template plus the five entries in the NODES table.
  // Slice each <button ...> opening tag (attributes may contain `=>`).
  // Scan only the JSX body so the header comment's "<button>" prose
  // is not mistaken for a node.
  const jsx = src.slice(src.indexOf('return ('));
  const buttons: string[] = [];
  for (const m of jsx.matchAll(/<button\b/g)) {
    const end = jsx.indexOf('>\n', m.index!);
    buttons.push(jsx.slice(m.index!, end < 0 ? undefined : end + 1));
  }
  assert.ok(buttons.length >= 1, `expected >=1 node button template, found ${buttons.length}`);
  for (const btn of buttons) {
    assert.match(btn, /data-graph-node=/, btn);
    assert.match(btn, /type="button"/, btn);
    assert.doesNotMatch(btn, /tabIndex="?-1"?/, btn);
    assert.doesNotMatch(btn, /tabIndex=\{-1\}/, btn);
  }
  for (const id of ['goal', 'architect', 'workers', 'review', 'verified']) {
    assert.match(src, new RegExp(`id: '${id}'`), id);
  }
  // Roving tabindex is NOT used to hide nodes from Tab order; arrow-key
  // traversal is layered on top of full tabbability instead.
  assert.doesNotMatch(src, /tabIndex=\{[^}]*-1/);
  // Arrow keys traverse nodes; Home/End jump to the ends.
  assert.match(src, /ArrowRight/);
  assert.match(src, /ArrowLeft/);
  assert.match(src, /ArrowDown|ArrowUp/);
  assert.match(src, /Home/);
  assert.match(src, /End/);
  // Each node exposes its active state and carries a focusable data hook.
  assert.match(src, /aria-pressed=/);
  assert.match(src, /data-graph-node=/);
  assert.match(src, /onKeyDown=/);
  // Detail card is a polite live region naming the selected role.
  assert.match(src, /aria-live="polite"/);
  assert.match(src, /orchestration-detail/);
});

test('M2: graph has an ordered-list alternative describing each node in order', () => {
  const src = read(GRAPH);
  assert.match(src, /<ol[^>]*className="[^"]*module-alt-list/);
  for (const label of ['Goal', 'Architect', 'Workers', 'Review', 'Verified']) {
    assert.match(src, new RegExp(`<strong>${label}</strong>`), label);
  }
  assert.doesNotMatch(src, /className="[^"]*sr-only[^"]*module-alt/);
});

test('M1+M2: modules make no network requests beyond bundled assets', () => {
  for (const rel of [QUOTA, GRAPH]) {
    const src = read(rel);
    assert.doesNotMatch(src, /\bfetch\s*\(/, rel);
    assert.doesNotMatch(src, /XMLHttpRequest/, rel);
    assert.doesNotMatch(src, /new WebSocket/, rel);
    assert.doesNotMatch(src, /https?:\/\//, rel);
    // Only the bundled React runtime may be imported (no CDN, no new dep).
    const imports = [...src.matchAll(/from\s+['"]([^'"]+)['"]/g)].map((m) => m[1]!);
    for (const specifier of imports) {
      assert.ok(specifier === 'react' || specifier.startsWith('.'), `${rel} imports ${specifier}`);
    }
  }
  const quota = read(QUOTA);
  const graph = read(GRAPH);
  assert.doesNotMatch(quota + graph, /<video|<img|<iframe/, 'no media embeds');
});

test('M1+M2: motion is token-driven, in-view gated and static under reduced motion', () => {
  const quota = read(QUOTA);
  const graph = read(GRAPH);
  // In-view pause controller hooks (IntersectionObserver + CSS gating).
  assert.match(quota, /IntersectionObserver/);
  assert.match(graph, /IntersectionObserver/);
  assert.match(quota, /data-in-view/);
  assert.match(graph, /data-in-view/);
  // Reduced motion: static end state with Play still operable, no autoplay.
  assert.match(quota, /prefers-reduced-motion/);
  assert.match(graph, /prefers-reduced-motion/);
  assert.match(quota, /useState/);
  assert.match(graph, /useState/);
  const css = modulesCss();
  // Story token exists for scroll-linked reveals (design §09 + story 900ms).
  assert.match(css, /--motion-story:\s*900ms/);
  // Module animations use existing motion tokens only.
  assert.match(css, /var\(--motion-(loop|story|hero|reveal)\)/);
  // Off-screen modules stay idle: animation gated on [data-in-view="true"].
  assert.match(css, /\[data-in-view="true"\]/);
  // Reduced-motion block: no animation, no transition, content visible.
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
  const reduceBlock = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'));
  assert.match(reduceBlock, /animation:\s*none/);
  assert.match(reduceBlock, /transition:\s*none/);
  // Static end state stays visible (end-state class forces opacity 1).
  assert.match(reduceBlock, /opacity:\s*1/);
  // Motion never gates content: the base (non-gated) rules never hide nodes.
  const base = css.split('@media')[0]!;
  assert.doesNotMatch(base, /opacity:\s*0(?![\d.])/, 'base module rules must not start hidden');
});

test('M1+M2: CSS reuses brand tokens and sharp-radius controls', () => {
  const css = modulesCss();
  // Brand tokens only for the module chrome surface/line/accent.
  assert.match(css, /var\(--p-surface\)/);
  assert.match(css, /var\(--p-line\)/);
  assert.match(css, /var\(--p-accent\)/);
  assert.match(css, /var\(--radius-frame\)/);
  // Controls are real buttons with 44px-ish targets via min-height.
  assert.match(css, /min-height:\s*2\.75rem/);
  // Visible focus ring matches the global brand ring.
  assert.match(css, /:focus-visible/);
  // No layout-shift traps: module frames reserve their box via padding/border.
  assert.match(css, /\.module-frame/);
});

test('M1: quota chart data is honest — checkpoint sits at the end of its lane fill, standby lanes are empty', () => {
  const src = read(QUOTA);
  const beats = [...src.matchAll(/fill:\s*\[(\d+),\s*(\d+),\s*(\d+)\],\s*state:\s*\[([^\]]*)\],\s*checkpointLane:\s*(\d),\s*checkpointX:\s*(\d+)/g)];
  assert.equal(beats.length, 4, 'four beats with fill, state, checkpointLane, checkpointX');
  for (const m of beats) {
    const fills = [Number(m[1]), Number(m[2]), Number(m[3])];
    const states = [...m[4]!.matchAll(/'([^']*)'/g)].map((s) => s[1]!);
    const lane = Number(m[5]);
    const x = Number(m[6]);
    // Track starts at x=132 and is 340 units wide: 1% of fill = 3.4 units.
    assert.ok(Math.abs(x - (132 + fills[lane]! * 3.4)) <= 1, `checkpoint x ${x} matches lane ${lane} fill ${fills[lane]}`);
    states.forEach((state, i) => {
      if (state.startsWith('standby')) assert.equal(fills[i], 0, `${state} lane ${i} has an empty bar`);
    });
  }
});

test('M2: orchestration graph is one even row with the worker chips in one column under Workers', () => {
  const src = read(GRAPH);
  const box = (id: string) => new RegExp(`${id}:\\s*\\[(\\d+),\\s*(\\d+),\\s*(\\d+),\\s*(\\d+)\\]`).exec(src)!;
  const ids = ['goal', 'architect', 'workers', 'review', 'verified'];
  const rows = ids.map((id) => box(id).slice(1).map(Number));
  assert.equal(new Set(rows.map((r) => r[1])).size, 1, 'all nodes share one y');
  assert.equal(new Set(rows.map((r) => r[2])).size, 1, 'all nodes share one width');
  const gaps = rows.slice(1).map((r, i) => r[0]! - (rows[i]![0]! + rows[i]![2]!));
  assert.equal(new Set(gaps).size, 1, `gaps are even: ${gaps.join(',')}`);
  const chips = [...src.matchAll(/id:\s*'w\d',\s*label:\s*'worker \d',\s*x:\s*(\d+)/g)].map((m) => Number(m[1]));
  assert.equal(chips.length, 3);
  assert.equal(new Set(chips).size, 1, 'chips share one x');
  const workers = rows[2]!;
  assert.equal(chips[0], workers[0]! + (workers[2]! - 84) / 2, 'chips are centred under Workers');
});

test('quota relay lane labels fit the space right of the track (about 21 characters at 12px mono)', () => {
  const src = readFileSync(new URL('../src/components/modules/QuotaRelay.tsx', import.meta.url), 'utf8');
  const labels = [...src.matchAll(/state:\s*\[([^\]]*)\]/g)].flatMap((m) => [...m[1]!.matchAll(/'([^']*)'/g)].map((x) => x[1]!));
  assert.ok(labels.length >= 12);
  for (const label of labels) assert.ok(label.length <= 21, `"${label}" is ${label.length} characters, too wide for the SVG edge`);
});
