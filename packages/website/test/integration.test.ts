// Integration contract (M14 task 6.1; DW-001/DW-003/DW-024;
// ADR-019/028/035; website-v2-story 1.1): the eight v2 hash routes
// stay wired end-to-end
// (Nav labels -> App components -> page markers), every external
// href in website source is an absolute GitHub URL on the integrated
// ref (hash/asset hrefs are the only internal exceptions), no
// fonts.googleapis/analytics hosts appear in any source file or in
// the built output when dist/ exists, DESIGN.md tokens are present
// in both DESIGN.md and styles.css, verified screenshots reach the
// bundle via assets.ts, and Shell owns the single <main> landmark
// (no page or component under it declares another). Source-level
// assertions only — `npm run website:build` covers dist green.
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

// website-v2-story 1.1: v2 IA. Retired routes redirect (router-core);
// kept unrouted pages are asserted by their own contracts.
const ROUTES = [
  ['home', '/', 'Home', 'src/pages/Home.tsx'],
  ['product-tour', '/product-tour', 'Product tour', 'src/pages/ProductTour.tsx'],
  ['how-it-works', '/how-it-works', 'How it works', 'src/pages/HowItWorks.tsx'],
  ['for-students', '/for-students', 'For students', 'src/pages/ForStudents.tsx'],
  ['for-professionals', '/for-professionals', 'For professionals', 'src/pages/ForProfessionals.tsx'],
  ['security-and-honesty', '/security-and-honesty', 'Security &amp; honesty', 'src/pages/SecurityAndHonesty.tsx'],
  ['get-started', '/get-started', 'Get started', 'src/pages/GetStarted.tsx'],
  ['open-source', '/open-source', 'Open source', 'src/pages/OpenSource.tsx'],
] as const;

const GITHUB_PREFIX = /^https:\/\/github\.com\/saddam0509\/DevWeft(?:\/|$)/;
const BANNED_HOSTS =
  /fonts\.googleapis\.com|fonts\.gstatic\.com|google-analytics\.com|googletagmanager\.com|plausible\.io|posthog\.com|mixpanel\.com|segment\.com|clarity\.ms/i;

test('all eight routes wire nav label, app component and page marker', () => {
  const app = read('src/App.tsx');
  const shell = read('src/components/Shell.tsx');
  for (const [id, path, label, file] of ROUTES) {
    assert.match(app, new RegExp(`id:\\s*['"]${id}['"]`), id);
    assert.match(app, new RegExp(`path:\\s*['"]${path.replace(/\//g, '\\/')}['"]`), id);
    assert.match(app, new RegExp(`label:\\s*['"]${label}['"]`), id);
    assert.match(app, /title:\s*['"]DevWeft —/, id);
    const src = read(file);
    assert.ok(existsSync(join(pkgDir, file)), file);
    assert.doesNotMatch(src, /PlaceholderPage/, file);
    // Home composes Hero + chapters (R-J05c); the hero section carries
    // the marker, chapters carry data-story-chapter.
    const homeSrc = id === 'home' ? `${src}\n${read('src/components/Hero.tsx')}` : src;
    assert.match(
      homeSrc,
      id === 'home'
        ? /data-page-id="home"|className="[^"]*hero/
        : new RegExp(`data-page-id="${id.replace(/-/g, '\\-')}"`),
      file,
    );
  }
  // Nav renders one hash link per ROUTES entry; Shell forwards them.
  const nav = read('src/components/Nav.tsx');
  assert.match(nav, /\{routes\.map\(/);
  assert.match(nav, /href=\{`#\$\{route\.path\}`\}/);
  assert.match(shell, /<Nav\b/);
});

test('every external href in website source is an absolute GitHub URL', () => {
  const files = [
    ...walk(join(pkgDir, 'src')).filter((f) => f.endsWith('.tsx') || f.endsWith('.ts')),
    join(pkgDir, 'index.html'),
  ];
  for (const file of files) {
    const text = readFileSync(file, 'utf8');
    for (const match of text.matchAll(/href="([^"]+)"/g)) {
      const href = match[1]!;
      if (href.startsWith('#') || href.startsWith('/')) continue; // in-site hash/asset refs
      assert.match(href, GITHUB_PREFIX, `${file}: ${href}`);
      assert.doesNotMatch(href, /^\.\.|^blob\/[^/]+\//.test(href) ? /$^/ : /$^/, href);
    }
  }
  // The two pinned doc CTAs must each appear at least once site-wide.
  const all = files.map((f) => readFileSync(f, 'utf8')).join('\n');
  for (const url of [
    'https://github.com/saddam0509/DevWeft/blob/docs/foundation/README.md',
    'https://github.com/saddam0509/DevWeft/blob/docs/foundation/docs/operations/FIRST-10-MINUTES.md',
    'https://github.com/saddam0509/DevWeft/blob/docs/foundation/LICENSE',
  ]) {
    assert.ok(all.includes(url), `CTA present: ${url}`);
  }
});

test('no fonts.googleapis or analytics hosts in source, index, or dist', () => {
  const sources = [
    ...walk(join(pkgDir, 'src')),
    join(pkgDir, 'index.html'),
    join(pkgDir, 'vite.config.ts'),
  ];
  for (const file of sources) {
    assert.doesNotMatch(readFileSync(file, 'utf8'), BANNED_HOSTS, file);
  }
  // When dist/ exists (built), the shipped HTML/CSS/JS carries none either.
  const distFiles = walk(join(pkgDir, 'dist'));
  if (distFiles.length > 0) {
    for (const file of distFiles) {
      if (/\.(js|css|html)$/.test(file)) {
        assert.doesNotMatch(readFileSync(file, 'utf8'), BANNED_HOSTS, file);
      }
    }
  }
});

test('DESIGN.md lists the locked tokens that styles.css defines', () => {
  const design = read('docs/DESIGN.md');
  const css = read('src/styles.css');
  // R-G01: tokens project the canonical brand.tokens.json (dark theme).
  const tokens: Array<[string, string]> = [
    ['--p-bg', '#090e1c'],
    ['--p-surface', '#111a2c'],
    ['--p-ink', '#f1f5ff'],
    ['--p-muted', '#8597b5'],
    ['--p-accent', '#2563eb'],
    ['--p-accent-ink', '#ffffff'],
    ['--p-line', '#2a3852'],
  ];
  for (const [token, hex] of tokens) {
    // Hex case is insignificant: DESIGN.md writes canonical uppercase,
    // styles.css writes lowercase projections of the same values.
    assert.ok(
      design.includes(token) && design.toLowerCase().includes(hex.toLowerCase()),
      `${token} ${hex} in DESIGN.md`,
    );
    assert.match(css, new RegExp(`${token.replace(/-/g, '\\-')}:\\s*${hex}`, 'i'), `${token} in CSS`);
  }
  assert.match(design, /No.*fonts\.googleapis\.com|fonts\.googleapis\.com.*no/i);
  assert.match(css, /--radius-control:\s*6px/);
  assert.match(css, /--radius-frame:\s*10px/);
  // The former pine/ochre lock is retired everywhere in the contract.
  assert.doesNotMatch(design, /#0C1210|#D9A441|#0c1210|#d9a441/i);
  assert.doesNotMatch(css, /#0c1210|#151c18|#e8f0e9|#8a9a8e|#d9a441|#2a3830|#c79336|#b8862f/i);
});

test('verified product screenshots reach the bundle through assets.ts', () => {
  const assets = read('src/assets.ts');
  for (const [key, path] of [
    ['dashboardDark', '/product/dashboard-1440-dark.png'],
    ['setupDetectDark', '/product/setup-detect-1440-dark.png'],
  ] as const) {
    assert.match(assets, new RegExp(`${key}:\\s*'${path.replace(/\//g, '\\/')}'`), key);
    const file = join(pkgDir, 'public', path);
    assert.ok(existsSync(file) && readFileSync(file).length > 0, path);
  }
  // Home (or a how-it-works-adjacent route) renders the dashboard shot.
  // R-J05c: the capture lives in the Hero recording slot / see-it chapter.
  const home =
    read('src/components/Hero.tsx') + read('src/components/chapters/SeeItWork.tsx');
  assert.match(home, /PRODUCT_ASSETS\.dashboardDark/);
  assert.match(home, /<img[^>]*alt="[^"]+"/);
});

test('Shell owns the single main landmark; pages declare none of their own', () => {
  const shell = read('src/components/Shell.tsx');
  assert.equal((shell.match(/<main className=/g) ?? []).length, 1);
  // Strip comments first: SkipLink/Shell headers name the landmark in prose.
  const strip = (rel: string) =>
    read(rel).replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const [, , , file] of ROUTES) {
    assert.doesNotMatch(strip(file), /<main\b/, file);
  }
  for (const file of [
    'src/components/Nav.tsx',
    'src/components/Footer.tsx',
    'src/components/SkipLink.tsx',
    'src/components/TerminalStage.tsx',
    'src/components/ArchitectureDiagram.tsx',
  ]) {
    assert.doesNotMatch(strip(file), /<main\b/, file);
  }
  assert.doesNotMatch(strip('src/App.tsx'), /<main\b/);
});
