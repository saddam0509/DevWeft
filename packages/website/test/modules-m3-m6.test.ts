// Website v2 modules M3 + M6 contract (R-J05e, OpenSpec website-v2-story
// task 3.2; DW-003/DW-010/DW-021; ADR-021/028/035): the M3 steering chat
// (role-labelled Owner/Architect/Worker/System bubbles, typed caret, a
// skip-animation control, recreated-from-a-real-run label pointing at the
// R-K15 evidence) and the M6 subscriptions composer (checkboxes for the
// tools named in design.md, an SVG lane diagram feeding one queue, no
// prices, no pooling claim). Both modules keyboard-operable, offline-safe
// (no network calls), and static under reduced motion. Static source
// assertions, no new deps.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const pkgDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const repoDir = join(pkgDir, '..', '..');

function read(rel: string): string {
  return readFileSync(join(pkgDir, rel), 'utf8');
}

const STEERING = 'src/components/modules/SteeringChat.tsx';
const COMPOSER = 'src/components/modules/SubscriptionsComposer.tsx';
const EVIDENCE_PATH = 'docs/research/evidence/steering-e2e-2026-12-14/README.md';

/** Tokens that would make a module reach the network. */
function assertNoNetwork(src: string, rel: string) {
  assert.doesNotMatch(src, /\bfetch\s*\(/, `${rel}: no fetch`);
  assert.doesNotMatch(src, /XMLHttpRequest|WebSocket|sendBeacon/, `${rel}: no XHR/WS/beacon`);
  assert.doesNotMatch(src, /<img\b|<video\b|<audio\b|new Image\b/, `${rel}: no media loads`);
  assert.doesNotMatch(src, /import\s*\(/, `${rel}: no dynamic import`);
  assert.doesNotMatch(src, /https?:\/\//, `${rel}: no remote URL`);
}

test('M3 steering chat: both module files exist', () => {
  assert.ok(existsSync(join(pkgDir, STEERING)), 'SteeringChat.tsx present');
  assert.ok(existsSync(join(pkgDir, COMPOSER)), 'SubscriptionsComposer.tsx present');
});

test('M3 steering chat labels every bubble with its role', () => {
  const src = read(STEERING);
  for (const role of ['Owner', 'Architect', 'Worker', 'System']) {
    assert.match(src, new RegExp(`role: '${role}'`), `${role} message data`);
    assert.match(src, /className="steering-role"/, 'visible role label element');
  }
  assert.match(src, /data-role=\{entry\.message\.role\}/, 'bubble carries its role');
  // Roles appear in the recorded-steering order: System lease, Owner note,
  // System delivery, Worker result, Architect review.
  const order = ['System', 'Owner', 'Worker', 'Architect'].map((r) =>
    src.indexOf(`role: '${r}'`),
  );
  assert.ok(order.every((i, k) => i >= 0 && (k === 0 || i > order[k - 1])), `role order ${order}`);
});

test('M3 steering chat has a skip-animation control and a replay control', () => {
  const src = read(STEERING);
  assert.match(src, /data-steering-skip/, 'skip control marker');
  assert.match(src, /Skip animation/, 'skip control label');
  assert.match(src, /data-steering-replay/, 'replay control marker');
  assert.match(src, /Replay/, 'replay control label');
  // Real buttons: keyboard reach (Tab) + Enter/Space activation by default.
  assert.match(src, /<button[^>]*type="button"[^>]*data-steering-skip/, 'skip is a real button');
  assert.match(src, /<button[^>]*type="button"[^>]*data-steering-replay/, 'replay is a real button');
  // Skipping reveals the full transcript: state flips to the shown end state.
  assert.match(src, /'shown'/, 'shown end state');
});

test('M3 steering chat types with a caret, and shows end state instantly under reduced motion', () => {
  const src = read(STEERING);
  assert.match(src, /setInterval/, 'typing interval');
  assert.match(src, /clearInterval/, 'interval cleanup');
  assert.match(src, /matchMedia\('\(prefers-reduced-motion: reduce\)'\)/, 'reduced-motion check');
  assert.match(src, /className="steering-caret" aria-hidden="true"/, 'caret is decorative');
});

test('M3 steering chat is labelled as recreated from a real run, and the evidence exists', () => {
  const src = read(STEERING);
  assert.match(src, /Recreated from a real run/, 'recreated-run label');
  assert.ok(src.includes(EVIDENCE_PATH), 'evidence path cited');
  assert.ok(existsSync(join(repoDir, EVIDENCE_PATH)), `evidence file exists: ${EVIDENCE_PATH}`);
  assert.match(src, /className="module-illustration-label"/, 'visible illustration label');
});

test('M3 steering chat makes no network requests and carries no forbidden claims', () => {
  const src = read(STEERING);
  assertNoNetwork(src, STEERING);
  assert.doesNotMatch(src, /free forever|forever free|guaranteed free|always free|100%\s*free/i);
  assert.doesNotMatch(src, /<img\b.*logo|logo.*\.svg/i, 'no third-party logo imagery');
});

// Mind the honest S2 caveat: a note posted mid-run waits for the next
// checkpoint (R-K15 finding F3); the copy must not promise instant delivery.
test('M3 steering chat caveats mid-run delivery honestly', () => {
  const src = read(STEERING);
  assert.match(src, /waits for the worker's next checkpoint/, 'checkpoint caveat');
});

const TOOL_IDS = [
  'claude-code',
  'codex',
  'gemini-cli',
  'grok',
  'opencode-gateway',
  'local-models',
] as const;

test('M6 composer lists the design.md tools as native checkboxes in a fieldset', () => {
  const src = read(COMPOSER);
  for (const id of TOOL_IDS) {
    assert.match(src, new RegExp(`id: '${id}'`), `${id} tool data`);
  }
  for (const name of ['Claude Code', 'Codex', 'Gemini CLI', 'Grok', 'OpenCode + gateway']) {
    assert.ok(src.includes(name), `tool named as text: ${name}`);
  }
  assert.match(src, /<fieldset/, 'fieldset groups the tools');
  assert.match(src, /<legend/, 'legend labels the group');
  assert.match(src, /type="checkbox"/, 'native checkbox inputs (keyboard operable)');
  assert.match(src, /checked=\{selected\.has\(tool\.id\)\}/, 'checked state bound to selection');
  assert.match(src, /onChange/, 'change handler toggles selection');
});

test('M6 composer lane diagram marks selected lanes active and unselected idle', () => {
  const src = read(COMPOSER);
  assert.match(src, /role="img"/, 'diagram has an accessible name');
  assert.match(src, /aria-label=\{`Lane diagram/, 'diagram name summarises the selection');
  assert.match(src, /is-active/, 'selected lane class');
  assert.match(src, /is-idle/, 'unselected lane class');
  assert.match(src, /One DevWeft queue/, 'single queue hub');
  assert.match(src, /aria-live="polite"/, 'selection summary announced');
  assert.match(src, /No tools selected/, 'empty-selection state');
});

test('M6 composer states routing-only honesty: no account pooling, roles by merit', () => {
  const src = read(COMPOSER);
  assert.match(src, /does not pool or share accounts/, 'no pooling claim');
  assert.match(src, /provider's terms/, 'provider terms respected');
  assert.match(src, /assigned by merit and availability/, 'roles by merit line');
  assert.match(src, /never shows prices/, 'no-prices line');
});

test('M6 composer shows no price figures, makes no network requests, claims no permanent-free models', () => {
  const src = read(COMPOSER);
  assert.doesNotMatch(src, /\$\s*\d|€\s*\d|£\s*\d|\bUSD\b|\bper month\b|\/\s*mo\b/i, 'no price figures');
  assertNoNetwork(src, COMPOSER);
  assert.doesNotMatch(src, /free forever|forever free|guaranteed free|always free|100%\s*free/i);
  assert.doesNotMatch(src, /<img\b.*logo|logo.*\.svg/i, 'no third-party logo imagery');
});

test('M3+M6 CSS: brand tokens only, caret blink, static fully-visible under reduced motion', () => {
  const css = read('src/styles.css');
  const block = css.slice(css.indexOf('/* website-v2 modules M3+M6 (R-J05e) */'));
  assert.ok(block.length > 0, 'M3+M6 style block present at end of stylesheet');
  assert.match(block, /\.steering-chat/, 'steering chat styles');
  assert.match(block, /\.steering-role/, 'role label styles');
  assert.match(block, /@keyframes steering-caret-blink/, 'caret blink keyframes');
  assert.match(block, /\.subscriptions-composer/, 'composer styles');
  assert.match(block, /\.composer-lane\.is-active/, 'active lane styles');
  assert.match(block, /\.composer-lane\.is-idle/, 'idle lane styles');
  assert.match(block, /input\[type="checkbox"\]:focus-visible/, 'visible checkbox focus ring');
  // Reduced motion: caret still, bubbles static and fully visible.
  assert.match(
    block,
    /@media \(prefers-reduced-motion: reduce\) \{[\s\S]*\.steering-chat \.steering-caret\s*\{[^}]*animation: none;[\s\S]*opacity: 1;/,
  );
  assert.match(
    block,
    /@media \(prefers-reduced-motion: reduce\) \{[\s\S]*\.steering-bubble\s*\{[^}]*animation: none;[\s\S]*opacity: 1;/,
  );
  // Locked tokens only: no off-palette hues, no gradients, no web fonts.
  assert.doesNotMatch(block, /violet|purple|lavender/i);
  assert.doesNotMatch(block, /gradient/i);
  assert.doesNotMatch(block, /fonts\.googleapis|https?:\/\//);
  assert.doesNotMatch(block, /box-shadow:\s*0 0/);
});

test('M3 mounts on How it works after the TUI section; M6 mounts on Providers before merit ordering', () => {
  const how = read('src/pages/HowItWorks.tsx');
  assert.match(how, /import \{ SteeringChat \} from '\.\.\/components\/modules\/SteeringChat\.tsx';/);
  assert.match(how, /<SteeringChat \/>/);
  assert.ok(how.indexOf('<TuiStage />') < how.indexOf('<SteeringChat />'), 'chat after TUI section');
  assert.ok(how.indexOf('<SteeringChat />') < how.indexOf('how-closing'), 'chat before closing');

  const providers = read('src/pages/Providers.tsx');
  assert.match(
    providers,
    /import \{ SubscriptionsComposer \} from '\.\.\/components\/modules\/SubscriptionsComposer\.tsx';/,
  );
  assert.match(providers, /<SubscriptionsComposer \/>/);
  assert.ok(providers.indexOf('provider-lanes') < providers.indexOf('<SubscriptionsComposer />'), 'composer after lanes');
  assert.ok(
    providers.indexOf('<SubscriptionsComposer />') < providers.indexOf('How a worker gets picked'),
    'composer before merit ordering',
  );
});
