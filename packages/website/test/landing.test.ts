// Landing contract (M13, DW-001/DW-003/DW-024; ADR-019/028/035):
// brand-first hero, one main landmark, in-repo CTA, original assets,
// no telemetry scripts. Node built-in test runner, no new deps.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const pkgDir = join(dirname(fileURLToPath(import.meta.url)), '..');

function read(rel: string): string {
  return readFileSync(join(pkgDir, rel), 'utf8');
}

// R-J05c story home: Home composes Hero + the eight chapter components.
const HOME_FILES = [
  'src/pages/Home.tsx',
  'src/components/Hero.tsx',
  'src/components/chapters/Problem.tsx',
  'src/components/chapters/Why.tsx',
  'src/components/chapters/Idea.tsx',
  'src/components/chapters/SeeItWork.tsx',
  'src/components/chapters/Students.tsx',
  'src/components/chapters/Professionals.tsx',
  'src/components/chapters/Trust.tsx',
  'src/components/chapters/Start.tsx',
] as const;

function homeComposed(): string {
  return HOME_FILES.map(read).join('\n');
}

test('package manifest reuses the exact @devweft/web React/Vite pins', () => {
  const site = JSON.parse(read('package.json')) as {
    name: string; private: boolean; license: string;
    engines: { node: string };
    dependencies: Record<string, string>;
    devDependencies: Record<string, string>;
  };
  const web = JSON.parse(
    readFileSync(join(pkgDir, '..', 'web', 'package.json'), 'utf8'),
  ) as typeof site;
  assert.equal(site.name, '@devweft/website');
  assert.equal(site.private, true);
  assert.equal(site.license, 'Apache-2.0');
  assert.equal(site.engines.node, '>=24');
  for (const key of ['react', 'react-dom']) {
    assert.equal(site.dependencies[key], web.dependencies[key], key);
  }
  for (const key of ['@types/react', '@types/react-dom', '@vitejs/plugin-react', 'typescript', 'vite']) {
    assert.equal(site.devDependencies[key], web.devDependencies[key], key);
  }
  assert.deepEqual(Object.keys(site.dependencies).sort(), ['react', 'react-dom']);
});

test('vite config builds static output to dist', () => {
  const cfg = read('vite.config.ts');
  assert.match(cfg, /outDir:\s*['"]dist['"]/);
  assert.match(cfg, /@vitejs\/plugin-react/);
});

test('document title contains DevWeft and there is exactly one main landmark', () => {
  const html = read('index.html');
  const title = /<title>([^<]*)<\/title>/.exec(html)?.[1] ?? '';
  assert.ok(title.includes('DevWeft'), `title: ${title}`);
  // M14: the single <main> landmark lives in the shared Shell chrome.
  // Count the real JSX tag; the file comment also names the element.
  const shell = read('src/components/Shell.tsx');
  const mains = shell.match(/<main className=/g) ?? [];
  assert.equal(mains.length, 1);
  assert.doesNotMatch(read('src/App.tsx'), /<main\b/);
});

test('hero presents DevWeft as the primary brand signal with a text wordmark (R-J01 §02, v2 1.2)', () => {
  const nav = read('src/components/Nav.tsx');
  const footer = read('src/components/Footer.tsx');
  const home = homeComposed();
  // website-v2-story 1.2: the lockup is the R-H20 BrandIcon +
  // live <Wordmark/> components (was the inline brand-name span).
  assert.match(nav, /<BrandIcon\b/);
  assert.match(nav, /<Wordmark\s*\/>/);
  assert.match(read('src/components/brand.tsx'), /brand-wordmark-weft/);
  assert.match(footer, /footer-wordmark-text/);
  assert.doesNotMatch(nav, /brand\/devweft-(?:mark|wordmark)\.svg/);
  assert.doesNotMatch(home, /brand\/devweft-mark\.svg/);
  // Original PNG stays byte-identical (brand-parity) and appears only in
  // the light inset on the Open source page after architect review —
  // never in the hero, never directly on dark. Favicon/og:image no
  // longer point at the retired mark.
  assert.doesNotMatch(home, /className="logo-inset"/);
  assert.doesNotMatch(home, /DevWeft%20Logo\.png/);
  const openSource = read('src/pages/OpenSource.tsx');
  assert.match(openSource, /className="oss-brand-block"/);
  assert.match(openSource, /className="logo-inset"/);
  assert.match(openSource, /DevWeft%20Logo\.png/);
  const html = read('index.html');
  assert.doesNotMatch(html, /brand\/devweft-mark\.svg/);
  assert.doesNotMatch(html, /rel="icon"/);
  // Retired mark files remain on disk for owner replacement (not deleted,
  // not traced into a new emblem by this change).
  const mark = read('public/brand/devweft-mark.svg');
  assert.match(mark, /<svg\b[^>]*>/);
  assert.doesNotMatch(mark, /(?:src|href|xlink:href)\s*=\s*["']https?:\/\//);
});

test('supporting sentence reflects the vision without a free-forever promise', () => {
  const home = homeComposed();
  assert.match(home, /local-first/i);
  assert.match(home, /agents/i);
  assert.doesNotMatch(home, /guaranteed free forever|free forever/i);
  assert.doesNotMatch(home, /100%\s*free|always free/i);
});

test('CTAs target hosted in-repo documentation on the integrated ref', () => {
  const hero = read('src/components/Hero.tsx');
  const hrefs = [...hero.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(hrefs, [
    'https://github.com/saddam0509/DevWeft/blob/docs/foundation/README.md',
    '#see-it',
  ]);
  // External CTA: absolute in-repo URL on the integrated ref.
  assert.match(hrefs[0]!, /^https:\/\/github\.com\/saddam0509\/DevWeft\/blob\/docs\/foundation\//, hrefs[0]);
  assert.doesNotMatch(hrefs[0]!, /^\.\./, hrefs[0]!);
  // Secondary CTA: in-page anchor to the see-it-work chapter (the hash
  // router owns `#/` routes, so the click handler prevents the hash
  // change and scrolls instead — see story-home.test.ts).
  assert.equal(hrefs[1], '#see-it');
});

test('no analytics or telemetry scripts ship in source or index', () => {
  const index = read('index.html');
  const app = read('src/App.tsx');
  const main = read('src/main.tsx');
  const banned = /gtag|google-analytics|googletagmanager|plausible|posthog|mixpanel|segment\.com|clarity\.ms/i;
  for (const [label, text] of [['index.html', index], ['App.tsx', app], ['main.tsx', main]] as const) {
    assert.doesNotMatch(text, banned, label);
  }
  assert.doesNotMatch(index + app + main, /<script[^>]*src\s*=\s*["']https?:\/\//i);
});

test('visual tokens live in package CSS, not purple-on-white AI defaults', () => {
  const css = read('src/styles.css');
  assert.match(css, /--[\w-]+:/);
  const display = /--font-display:\s*([^;]+);/.exec(css)?.[1] ?? '';
  assert.ok(display.length > 0, 'a display font token exists');
  assert.doesNotMatch(display, /^\s*(Inter|Roboto|Arial)\b(?![^,]*,)/);
  // R-G01: Geist named first per brand §04 and self-hosted from /fonts
  // (OFL-1.1), so every browser draws the same face; no Google Fonts CDN.
  assert.match(display, /^Geist, Inter, system-ui/);
  assert.match(css, /--font-mono:\s*"Geist Mono", JetBrains Mono, ui-monospace/);
  for (const f of ['geist-latin', 'geist-latin-ext', 'geist-mono-latin', 'geist-mono-latin-ext']) {
    assert.match(css, new RegExp(`url\\(/fonts/${f}-wght-normal\\.woff2\\)`), `${f} @font-face`);
    assert.ok(existsSync(new URL(`../public/fonts/${f}-wght-normal.woff2`, import.meta.url)), `${f} file shipped`);
  }
  assert.ok(existsSync(new URL('../public/fonts/OFL-Geist.txt', import.meta.url)), 'OFL licence shipped');
  assert.doesNotMatch(css, /fonts\.googleapis\.com|fonts\.gstatic\.com/);
});

test('release asset selection names packages/website as excluded from the SEA (M13 fence)', () => {
  const release = readFileSync(join(pkgDir, '..', '..', 'scripts', 'release.ts'), 'utf8');
  assert.match(release, /WEBSITE_WORKSPACE_REL_PATH\s*=\s*'packages\/website'/);
  assert.match(release, /NEVER selected as SEA\/release/);
});

function metaContent(html: string, attr: 'name' | 'property', key: string): string {
  const tag = new RegExp(`<meta[^>]*\\b${attr}="${key}"[^>]*>`).exec(html)?.[0] ?? '';
  return /content="([^"]*)"/.exec(tag)?.[1] ?? '';
}

test('social preview metadata matches the landing description without free-forever claims', () => {
  const html = read('index.html');
  const description = metaContent(html, 'name', 'description');
  const ogTitle = metaContent(html, 'property', 'og:title');
  const ogDescription = metaContent(html, 'property', 'og:description');
  const ogType = metaContent(html, 'property', 'og:type');
  const twitterCard = metaContent(html, 'name', 'twitter:card');
  const twitterTitle = metaContent(html, 'name', 'twitter:title');
  const twitterDescription = metaContent(html, 'name', 'twitter:description');

  assert.ok(description.length > 0, 'meta description exists');
  assert.ok(ogTitle.includes('DevWeft'), `og:title: ${ogTitle}`);
  assert.equal(ogDescription, description);
  assert.ok(ogType.length > 0, 'og:type exists');
  assert.ok(twitterCard.length > 0, 'twitter:card exists');
  assert.ok(twitterTitle.includes('DevWeft'), `twitter:title: ${twitterTitle}`);
  assert.equal(twitterDescription, description);

  const socialValues = [ogTitle, ogDescription, ogType, twitterCard, twitterTitle, twitterDescription];
  for (const value of socialValues) {
    assert.doesNotMatch(value, /guaranteed free forever|free forever providers?|free-forever/i, value);
    assert.doesNotMatch(value, /100%\s*free forever|always free forever/i, value);
  }
  assert.doesNotMatch(html, /<script[^>]*src\s*=\s*["']https?:\/\//i);
});

test('CI gates the marketing package without publishing it', () => {
  const ci = readFileSync(join(pkgDir, '..', '..', '.github', 'workflows', 'ci.yml'), 'utf8');
  assert.match(ci, /npm run website:test/);
  assert.match(ci, /npm run website:build/);
  assert.doesNotMatch(ci, /peaceiris\/actions-gh-pages/);
  assert.doesNotMatch(ci, /cloudflare\/pages-action/);
  assert.doesNotMatch(ci, /actions\/deploy-pages/);
});

test('free-host instructions name the artifact, the host, and owner publication', () => {
  const deploy = read('docs/DEPLOY.md');
  assert.match(deploy, /packages\/website\/dist/);
  assert.match(deploy, /(GitHub Pages|Cloudflare Pages)/);
  assert.match(deploy, /owner/i);
  const readme = existsSync(join(pkgDir, 'README.md')) ? read('README.md') : '';
  assert.match(readme + deploy, /DEPLOY\.md|free static host/i);
});

test('weave SVG labels are hidden at phone widths (D1) but aria-label and figcaption remain', () => {
  const home = read('src/components/Hero.tsx');
  const css = read('src/styles.css');
  // Every in-SVG text label carries the hook class the ≤480px rule hides.
  const labels = [...home.matchAll(/<text\b[^>]*className="([^"]*)"[^>]*>([^<]+)<\/text>/g)];
  assert.ok(labels.length >= 5, `expected >=5 weave labels, found ${labels.length}`);
  for (const [, cls, text] of labels) {
    assert.match(cls, /\bweave-label\b/, text);
  }
  assert.match(css, /@media\s*\(max-width:\s*480px\)\s*\{[^}]*\.weave-label\s*\{\s*display:\s*none/s);
  // Meaning must survive without the on-canvas labels.
  assert.match(home, /aria-label="Diagram: three threads/);
  assert.match(home, /<figcaption>Three threads — plan, build and review — converge into one team/);
});

test('secondary CTA has the brand focus ring and a padded hit target (D2)', () => {
  const css = read('src/styles.css');
  const focus = /\.cta-secondary:focus-visible\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';
  assert.match(focus, /outline:\s*2px solid var\(--p-accent\)/);
  assert.match(focus, /outline-offset:\s*2px/);
  const base = /\.cta-secondary\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';
  assert.match(base, /min-height:/);
  assert.match(base, /padding:/);
});
