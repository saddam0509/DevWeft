// Open source + Get started contract (M14 tasks 5.1–5.2; DW-001/
// DW-003/DW-024; ADR-028/035): licence/telemetry/no-subscription
// strings on the Open source page, absolute GitHub CTAs on Get
// started and Open source, footer repo link intact, M14-05 styles.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const pkgDir = join(dirname(fileURLToPath(import.meta.url)), '..');

function read(rel: string): string {
  return readFileSync(join(pkgDir, rel), 'utf8');
}

function hrefsOf(source: string): string[] {
  return [...source.matchAll(/href="([^"]+)"/g)].map((m) => m[1]!);
}

const README_URL = 'https://github.com/saddam0509/DevWeft/blob/docs/foundation/README.md';
const FIRST_10_URL =
  'https://github.com/saddam0509/DevWeft/blob/docs/foundation/docs/operations/FIRST-10-MINUTES.md';
const REPO_URL = 'https://github.com/saddam0509/DevWeft';
// R-J07 (website-v2-story 3.4): Get started also links the hash-routed
// Learn page — the spec requires the learn link from get-started.
const LEARN_HREF = '#/learn';

test('OpenSource page pins Apache-2.0, no telemetry and human merge ownership', () => {
  const page = read('src/pages/OpenSource.tsx');
  assert.match(page, /<h1[^>]*>\s*Open source\s*<\/h1>/);
  assert.match(page, /data-page-id="open-source"/);
  assert.match(page, /Apache-2\.0/);
  assert.match(page, /No telemetry/);
  assert.match(page, /no usage statistics, crash reports or identifiers leave\s+your machine/i);
  assert.match(page, /no mandatory paid\s+DevWeft\s+subscription/i);
  assert.match(page, /no mandatory cloud account/i);
  assert.match(page, /human owns\s+the merge/i);
  assert.match(page, /protected branches never merge without you/i);
  assert.match(page, /free and open for everyone/i);
  // No forever-free promise about third-party providers (ADR-021/DESIGN spine).
  assert.match(page, /no promise about what any provider charges/i);
  assert.doesNotMatch(page, /free forever|guaranteed free|always free|forever-free/i);
  assert.doesNotMatch(page, /being built/i);
});

test('OpenSource page links the repo and the README with absolute GitHub URLs', () => {
  const page = read('src/pages/OpenSource.tsx');
  const hrefs = hrefsOf(page);
  assert.ok(hrefs.includes(REPO_URL), `repo link in: ${hrefs.join(', ')}`);
  assert.ok(hrefs.includes(README_URL), `README link in: ${hrefs.join(', ')}`);
  for (const href of hrefs) {
    assert.match(href, /^https:\/\/github\.com\/saddam0509\/DevWeft(?:\/|$)/, href);
    assert.doesNotMatch(href, /^\.\.|^\//, href);
  }
});

test('GetStarted page pins both absolute CTA hrefs (README + First 10 minutes)', () => {
  const page = read('src/pages/GetStarted.tsx');
  const hrefs = hrefsOf(page);
  assert.deepEqual(hrefs, [README_URL, FIRST_10_URL, LEARN_HREF]);
  assert.match(page, /data-page-id="get-started"/);
  assert.match(page, /<h1[^>]*>\s*Get started\s*<\/h1>/);
  assert.doesNotMatch(page, /being built/i);
});

test('GetStarted outline points at the README quick start without secrets', () => {
  const page = read('src/pages/GetStarted.tsx');
  // Install outline steps + fenced sample commands from the README.
  assert.match(page, /npm ci --ignore-scripts/);
  assert.match(page, /npm run web:build/);
  assert.match(page, /DEVWEFT_HOME/);
  assert.match(page, /dw doctor/);
  assert.match(page, /dw serve/);
  assert.match(page, /no paid model call needed/i);
  // The sample must not smuggle credentials or paid-model endpoints in.
  assert.doesNotMatch(page, /api[_-]?key|token\s*=|password\s*=|sk-[A-Za-z0-9]/i);
});

test('footer still links the GitHub repository (M14-05 fence)', () => {
  const footer = read('src/components/Footer.tsx');
  assert.match(footer, /href="https:\/\/github\.com\/saddam0509\/DevWeft"/);
  assert.match(footer, /Apache-2\.0/);
  assert.match(footer, /No tracking on this site/);
});

test('M14-05 styles use locked tokens only (no violet, no Google Fonts)', () => {
  const css = read('src/styles.css');
  assert.match(css, /\/\* M14-05/);
  for (const cls of ['oss-principles', 'install-steps', 'install-sample']) {
    assert.match(css, new RegExp(`\\.${cls}\\b`), cls);
  }
  const start = css.indexOf('/* M14-05');
  assert.ok(start >= 0, 'M14-05 block exists');
  // Integrated styles append M14-05 at EOF (no trailing Placeholder marker).
  const end = css.indexOf('/* Placeholder pages', start);
  const m1405 = css.slice(start, end === -1 ? undefined : end);
  assert.doesNotMatch(m1405, /fonts\.googleapis\.com|fonts\.gstatic\.com/);
  assert.doesNotMatch(m1405, /violet|purple|lavender/i);
  assert.match(m1405, /var\(--p-accent\)/);
  assert.match(m1405, /var\(--p-surface\)/);
});
