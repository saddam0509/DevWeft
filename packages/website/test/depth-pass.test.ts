// M16 website-depth-pass integration contract (tasks 3.4 + 4.1;
// openspec/changes/website-depth-pass/specs/website/spec.md;
// DW-001/DW-003/DW-024; ADR-019/020/028/029/035): verified screenshot
// gallery, live HTML fragment, TUI stage, one data-moment per
// explainer page, no third-party GIF/fonts hosts, reduced-motion
// kill-switch. Source-level assertions only — `website:build`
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
// R-J07 (website-v2-story 3.4): Get started also links the hash-routed
// Learn page — the spec requires the learn link from get-started.
const LEARN_HREF = '#/learn';

// DESIGN.md / design.md moment ids for the routed explainer
// pages. website-v2-story 1.1 retired Audiences/Architecture/
// Providers/Platforms as routes (pages kept on disk, unrouted, so
// their assertions below read the kept files directly); the
// routed pages check their moments here.
const EXPLOINER_MOMENTS: Record<string, string> = {
  'src/pages/HowItWorks.tsx': 'pinned-chapters',
  'src/pages/OpenSource.tsx': 'licence-reveal',
  'src/pages/GetStarted.tsx': 'cta-enter',
};

// All routed pages listed here must carry their moment.
const OWN_PAGES = new Set(['src/pages/HowItWorks.tsx', 'src/pages/OpenSource.tsx', 'src/pages/GetStarted.tsx']);

test('M16: at least six product PNGs on disk, each listed in assets.ts', () => {
  const productDir = join(pkgDir, 'public/product');
  const pngs = readdirSync(productDir).filter((name) => name.endsWith('.png'));
  assert.ok(pngs.length >= 6, `expected >=6 PNGs in public/product, found ${pngs.length}: ${pngs.join(', ')}`);
  const assets = read('src/assets.ts');
  for (const name of pngs) {
    assert.ok(assets.includes(name), `assets.ts lists ${name}`);
    assert.ok(existsSync(join(productDir, name)), `${name} exists on disk`);
  }
  // Every declared asset path resolves to a file on disk.
  const declared = [...assets.matchAll(/'\/product\/([^']+\.png)'/g)].map((m) => m[1]!);
  assert.ok(declared.length >= 6, `assets.ts declares >=6 PNGs, found ${declared.length}`);
  for (const name of declared) {
    assert.ok(existsSync(join(productDir, name)), `declared asset ${name} exists on disk`);
    assert.ok(pngs.includes(name), `declared asset ${name} is in public/product`);
  }
});

test('M16: live UI fragment and TUI stage markers are present in src', () => {
  const srcFiles = walk(join(pkgDir, 'src')).filter((f) => /\.(ts|tsx)$/.test(f));
  const all = srcFiles.map((f) => readFileSync(f, 'utf8')).join('\n');
  assert.match(all, /data-ui-fragment=/, 'data-ui-fragment present');
  assert.match(all, /data-tui-stage/, 'data-tui-stage present');
  // Components exist and carry the markers inside app-frame chrome.
  assert.match(read('src/components/UiFragment.tsx'), /className="app-frame ui-fragment"[^>]*data-ui-fragment=/);
  assert.match(read('src/components/TuiStage.tsx'), /className="app-frame tui-stage"[^>]*data-tui-stage/);
});

test('M16: every explainer page has data-moment (own pages strict, siblings pending-tolerant)', () => {
  const pending: string[] = [];
  for (const [rel, moment] of Object.entries(EXPLOINER_MOMENTS)) {
    const page = read(rel);
    const has = page.includes(`data-moment="${moment}"`);
    if (OWN_PAGES.has(rel)) {
      assert.ok(has, `${rel} declares data-moment="${moment}"`);
    } else if (!has) {
      pending.push(`${rel} (awaiting ${moment})`);
    }
    // No page may declare a foreign moment id.
    for (const [, other] of Object.entries(EXPLOINER_MOMENTS)) {
      if (other !== moment) {
        assert.ok(!page.includes(`data-moment="${other}"`), `${rel} must not carry ${other}`);
      }
    }
  }
  if (pending.length > 0) {
    // Sibling workers (Home/How/Arch) land their moments separately;
    // note the outstanding pages instead of failing this worker's tree.
    console.log(`M16 depth-pass: sibling moments pending: ${pending.join('; ')}`);
  }
});

test('M16: no third-party GIF or Google Fonts hosts in website src', () => {
  const banned = /giphy|tenor|fonts\.googleapis/i;
  for (const file of walk(join(pkgDir, 'src'))) {
    const text = readFileSync(file, 'utf8');
    assert.doesNotMatch(text, banned, file);
  }
});

test('M16: reduced-motion block forces animation:none', () => {
  const css = read('src/styles.css');
  const killSwitch =
    /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[\s\S]*?\*\s*,\s*\*::before\s*,\s*\*::after\s*\{[^}]*animation:\s*none\s*!important/;
  assert.match(css, killSwitch, 'global reduced-motion kill-switch forces animation:none');
  // M16-04 moments are static under reduced motion.
  const block = css.slice(css.indexOf('/* M16-04 platforms/tests */'));
  assert.ok(block.length > 0, 'M16-04 block present');
  assert.match(block, /@media \(prefers-reduced-motion: reduce\) \{[\s\S]*animation: none/);
});

test('M16: Platforms content keeps Windows L0 honesty (kept unrouted page)', () => {
  // website-v2-story 1.1 retires /platforms (redirecting to the
  // how-it-works anchor + security page); the page file stays on
  // disk with its honesty copy intact.
  const page = read('src/pages/Platforms.tsx');
  assert.match(page, /data-moment="os-matrix"/);
  assert.match(page, /Windows L0 disclosure/);
  assert.match(page, /L0 only/);
  assert.match(page, /reduced isolation/i);
  assert.match(page, /no L1 or L2/i);
});

test('M16: OpenSource licence-reveal keeps Apache-2.0 / no telemetry / free-for-everyone', () => {
  const page = read('src/pages/OpenSource.tsx');
  assert.match(page, /data-moment="licence-reveal"/);
  assert.match(page, /Apache-2\.0/);
  assert.match(page, /No telemetry/);
  assert.match(page, /free and open for everyone/i);
});

test('M16: GetStarted cta-enter keeps absolute GitHub CTAs and settings PNG', () => {
  const page = read('src/pages/GetStarted.tsx');
  assert.match(page, /data-moment="cta-enter"/);
  const hrefs = [...page.matchAll(/href="([^"]+)"/g)].map((m) => m[1]!);
  assert.deepEqual(hrefs, [README_URL, FIRST_10_URL, LEARN_HREF]);
  assert.match(page, /PRODUCT_ASSETS\.settingsDark/);
});
