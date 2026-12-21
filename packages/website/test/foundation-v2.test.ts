// Website v2 foundation contract (R-J05a, website-v2-story tasks
// 1.1-1.3; DW-001/DW-021/DW-024; ADR-028/035):
// - 1.1 route map: every new route renders; every retired route
//   redirects to its mapped target (behavioural, via router-core).
// - 1.2 brand header: cropped icon + live two-tone <Wordmark/>,
//   glass nav with solid fallback, theme toggle resolving
//   dark-first over both themes; wordmark gradient stops meet
//   WCAG AA large-text (3:1) on the glass-bar composite in both
//   themes (brand-polish pattern from @devweft/web).
// - 1.3 motion utilities: `story` 900ms token, reduced-motion
//   durations resolve to 0, hidden/off-screen pauses motion.
// Static source assertions where no runtime behaviour exists;
// behavioural imports for the pure helpers. No new deps.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const pkgDir = join(dirname(fileURLToPath(import.meta.url)), '..');

function read(rel: string): string {
  return readFileSync(join(pkgDir, rel), 'utf8');
}

const core = await import('../src/router-core.ts');
const themeMod = await import('../src/theme.ts');
const motionMod = await import('../src/motion.ts');

function escapeRe(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// WCAG 2.x relative luminance + ratio (mirrors web tokens-contrast.ts).
function luminance(hex: string): number {
  const channel = (at: number): number => {
    const raw = parseInt(hex.slice(at, at + 2), 16) / 255;
    return raw <= 0.03928 ? raw / 12.92 : Math.pow((raw + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

function blendOver(foreground: string, alpha: number, background: string): string {
  const rgb = (hex: string): [number, number, number] => [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
  const [fr, fg, fb] = rgb(foreground);
  const [br, bg, bb] = rgb(background);
  const mix = (f: number, b: number): number => Math.round(f * alpha + b * (1 - alpha));
  const hex = (n: number): string => n.toString(16).padStart(2, '0');
  return `#${hex(mix(fr, br))}${hex(mix(fg, bg))}${hex(mix(fb, bb))}`;
}

function cssVar(block: string, name: string): string {
  const match = new RegExp(`--${name.replace(/-/g, '\\-')}:\\s*([^;]+);`).exec(block);
  assert.ok(match, `--${name} defined`);
  return (match[1] as string).trim().toLowerCase();
}

// ---------------------------------------------------------------- 1.1

const NEW_ROUTES: ReadonlyArray<readonly [string, string]> = [
  ['home', '/'],
  ['product-tour', '/product-tour'],
  ['how-it-works', '/how-it-works'],
  ['for-students', '/for-students'],
  ['for-professionals', '/for-professionals'],
  ['security-and-honesty', '/security-and-honesty'],
  ['get-started', '/get-started'],
  ['open-source', '/open-source'],
] as const;

const RETIRED: ReadonlyArray<readonly [string, string]> = [
  ['/audiences', '/for-students'],
  ['/architecture', '/how-it-works#architecture'],
  ['/providers', '/how-it-works#providers'],
  ['/platforms', '/how-it-works#platforms'],
] as const;

test('1.1 route map: every new route renders a dedicated page', () => {
  const app = read('src/App.tsx');
  for (const [id, path] of NEW_ROUTES) {
    assert.match(app, new RegExp(`id:\\s*['"]${escapeRe(id)}['"]`), id);
    assert.match(app, new RegExp(`path:\\s*['"]${escapeRe(path)}['"]`), path);
  }
  const pages: Record<string, string> = {
    'product-tour': 'src/pages/ProductTour.tsx',
    'for-students': 'src/pages/ForStudents.tsx',
    'for-professionals': 'src/pages/ForProfessionals.tsx',
    'security-and-honesty': 'src/pages/SecurityAndHonesty.tsx',
  };
  for (const [id, file] of Object.entries(pages)) {
    assert.ok(existsSync(join(pkgDir, file)), file);
    const src = read(file);
    assert.match(src, new RegExp(`data-page-id="${escapeRe(id)}"`), file);
    assert.match(src, /<h1 id="page-title"/, file);
    assert.doesNotMatch(src, /PlaceholderPage/, file);
  }
  // Kept routes keep their pages and markers.
  assert.equal((read('src/pages/HowItWorks.tsx').match(/data-page-id="how-it-works"/g) ?? []).length, 1);
  assert.match(read('src/pages/OpenSource.tsx'), /data-page-id="open-source"/);
  assert.match(read('src/pages/GetStarted.tsx'), /data-page-id="get-started"/);
  // Hero lives in Hero.tsx (R-J05c); Home composes it.
  assert.match(read('src/pages/Home.tsx'), /<Hero\s*\/>/);
  assert.match(read('src/components/Hero.tsx'), /className="hero[^"]*"/);
});

test('1.1 redirects: every retired route maps to its new target', () => {
  for (const [retired, target] of RETIRED) {
    assert.equal(core.ROUTE_REDIRECTS[retired], target, retired);
    const targetPath = target.split('#')[0]!;
    assert.ok(
      NEW_ROUTES.some(([, path]) => path === targetPath),
      `${retired} -> ${target} lands on a live route`,
    );
  }
  // The retired destinations are no longer primary routes.
  const app = read('src/App.tsx');
  for (const retired of ['/audiences', '/architecture', '/providers', '/platforms']) {
    assert.doesNotMatch(app, new RegExp(`path:\\s*['"]${escapeRe(retired)}['"]`), retired);
  }
});

test('1.1 parseHash resolves retired hashes to redirect targets, live hashes unchanged', () => {
  assert.equal(core.parseHash('#/audiences'), '/for-students');
  assert.equal(core.parseHash('#/architecture'), '/how-it-works#architecture');
  assert.equal(core.parseHash('#/providers/'), '/how-it-works#providers');
  assert.equal(core.parseHash('#/platforms'), '/how-it-works#platforms');
  assert.equal(core.parseHash('#/how-it-works'), '/how-it-works');
  assert.equal(core.parseHash('#/for-students'), '/for-students');
  assert.equal(core.parseHash('#/'), '/');
  assert.equal(core.parseHash(''), '/');
  assert.equal(core.parseHash('#/unknown-route'), '/unknown-route');
});

test('1.1 useHashRoute rewrites a retired hash in the address bar (replaceState)', () => {
  const router = read('src/router.tsx');
  assert.match(router, /redirectForPath/);
  assert.match(router, /history\.replaceState/);
  assert.match(router, /window\.location\.hash/);
});

// ---------------------------------------------------------------- 1.2

test('1.2 brand header: Nav renders icon + Wordmark, no retired SVGs or brand-name span', () => {
  const nav = read('src/components/Nav.tsx');
  assert.match(nav, /from '[^']*brand\.tsx'/);
  assert.match(nav, /<BrandIcon\b/);
  assert.match(nav, /<Wordmark\s*\/>/);
  assert.doesNotMatch(nav, /brand\/devweft-(?:mark|wordmark)\.svg/);
  assert.doesNotMatch(nav, /className="brand-name"/);
  assert.doesNotMatch(nav, /className="brand-weft"/);
  // The shared brand module renders the live two-tone lockup.
  const brand = read('src/components/brand.tsx');
  assert.match(brand, /Dev/);
  assert.match(brand, /Weft/);
  assert.match(brand, /className: 'brand-wordmark'/);
  assert.match(brand, /className: 'brand-wordmark-weft'/);
  assert.match(brand, /devweft-icon-32\.png/);
  // R-H20 cropped icons ship byte-identical copies in the website bundle.
  for (const name of ['devweft-icon-32.png', 'devweft-icon-64.png', 'devweft-icon-128.png']) {
    assert.ok(existsSync(join(pkgDir, 'public', 'brand', name)), name);
  }
});

test('1.2 theme toggle: labelled 44px control, dark-first stored resolution', () => {
  const nav = read('src/components/Nav.tsx');
  assert.match(nav, /className="theme-toggle"/);
  assert.match(nav, /Switch to (light|dark) theme/);
  assert.match(nav, /aria-pressed=\{theme === 'light'\}/);
  assert.equal(themeMod.resolveInitialTheme('light', true), 'light');
  assert.equal(themeMod.resolveInitialTheme('dark', true), 'dark');
  assert.equal(themeMod.resolveInitialTheme(null, true), 'dark');
  assert.equal(themeMod.resolveInitialTheme(undefined, undefined), 'dark');
  assert.equal(themeMod.resolveInitialTheme('bogus', false), 'dark');
  assert.equal(themeMod.nextTheme('dark'), 'light');
  assert.equal(themeMod.nextTheme('light'), 'dark');
  assert.equal(themeMod.themeStorageKey, 'devweft-theme');
  assert.match(read('src/main.tsx'), /initialTheme\(\)/);
  const shell = read('src/components/Shell.tsx');
  assert.match(shell, /data-motion-gate/);
});

test('1.2 wordmark contrast: gradient stops meet AA large-text on glass bar in both themes', () => {
  const css = read('src/styles.css');
  const lightBlock = css.slice(css.indexOf(':root {'), css.indexOf('[data-theme="dark"] {'));
  const darkStart = css.indexOf('[data-theme="dark"] {');
  const darkBlock = css.slice(darkStart, css.indexOf('[data-theme="light"] {', darkStart));
  const lightThemeBlock = css.slice(css.indexOf('[data-theme="light"] {'));
  // Wordmark tokens mirror @devweft/web tokens.css exactly: light
  // gradient in :root/[data-theme="light"], dark in [data-theme="dark"].
  assert.equal(cssVar(lightBlock, 'wordmark-weft-from'), '#1d4ed8');
  assert.equal(cssVar(lightBlock, 'wordmark-weft-to'), '#0e7490');
  assert.equal(cssVar(lightThemeBlock, 'wordmark-weft-from'), '#1d4ed8');
  assert.equal(cssVar(darkBlock, 'wordmark-weft-from'), '#3b82f6');
  assert.equal(cssVar(darkBlock, 'wordmark-weft-to'), '#22d3ee');
  // "Dev" ink tokens mirror brand.tokens.json both themes (:root is
  // the dark projection; [data-theme="light"] carries light ink).
  assert.equal(cssVar(lightBlock, 'p-ink'), '#f1f5ff');
  assert.equal(cssVar(darkBlock, 'p-ink'), '#f1f5ff');
  assert.equal(cssVar(lightThemeBlock, 'p-ink'), '#101b30');
  // Glass-bar token parses as rgb(r g b / a).
  const parseGlass = (raw: string): { rgb: string; alpha: number } => {
    const match = /^rgb\((\d+) (\d+) (\d+) \/ ([\d.]+)\)$/.exec(raw);
    assert.ok(match, `glass token parses: ${raw}`);
    const hex = (n: string): string => Number(n).toString(16).padStart(2, '0');
    return { rgb: `#${hex(match[1]!)}${hex(match[2]!)}${hex(match[3]!)}`, alpha: Number(match[4]) };
  };
  const lightGlass = parseGlass(cssVar(lightBlock, 'glass-bar'));
  const darkGlass = parseGlass(darkBlock === '' ? '' : cssVar(darkBlock, 'glass-bar'));
  const lightBar = blendOver(lightGlass.rgb, lightGlass.alpha, '#f5f7fc');
  const darkBar = blendOver(darkGlass.rgb, darkGlass.alpha, '#090e1c');
  for (const stop of ['#1d4ed8', '#0e7490']) {
    assert.ok(contrastRatio(stop, lightBar) >= 3, `${stop} on light glass bar >= 3:1 (${contrastRatio(stop, lightBar).toFixed(2)})`);
  }
  for (const stop of ['#3b82f6', '#22d3ee']) {
    assert.ok(contrastRatio(stop, darkBar) >= 3, `${stop} on dark glass bar >= 3:1 (${contrastRatio(stop, darkBar).toFixed(2)})`);
  }
  // Wordmark CSS carries the gradient clip + forced-colors/print fallbacks.
  assert.match(css, /\.brand-wordmark-weft \{[^}]*linear-gradient\(90deg, var\(--wordmark-weft-from\), var\(--wordmark-weft-to\)\)/);
  assert.match(css, /background-clip:\s*text/);
  assert.match(css, /@media \(forced-colors: active\)/);
  assert.match(css, /@media print/);
});

test('1.2 glass nav: blurred bar tokens with solid fallbacks', () => {
  const css = read('src/styles.css');
  assert.match(css, /\.site-header \{[^}]*backdrop-filter:\s*blur\(var\(--glass-blur\)\) saturate\(var\(--glass-saturate\)\)/);
  assert.match(css, /@supports not \(\(backdrop-filter: blur\(1px\)\)/);
  assert.match(css, /@media \(prefers-reduced-transparency: reduce\)/);
  assert.match(css, /\.site-header \{[^}]*background:\s*var\(--glass-bar\)/);
});

// ---------------------------------------------------------------- 1.3

test('1.3 motion tokens: story 900ms joins the motion scale, durations resolve', () => {
  const css = read('src/styles.css');
  assert.match(css, /--motion-story:\s*900ms/);
  assert.equal(motionMod.MOTION_DURATIONS.story, 900);
  assert.equal(motionMod.MOTION_DURATIONS.hero, 650);
  assert.equal(motionMod.durationsFor(false, true).story, 900);
  assert.equal(motionMod.durationsFor(false, false).story, 0);
});

test('1.3 reduced motion: every duration resolves to 0 and CSS kill-switch zeroes animations', () => {
  const reduced = motionMod.durationsFor(true, true);
  for (const [name, ms] of Object.entries(reduced)) {
    assert.equal(ms, 0, `${name} is 0 under reduced motion`);
  }
  const css = read('src/styles.css');
  assert.match(
    css,
    /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[\s\S]*transition:\s*none\s*!important[\s\S]*animation:\s*none\s*!important/,
  );
  assert.match(css, /\[data-motion-gate="reduced"\] \*(?::not\([^)]*\))*\s*\{[^}]*animation-play-state:\s*paused/);
});

test('1.3 the page-wide gate observes with threshold 0 (Home is taller than 10 viewports)', () => {
  // The gate watches the whole .site wrapper. With a ratio threshold above 0
  // it never fires on a long page, stays "paused", and the pause CSS
  // (transform: none !important) flattens every chart bar and node.
  const src = read('src/motion.ts');
  assert.match(src, /\{\s*threshold:\s*0\s*\}/);
  assert.doesNotMatch(src, /threshold:\s*0\.\d/);
});

test('1.3 in-view pause: hidden or off-screen motion pauses, visible resumes', () => {
  assert.equal(motionMod.shouldAnimate({ reducedMotion: false, inView: true, documentHidden: false }), true);
  assert.equal(motionMod.shouldAnimate({ reducedMotion: false, inView: false, documentHidden: false }), false);
  assert.equal(motionMod.shouldAnimate({ reducedMotion: false, inView: true, documentHidden: true }), false);
  assert.equal(motionMod.shouldAnimate({ reducedMotion: true, inView: true, documentHidden: false }), false);
  assert.equal(motionMod.durationsFor(false, false).hero, 0);
  // The gate hook observes intersection + visibility and cleans up.
  const motion = read('src/motion.ts');
  assert.match(motion, /IntersectionObserver/);
  assert.match(motion, /visibilitychange/);
  assert.match(motion, /prefers-reduced-motion/);
  assert.match(motion, /disconnect\(\)/);
});

test('text never uses the accent button fill as its colour (contrast below 4.5:1 in dark)', () => {
  const dir = new URL('../src/', import.meta.url);
  const files = ['styles.css', 'components/modules/modules.css', 'components/ScreenshotGallery.css', 'components/GuidedWalkthrough.css'];
  for (const file of files) {
    const css = readFileSync(new URL(file, dir), 'utf8');
    const bad = css.split('\n').filter((line) => /^\s*color:\s*var\(--p-accent\)/.test(line));
    assert.deepEqual(bad, [], `${file} sets text colour from --p-accent; use --p-link`);
  }
});

test('motion gates keep the quota relay data transforms (bars and checkpoint)', () => {
  const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
  for (const gate of ['paused', 'reduced']) {
    const rule = css.match(new RegExp(`\\[data-motion-gate="${gate}"\\] \\*([^{]*)\\{`));
    assert.ok(rule, `${gate} rule exists`);
    assert.match(rule![1]!, /:not\(\.quota-fill\):not\(\.quota-checkpoint\)/, `${gate} gate must not flatten the relay data`);
  }
});
