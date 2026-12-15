// Quality 5.1 browser matrix (website-v2-story task 5.1; brief
// WEB-06/QA-20). Drives the PRODUCTION-BUILT marketing site
// (packages/website/dist) over loopback with Playwright:
//   - viewports 320/390/768/1024/1280/1440, dark + light themes
//     (light = stored `devweft-theme` seeded before first paint,
//     matching theme.ts dark-first resolution);
//   - reduced motion at 320 and 1440 (animations must resolve to 0
//     and content must stay fully visible);
//   - keyboard traversal at 320 and 1440 (first focusable element is
//     the skip link; every stop needs a visible focus indicator);
//   - Firefox + WebKit fallback legs (chromium is primary);
//   - axe: axe-core is NOT an installed dependency of this repo (no
//     new dependency is allowed here), so the axe leg is recorded as
//     'unavailable' with the reason — never as a pass. The hand-rolled
//     a11y probes above (keyboard, focus visibility, landmarks,
//     reduced motion) are the measured substitute; see report.json.
//
// Usage:
//   node packages/website/test/quality-5-1/run.mjs [--dist <dir>] [--out <dir>]
//       [--engines chromium,firefox,webkit]
// Requires `playwright` resolvable (it is an existing dependency of
// packages/devweft 1.65.2; run from a checkout with node_modules).
// Exit code: 0 = every leg that ran passed (unavailable engines are
// recorded, not failed); 1 = a leg failed; 2 = usage/config error.
// The report is written to <out>/report.json (scratch by default; NOT
// a committed binary). Screenshots are per-leg evidence in <out>.
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const pkgDir = resolve(here, '..', '..');

// --- matrix (mirror of matrix.ts; keep in sync) -------------------------------
const VIEWPORTS = [
  { width: 320, height: 700 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1280, height: 800 },
  { width: 1440, height: 900 },
];
const THEMES = ['dark', 'light'];
const ENGINES = ['chromium', 'firefox', 'webkit'];
const REDUCED_MOTION_WIDTHS = [320, 1440];
const KEYBOARD_WIDTHS = [320, 1440];
const ROUTES = [
  { hash: '#/', label: 'home' },
  { hash: '#/learn', label: 'learn' },
];
const THEME_STORAGE_KEY = 'devweft-theme';

function isLoopbackUrl(url) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  return (
    parsed.protocol === 'http:' &&
    (parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost')
  );
}

function hasHorizontalOverflow(scrollWidth, clientWidth) {
  return scrollWidth > clientWidth + 1;
}

// Duration predicate note: the reduced-motion leg asserts the animated
// element COUNT is zero (stronger than checking each duration), so no
// per-duration helper is needed here; matrix.ts keeps isZeroDuration
// for the always-on unit tests.

// --- static server over the production build ----------------------------------
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.avif': 'image/avif',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.vtt': 'text/vtt',
  '.json': 'application/json',
  '.ico': 'image/x-icon',
};

export function startDistServer(distDir) {
  if (!isLoopbackUrl('http://127.0.0.1/')) throw new Error('loopback guard self-check failed');
  const server = createServer((req, res) => {
    const pathname = new URL(req.url ?? '/', 'http://127.0.0.1').pathname;
    let file = join(distDir, pathname === '/' ? 'index.html' : pathname);
    if (!existsSync(file) || statSync(file).isDirectory()) file = join(distDir, 'index.html');
    res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
    res.end(readFileSync(file));
  });
  return new Promise((resolvePromise, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port;
      resolvePromise({ server, origin: `http://127.0.0.1:${port}` });
    });
  });
}

// --- per-leg probes -----------------------------------------------------------

async function pageErrors(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${String(e.message).slice(0, 160)}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text().slice(0, 160)}`);
  });
  return errors;
}

async function probeViewport(page, origin, route) {
  const errors = await pageErrors(page);
  const external = [];
  page.on('request', (r) => {
    if (!r.url().startsWith(origin)) external.push(r.url());
  });
  await page.goto(`${origin}/${route.hash}`, { waitUntil: 'networkidle', timeout: 30_000 });
  await page.waitForTimeout(400);
  const state = await page.evaluate(() => {
    const de = document.documentElement;
    const h1 = document.querySelector('h1');
    const cs = h1 ? getComputedStyle(h1) : null;
    return {
      theme: de.dataset.theme ?? null,
      scheme: getComputedStyle(de).colorScheme,
      scrollWidth: de.scrollWidth,
      clientWidth: de.clientWidth,
      h1Present: Boolean(h1),
      h1Visible: h1 ? cs.visibility !== 'hidden' && cs.display !== 'none' : false,
      lang: de.lang,
      mains: document.querySelectorAll('main').length,
      title: document.title,
    };
  });
  const failures = [];
  if (!state.h1Present || !state.h1Visible) failures.push('h1 missing or not visible');
  if (hasHorizontalOverflow(state.scrollWidth, state.clientWidth)) {
    failures.push(`horizontal overflow: scrollWidth ${state.scrollWidth} > clientWidth ${state.clientWidth}`);
  }
  if (state.lang !== 'en') failures.push(`html lang is "${state.lang}", expected "en"`);
  if (state.mains !== 1) failures.push(`expected exactly 1 <main>, found ${state.mains}`);
  if (external.length > 0) failures.push(`external requests: ${external.slice(0, 3).join(', ')}`);
  failures.push(...errors.map((e) => `page error — ${e}`));
  return { state, failures };
}

async function probeReducedMotion(page, origin, route) {
  await page.goto(`${origin}/${route.hash}`, { waitUntil: 'networkidle', timeout: 30_000 });
  await page.waitForTimeout(400);
  const state = await page.evaluate(() => {
    const animated = [];
    for (const el of document.querySelectorAll('*')) {
      const cs = getComputedStyle(el);
      if (cs.animationName !== 'none') {
        animated.push({ cls: String(el.className).slice(0, 40), duration: cs.animationDuration });
      }
    }
    const h1 = document.querySelector('h1');
    const cs = h1 ? getComputedStyle(h1) : null;
    return {
      reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
      animatedCount: animated.length,
      animated: animated.slice(0, 5),
      h1Visible: h1 ? cs.visibility !== 'hidden' && cs.display !== 'none' : false,
    };
  });
  const failures = [];
  if (!state.reduced) failures.push('prefers-reduced-motion did not apply');
  if (state.animatedCount > 0) {
    failures.push(
      `${state.animatedCount} animated elements under reduced motion: ${state.animated
        .map((a) => `${a.cls} ${a.duration}`)
        .join('; ')}`,
    );
  }
  if (!state.h1Visible) failures.push('h1 not visible under reduced motion');
  return { state, failures };
}

async function probeKeyboard(page, origin, route, maxStops = 14) {
  await page.goto(`${origin}/${route.hash}`, { waitUntil: 'networkidle', timeout: 30_000 });
  await page.waitForTimeout(400);
  await page.evaluate(() => {
    document.activeElement?.blur();
    window.scrollTo(0, 0);
  });
  const stops = [];
  for (let i = 0; i < maxStops; i++) {
    await page.keyboard.press('Tab');
    await page.waitForTimeout(60);
    const stop = await page.evaluate(() => {
      const ae = document.activeElement;
      if (!ae || ae.tagName === 'BODY') return null;
      const cs = getComputedStyle(ae);
      let fv = false;
      try {
        fv = ae.matches(':focus-visible');
      } catch {
        fv = false;
      }
      return {
        tag: ae.tagName,
        name: (ae.getAttribute('aria-label') || ae.innerText || ae.textContent || '')
          .trim()
          .replace(/\s+/g, ' ')
          .slice(0, 60),
        cls: String(ae.className).slice(0, 40),
        focusVisible: fv,
        outline: `${cs.outlineStyle}/${cs.outlineWidth}`,
        shadow: cs.boxShadow !== 'none',
      };
    });
    if (stop) stops.push(stop);
  }
  const failures = [];
  if (stops.length === 0) failures.push('no keyboard focus stops found');
  const first = stops[0];
  if (first && !/skip/i.test(first.name)) {
    failures.push(`first tab stop is "${first.name}", expected the skip link first`);
  }
  const invisible = stops.filter((s) => !s.focusVisible && !s.outline.startsWith('solid') && !s.shadow);
  if (invisible.length > 0) {
    failures.push(
      `${invisible.length}/${stops.length} stops without a visible focus indicator: ${invisible
        .slice(0, 3)
        .map((s) => s.name)
        .join('; ')}`,
    );
  }
  return { stops: stops.length, first: first?.name ?? null, failures };
}

// --- main ---------------------------------------------------------------------

function parseArgs(argv) {
  const opts = {
    dist: join(pkgDir, 'dist'),
    out: join(here, 'out'),
    engines: [...ENGINES],
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--dist') {
      const v = argv[++i];
      if (v === undefined) return { error: '--dist needs a value' };
      opts.dist = v;
    } else if (arg === '--out') {
      const v = argv[++i];
      if (v === undefined) return { error: '--out needs a value' };
      opts.out = v;
    } else if (arg === '--engines') {
      const v = argv[++i];
      if (v === undefined) return { error: '--engines needs a value' };
      opts.engines = v.split(',').filter(Boolean);
    } else if (arg === '--help' || arg === '-h') {
      opts.help = true;
    } else {
      return { error: `unknown argument "${arg}"` };
    }
  }
  return opts;
}

export async function main(argv = process.argv.slice(2)) {
  const opts = parseArgs(argv);
  if (opts.error) {
    process.stderr.write(`quality-5-1: ${opts.error}\n`);
    process.stderr.write('Usage: node run.mjs [--dist <dir>] [--out <dir>] [--engines a,b,c]\n');
    return 2;
  }
  if (opts.help) {
    process.stdout.write('Usage: node run.mjs [--dist <dir>] [--out <dir>] [--engines a,b,c]\n');
    return 0;
  }
  if (!existsSync(join(opts.dist, 'index.html'))) {
    process.stderr.write(
      `quality-5-1: no production build at ${opts.dist} — run: npm run website:build\n`,
    );
    return 2;
  }
  const unknown = opts.engines.filter((e) => !ENGINES.includes(e));
  if (unknown.length > 0) {
    process.stderr.write(`quality-5-1: unknown engine(s): ${unknown.join(', ')}\n`);
    return 2;
  }

  let pw;
  try {
    const require = createRequire(join(pkgDir, '..', '..', 'package.json'));
    pw = require('playwright');
  } catch {
    try {
      pw = await import('playwright');
    } catch {
      process.stderr.write(
        'quality-5-1: the `playwright` package is not resolvable from this checkout. ' +
          'It is an existing dependency of packages/devweft (1.65.2); run from a checkout with node_modules installed.\n',
      );
      return 2;
    }
  }

  mkdirSync(opts.out, { recursive: true });
  const { server, origin } = await startDistServer(opts.dist);
  if (!isLoopbackUrl(origin)) {
    server.close();
    process.stderr.write(`quality-5-1: refusing non-loopback origin ${origin}\n`);
    return 2;
  }

  const report = {
    task: 'website-v2-story 5.1',
    generatedAt: new Date().toISOString(),
    origin,
    dist: opts.dist,
    axe: {
      status: 'unavailable',
      reason:
        'axe-core is not an installed dependency of this repo and no new dependency is allowed for this task; ' +
        'the hand-rolled a11y probes (keyboard traversal, visible-focus, landmarks/lang, reduced motion) ran instead. ' +
        'Install axe-core in a follow-up task to measure the axe leg.',
    },
    engines: {},
    summary: { legsRun: 0, legsFailed: 0, enginesOk: [], enginesUnavailable: [] },
  };

  try {
    for (const engineName of opts.engines) {
      const engineReport = { status: 'ok', version: null, legsRun: 0, legsFailed: 0, failures: [] };
      let browser;
      try {
        const launchArgs = engineName === 'chromium' ? { headless: true, args: ['--no-sandbox'] } : { headless: true };
        browser = await pw[engineName].launch(launchArgs);
        engineReport.version = browser.version();
      } catch (err) {
        engineReport.status = 'unavailable';
        engineReport.reason = `launch failed: ${String(err?.message ?? err).split('\n')[0].slice(0, 200)}`;
        report.engines[engineName] = engineReport;
        report.summary.enginesUnavailable.push(engineName);
        process.stdout.write(`[${engineName}] unavailable — ${engineReport.reason}\n`);
        continue;
      }

      const runLeg = async (label, fn) => {
        engineReport.legsRun += 1;
        report.summary.legsRun += 1;
        try {
          const { failures } = await fn();
          if (failures.length > 0) {
            engineReport.legsFailed += 1;
            report.summary.legsFailed += 1;
            engineReport.failures.push({ leg: label, failures });
            process.stdout.write(`FAIL [${engineName}] ${label}: ${failures.join(' | ')}\n`);
          } else {
            process.stdout.write(`PASS [${engineName}] ${label}\n`);
          }
        } catch (err) {
          engineReport.legsFailed += 1;
          report.summary.legsFailed += 1;
          const message = String(err?.message ?? err).split('\n')[0].slice(0, 200);
          engineReport.failures.push({ leg: label, failures: [message] });
          process.stdout.write(`FAIL [${engineName}] ${label}: ${message}\n`);
        }
      };

      // Viewport × theme × route legs (chromium primary; fallback
      // engines run the same grid so a fallback failure is visible).
      for (const vp of VIEWPORTS) {
        for (const theme of THEMES) {
          for (const route of ROUTES) {
            await runLeg(`${vp.width}x${vp.height} ${theme} ${route.label}`, async () => {
              const ctxOpts = {
                viewport: { width: vp.width, height: vp.height },
                colorScheme: theme,
                reducedMotion: 'no-preference',
              };
              if (engineName === 'chromium' && vp.width <= 390) {
                ctxOpts.isMobile = true;
                ctxOpts.hasTouch = true;
              }
              return withContext(browser, ctxOpts, theme, async (page) => {
                const screenshot = join(opts.out, `${engineName}-${vp.width}-${theme}-${route.label}.png`);
                const result = await probeViewport(page, origin, route);
                await page.screenshot({ path: screenshot }).catch(() => {});
                result.failures.push(...themeFailures(result.state, theme));
                return result;
              });
            });
          }
        }
      }

      // Reduced-motion legs at the narrow and wide ends.
      for (const width of VIEWPORTS.filter((v) => REDUCED_MOTION_WIDTHS.includes(v.width))) {
        for (const theme of THEMES) {
          await runLeg(`${width.width}x${width.height} ${theme} reduced-motion`, async () => {
            return withContext(
              browser,
              {
                viewport: { width: width.width, height: width.height },
                colorScheme: theme,
                reducedMotion: 'reduce',
              },
              theme,
              async (page) => probeReducedMotion(page, origin, ROUTES[0]),
            );
          });
        }
      }

      // Keyboard traversal legs at the narrow and wide ends.
      for (const width of VIEWPORTS.filter((v) => KEYBOARD_WIDTHS.includes(v.width))) {
        await runLeg(`${width.width}x${width.height} keyboard dark`, async () => {
          return withContext(
            browser,
            {
              viewport: { width: width.width, height: width.height },
              colorScheme: 'dark',
              reducedMotion: 'no-preference',
            },
            'dark',
            async (page) => probeKeyboard(page, origin, ROUTES[0]),
          );
        });
      }

      await browser.close().catch(() => {});
      if (engineReport.status === 'ok' && engineReport.legsFailed === 0) {
        report.summary.enginesOk.push(engineName);
      }
      report.engines[engineName] = engineReport;
    }
  } finally {
    server.close();
  }

  const reportPath = join(opts.out, 'report.json');
  writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(
    `quality-5-1: ${report.summary.legsRun} legs run, ${report.summary.legsFailed} failed; ` +
      `engines ok: ${report.summary.enginesOk.join(', ') || 'none'}; ` +
      `unavailable: ${report.summary.enginesUnavailable.join(', ') || 'none'}; axe: ${report.axe.status}\n`,
  );
  process.stdout.write(`quality-5-1: report written to ${reportPath}\n`);
  return report.summary.legsFailed > 0 ? 1 : 0;
}

function themeFailures(state, expectedTheme) {
  const failures = [];
  if (state.theme !== expectedTheme) {
    failures.push(`html[data-theme] is "${state.theme}", expected "${expectedTheme}"`);
  }
  if (state.scheme !== expectedTheme) {
    failures.push(`color-scheme is "${state.scheme}", expected "${expectedTheme}"`);
  }
  return failures;
}

/** Open a context, seed the stored theme (light leg), run, close. */
async function withContext(browser, ctxOpts, theme, fn) {
  const ctx = await browser.newContext(ctxOpts);
  try {
    if (theme === 'light') {
      await ctx.addInitScript((key) => {
        try {
          localStorage.setItem(key, 'light');
        } catch {
          // storage unavailable: the leg failure surfaces via theme check
        }
      }, THEME_STORAGE_KEY);
    }
    const page = await ctx.newPage();
    return await fn(page);
  } finally {
    await ctx.close().catch(() => {});
  }
}

const invokedAsScript =
  process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedAsScript) {
  process.exitCode = await main();
}
