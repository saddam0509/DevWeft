// Router + shell contract (M14 tasks 1.2-1.4; DW-001/DW-003/DW-024;
// ADR-019/028/035): hash routes for every explainer destination,
// shared chrome with one main landmark, DESIGN.md tokens in CSS,
// verified product screenshots under public/product/.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const pkgDir = join(dirname(fileURLToPath(import.meta.url)), '..');

function read(rel: string): string {
  return readFileSync(join(pkgDir, rel), 'utf8');
}

// website-v2-story task 1.1: the v2 route map. The retired
// audiences/architecture/providers/platforms routes are gone from
// ROUTES and redirect via router-core (foundation-v2.test.ts).
const EXPECTED_ROUTES = [
  ['home', '/'],
  ['product-tour', '/product-tour'],
  ['how-it-works', '/how-it-works'],
  ['for-students', '/for-students'],
  ['for-professionals', '/for-professionals'],
  ['security-and-honesty', '/security-and-honesty'],
  ['get-started', '/get-started'],
  ['open-source', '/open-source'],
] as const;

test('hash router declares every explainer route id and path', () => {
  const app = read('src/App.tsx');
  for (const [id, path] of EXPECTED_ROUTES) {
    assert.match(app, new RegExp(`id:\\s*['"]${id}['"]`), id);
    assert.match(app, new RegExp(`path:\\s*['"]${path.replace(/\//g, '\\/')}['"]`), path);
  }
  // App wires the router into the shared shell (no full-reload pages).
  assert.match(app, /useHashRoute\(ROUTES\)/);
  assert.match(app, /<Shell\b/);
  const router = read('src/router.tsx');
  assert.match(router, /window\.addEventListener\(['"]hashchange['"]/);
  // parseHash lives in the pure router-core module (website-v2-story
  // 1.1); router.tsx re-exports it for existing importers.
  assert.match(router, /export \{ parseHash/);
  assert.match(read('src/router-core.ts'), /export function parseHash/);
});

test('shared chrome: skip link, primary nav, footer with GitHub link', () => {
  const skip = read('src/components/SkipLink.tsx');
  assert.match(skip, /href="#main-content"/);
  assert.match(skip, /Skip to content/);

  const nav = read('src/components/Nav.tsx');
  assert.match(nav, /aria-label="Primary"/);
  assert.match(nav, /href=\{`#\$\{route\.path\}`\}/);
  assert.match(nav, /aria-current=\{route\.path === currentPath \? 'page' : undefined\}/);
  assert.match(nav, /aria-expanded=\{open\}/);

  const footer = read('src/components/Footer.tsx');
  assert.match(footer, /https:\/\/github\.com\/saddam0509\/DevWeft/);
  assert.match(footer, /Apache-2\.0/);
  assert.match(footer, /No tracking on this site/);

  const shell = read('src/components/Shell.tsx');
  assert.match(shell, /<main className="site-main" id="main-content">/);
  // Count the real JSX tag; the file comment also names the element.
  assert.equal((shell.match(/<main className=/g) ?? []).length, 1);
});

test('route page exists for every non-home route with page marker', () => {
  // M14 page tasks replace PlaceholderPage stubs with real screens that
  // keep the route id as data-page-id (placeholders used pageId=).
  const pages: Record<string, string> = {
    'product-tour': 'src/pages/ProductTour.tsx',
    'how-it-works': 'src/pages/HowItWorks.tsx',
    'for-students': 'src/pages/ForStudents.tsx',
    'for-professionals': 'src/pages/ForProfessionals.tsx',
    'security-and-honesty': 'src/pages/SecurityAndHonesty.tsx',
    'open-source': 'src/pages/OpenSource.tsx',
    'get-started': 'src/pages/GetStarted.tsx',
  };
  for (const [id, file] of Object.entries(pages)) {
    assert.ok(existsSync(join(pkgDir, file)), file);
    const src = read(file);
    const marker = new RegExp(`(?:pageId|data-page-id)="${id.replace(/-/g, '\\-')}"`);
    assert.match(src, marker, file);
    assert.doesNotMatch(src, /PlaceholderPage/, file);
  }
  assert.ok(existsSync(join(pkgDir, 'src/pages/Home.tsx')), 'home page');
  // M15-01 hygiene: the placeholder scaffold module is deleted — every
  // route renders its dedicated page and the router wires none of the
  // dead shell that M14 shipped.
  assert.ok(!existsSync(join(pkgDir, 'src/pages/PlaceholderPage.tsx')), 'no placeholder module');
});

test('DESIGN tokens: shared brand dark ground and Electric accent, 6/10px radius', () => {
  const css = read('src/styles.css');
  assert.match(css, /--p-bg:\s*#090e1c/);
  assert.match(css, /--p-surface:\s*#111a2c/);
  assert.match(css, /--p-ink:\s*#f1f5ff/);
  assert.match(css, /--p-muted:\s*#8597b5/);
  assert.match(css, /--p-accent:\s*#2563eb/);
  assert.match(css, /--p-accent-ink:\s*#ffffff/);
  assert.match(css, /--p-line:\s*#2a3852/);
  assert.match(css, /--radius-control:\s*6px/);
  assert.match(css, /--radius-frame:\s*10px/);
  assert.doesNotMatch(css, /fonts\.googleapis\.com|fonts\.gstatic\.com/);
  // R-G01 retired the violet ban: Violet #8B5CF6 is a brand primitive
  // (decorative accent only), so the blanket word-ban is gone; the
  // former pine/ochre hexes must not reappear as tokens.
  assert.doesNotMatch(css, /#0c1210|#d9a441/i);
});

test('reduced-motion kill-switch disables transitions and animations', () => {
  const css = read('src/styles.css');
  assert.match(
    css,
    /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[\s\S]*transition:\s*none\s*!important[\s\S]*animation:\s*none\s*!important/,
  );
});

test('verified product screenshots ship under public/product via assets.ts', () => {
  for (const file of ['dashboard-1440-dark.png', 'setup-detect-1440-dark.png']) {
    const path = join(pkgDir, 'public', 'product', file);
    assert.ok(existsSync(path), file);
    assert.ok(readFileSync(path).length > 0, `${file} is non-empty`);
  }
  const assets = read('src/assets.ts');
  assert.match(assets, /dashboardDark:\s*'\/product\/dashboard-1440-dark\.png'/);
  assert.match(assets, /setupDetectDark:\s*'\/product\/setup-detect-1440-dark\.png'/);
  // Home references the dashboard screenshot through the assets module
  // (R-J05c: the Hero recording slot and the see-it chapter).
  const homeComposed =
    read('src/components/Hero.tsx') + read('src/components/chapters/SeeItWork.tsx');
  assert.match(homeComposed, /PRODUCT_ASSETS\.dashboardDark/);
});
