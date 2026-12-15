// Quality 5.2 performance budgets (website-v2-story task 5.2; brief
// WEB-06). Drives the PRODUCTION-BUILT marketing site
// (packages/website/dist) over loopback and checks it against the
// 'Website performance budget' spec:
//
//   - Lighthouse leg: ATTEMPTED first. `lighthouse` is not an installed
//     dependency of this repo and no new dependency is allowed for
//     this task, so on this host the leg is recorded 'unavailable'
//     with the reason — never as a measured pass. When lighthouse IS
//     installed, the runner drives it against the loopback origin and
//     records its LCP/CLS audits (INP is lab-unavailable by design and
//     comes from the interaction leg below).
//   - Lab legs (always run, Chromium via the existing playwright dep):
//     PerformanceObserver measures largest-contentful-paint and
//     layout-shift on each representative route, and an `event` timing
//     probe drives the first real interactions, recording an
//     INP-proxy (max input delay + processing). These are lab
//     measurements, NOT field p75 — the report says so plainly.
//   - Bundle leg: every JS file in dist/ is gzipped and charged
//     against the 120 KB gzip per-route budget.
//
// Thresholds (mirror of budgets.ts; keep in sync — the always-on test
// in ../quality-5-2.test.ts pins budgets.ts):
//   LCP ≤ 2500ms, INP ≤ 200ms, CLS ≤ 0.1, JS ≤ 120 KB gzip per route.
//
// Usage:
//   node packages/website/test/quality-5-2/run.mjs [--dist <dir>] [--out <dir>]
// Requires `playwright` resolvable (existing dep of packages/devweft
// 1.65.2; run from a checkout with node_modules) and a production
// build in dist/. Exit code: 0 = every leg that ran passed
// (unavailable Lighthouse recorded, not failed); 1 = a leg failed;
// 2 = usage/config error. Report: <out>/report.json (scratch; NOT a
// committed binary).
import { createServer } from 'node:http';
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { dirname, extname, join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const pkgDir = resolve(here, '..', '..');

// --- budgets (mirror of budgets.ts; keep in sync) ------------------------------
const BUDGETS = { lcpMs: 2500, inpMs: 200, cls: 0.1, jsGzipBytesPerRoute: 120 * 1024 };
const ROUTES = [
  { hash: '#/', label: 'home' },
  { hash: '#/learn', label: 'learn' },
];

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

function assessVitals(v) {
  const violations = [];
  if (v.lcpMs === null) violations.push(`LCP unmeasured (limit ${BUDGETS.lcpMs}ms)`);
  else if (!(v.lcpMs >= 0)) violations.push(`LCP invalid: ${v.lcpMs}ms`);
  else if (v.lcpMs > BUDGETS.lcpMs) violations.push(`LCP ${Math.round(v.lcpMs)}ms > ${BUDGETS.lcpMs}ms`);
  if (v.inpMs === null) violations.push(`INP unmeasured (limit ${BUDGETS.inpMs}ms)`);
  else if (!(v.inpMs >= 0)) violations.push(`INP invalid: ${v.inpMs}ms`);
  else if (v.inpMs > BUDGETS.inpMs) violations.push(`INP ${Math.round(v.inpMs)}ms > ${BUDGETS.inpMs}ms`);
  if (v.cls === null) violations.push(`CLS unmeasured (limit ${BUDGETS.cls})`);
  else if (!(v.cls >= 0)) violations.push(`CLS invalid: ${v.cls}`);
  else if (v.cls > BUDGETS.cls) violations.push(`CLS ${v.cls.toFixed(3)} > ${BUDGETS.cls}`);
  return violations;
}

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

// --- bundle leg -----------------------------------------------------------------

function bundleLeg(distDir) {
  const files = [];
  const walk = (dir, prefix) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full, `${prefix}${entry.name}/`);
      else if (entry.name.endsWith('.js')) {
        files.push({ name: `${prefix}${entry.name}`, gzipBytes: gzipSync(readFileSync(full)).length });
      }
    }
  };
  walk(distDir, '');
  const violations = files
    .filter((f) => f.gzipBytes > BUDGETS.jsGzipBytesPerRoute)
    .map((f) => `${f.name}: ${Math.round(f.gzipBytes / 1024)} KB gzip exceeds 120 KB gzip per-route budget`);
  return { status: violations.length === 0 ? 'ok' : 'fail', files, violations };
}

// --- lab vitals leg -------------------------------------------------------------

async function labLeg(page, origin, route) {
  // Install observers BEFORE navigation so early entries are not missed.
  await page.addInitScript(() => {
    const store = { lcp: null, lcpElement: null, cls: 0, shifts: 0, eventMax: 0, events: 0, eventTypes: {} };
    window.__qw52 = store;
    try {
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) {
          if (e.startTime > (store.lcp ?? -1)) {
            store.lcp = e.startTime;
            store.lcpElement = e.element ? `${e.element.tagName}.${String(e.element.className ?? '').slice(0, 40)}` : null;
          }
        }
      }).observe({ type: 'largest-contentful-paint', buffered: true });
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) {
          if (!e.hadRecentInput) {
            store.cls += e.value;
            store.shifts += 1;
          }
        }
      }).observe({ type: 'layout-shift', buffered: true });
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) {
          // INP counts only real interaction events, not the
          // mouseover/pointerover hover noise a programmatic cursor
          // move generates (and not scroll/zoom). Duration is the
          // spec's measure: next-paint time minus event start.
          if (!['click', 'keydown', 'keyup', 'keypress', 'pointerdown', 'pointerup', 'touchstart', 'touchend'].includes(e.name)) continue;
          const d = e.duration ?? 0;
          if (d > store.eventMax) store.eventMax = d;
          store.eventTypes[e.name] = (store.eventTypes[e.name] ?? 0) + 1;
          store.events += 1;
        }
      // durationThreshold 0: the default (104ms) drops every fast
      // interaction, leaving nothing to measure on a healthy page.
      }).observe({ type: 'event', buffered: true, durationThreshold: 0 });
    } catch {
      store.error = 'PerformanceObserver for LCP/CLS/event unavailable in this browser';
    }
  });

  const external = [];
  page.on('request', (r) => {
    if (!r.url().startsWith(origin)) external.push(r.url());
  });
  await page.goto(`${origin}/${route.hash}`, { waitUntil: 'load', timeout: 30_000 });
  await page.waitForTimeout(1500);

  // Drive the first real interactions so the event-timing probe has
  // something to measure: a real Tab keypress, then a click on the
  // first visible interactive element (skip link / nav control — not
  // a <link> stylesheet). This is an INP proxy, not field INP.
  const drive = async () => {
    await page.keyboard.press('Tab').catch(() => {});
    await page.waitForTimeout(250);
    const first = page.locator('a[href], button, [tabindex]:not([tabindex="-1"])').first();
    await first.click({ timeout: 3000 }).catch(() => {});
    await page.waitForTimeout(600);
  };
  await drive();
  // If the headless shell swallowed the first drive (observer still
  // empty), retry once — an unmeasured INP must stay a violation,
  // never a pass, but a single dropped synthetic input is a harness
  // race, not a page measurement.
  const seen = await page
    .evaluate(() => window.__qw52?.events ?? 0)
    .catch(() => 0);
  if (seen === 0) await drive();

  const m = await page.evaluate(() => {
    const s = window.__qw52 ?? {};
    return {
      lcpMs: s.lcp ?? null,
      lcpElement: s.lcpElement ?? null,
      cls: s.cls ?? null,
      shifts: s.shifts ?? 0,
      inpProxyMs: s.events > 0 ? s.eventMax : null,
      eventCount: s.events ?? 0,
      eventTypes: s.eventTypes ?? {},
      observerError: s.error ?? null,
    };
  }).catch(() => ({ lcpMs: null, lcpElement: null, cls: null, shifts: 0, inpProxyMs: null, eventCount: 0, eventTypes: {}, observerError: 'evaluate failed' }));

  const violations = assessVitals({ lcpMs: m.lcpMs, inpMs: m.inpProxyMs, cls: m.cls });
  if (external.length > 0) violations.push(`external requests: ${external.slice(0, 3).join(', ')}`);
  return { label: route.label, hash: route.hash, ...m, violations, status: violations.length === 0 ? 'ok' : 'fail' };
}

// --- Lighthouse leg -------------------------------------------------------------

async function lighthouseLeg(origin) {
  // Attempt lighthouse against the loopback origin. lighthouse is not
  // an installed dependency of this repo (no new deps allowed), so
  // the usual outcome is a precise 'unavailable' record.
  const bin = (() => {
    try {
      const req = createRequire(join(pkgDir, '..', '..', 'package.json'));
      return req.resolve('lighthouse/cli/index.js');
    } catch {
      return null;
    }
  })();
  if (!bin) {
    return {
      status: 'unavailable',
      reason:
        'the `lighthouse` package is not an installed dependency of this repo ' +
        '(checked packages/*/package.json and node_modules) and no new dependency is allowed for this task; ' +
        'the Chromium lab legs (PerformanceObserver LCP/CLS + event-timing INP proxy) ran instead. ' +
        'Install lighthouse in a follow-up task to produce lighthouse scores; do not treat lab values as lighthouse scores.',
    };
  }
  return new Promise((resolvePromise) => {
    const out = join(here, 'out', 'lighthouse.json');
    mkdirSync(dirname(out), { recursive: true });
    execFile(process.execPath, [bin, `${origin}/#/`, '--output=json', `--output-path=${out}`, '--chrome-flags=--no-sandbox', '--quiet'], { timeout: 180_000 }, (err) => {
      if (err || !existsSync(out)) {
        resolvePromise({ status: 'unavailable', reason: `lighthouse run failed: ${String(err?.message ?? err).split('\n')[0].slice(0, 200)}` });
        return;
      }
      try {
        const lh = JSON.parse(readFileSync(out, 'utf8'));
        const audits = lh.audits ?? {};
        resolvePromise({
          status: 'ok',
          finalUrl: lh.finalUrl ?? null,
          lcpMs: audits['largest-contentful-paint']?.numericValue ?? null,
          cls: audits['cumulative-layout-shift']?.numericValue ?? null,
          performanceScore: lh.categories?.performance?.score ?? null,
          note: 'INP is not measurable in the lab; the event-timing interaction leg is the recorded INP proxy.',
        });
      } catch (e) {
        resolvePromise({ status: 'unavailable', reason: `lighthouse report unreadable: ${String(e).slice(0, 200)}` });
      }
    });
  });
}

// --- main -----------------------------------------------------------------------

function parseArgs(argv) {
  const opts = { dist: join(pkgDir, 'dist'), out: join(here, 'out'), help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') opts.help = true;
    else if (a === '--dist' && argv[i + 1]) opts.dist = resolve(argv[++i]);
    else if (a === '--out' && argv[i + 1]) opts.out = resolve(argv[++i]);
    else {
      process.stderr.write(`quality-5-2: unknown argument ${a}\n`);
      return null;
    }
  }
  return opts;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!opts) return 2;
  if (opts.help) {
    process.stdout.write('Usage: node run.mjs [--dist <dir>] [--out <dir>]\n');
    return 0;
  }
  if (!existsSync(join(opts.dist, 'index.html'))) {
    process.stderr.write(`quality-5-2: no production build at ${opts.dist} — run: npm run website:build\n`);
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
        'quality-5-2: the `playwright` package is not resolvable from this checkout. ' +
          'It is an existing dependency of packages/devweft (1.65.2); run from a checkout with node_modules installed.\n',
      );
      return 2;
    }
  }

  mkdirSync(opts.out, { recursive: true });
  const { server, origin } = await startDistServer(opts.dist);
  if (!isLoopbackUrl(origin)) {
    server.close();
    process.stderr.write(`quality-5-2: refusing non-loopback origin ${origin}\n`);
    return 2;
  }

  const report = {
    task: 'website-v2-story 5.2',
    generatedAt: new Date().toISOString(),
    origin,
    dist: opts.dist,
    budgets: BUDGETS,
    measurement:
      'lab measurements on this host via Chromium PerformanceObserver — NOT field p75 and NOT lighthouse scores. ' +
      'INP is an event-timing interaction proxy. Lighthouse leg recorded below with its own status.',
    lighthouse: { status: 'unavailable', reason: 'not attempted' },
    bundle: { status: 'fail', files: [], violations: ['not run'] },
    routes: [],
    summary: { legsRun: 0, legsFailed: 0 },
  };

  try {
    // Bundle leg first (deterministic, no browser needed).
    report.bundle = bundleLeg(opts.dist);
    report.summary.legsRun += 1;
    if (report.bundle.status !== 'ok') report.summary.legsFailed += 1;
    process.stdout.write(
      `${report.bundle.status === 'ok' ? 'PASS' : 'FAIL'} [bundle] ${report.bundle.files.length} JS files gzipped; ` +
        `max ${Math.max(0, ...report.bundle.files.map((f) => f.gzipBytes))}B vs ${BUDGETS.jsGzipBytesPerRoute}B\n`,
    );

    // Lighthouse leg (loopback only; recorded unavailable when absent).
    report.lighthouse = await lighthouseLeg(origin);
    process.stdout.write(`[${'lighthouse'}] ${report.lighthouse.status}${report.lighthouse.reason ? ` — ${report.lighthouse.reason.split('.')[0]}` : ''}\n`);

    // Lab legs per route.
    const browser = await pw.chromium.launch({ headless: true, args: ['--no-sandbox'] });
    try {
      for (const route of ROUTES) {
        report.summary.legsRun += 1;
        try {
          const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
          const page = await ctx.newPage();
          const result = await labLeg(page, origin, route);
          await ctx.close().catch(() => {});
          report.routes.push(result);
          if (result.status !== 'ok') report.summary.legsFailed += 1;
          process.stdout.write(
            `${result.status === 'ok' ? 'PASS' : 'FAIL'} [lab] ${result.label}: LCP=${result.lcpMs}ms CLS=${result.cls} INPproxy=${result.inpProxyMs}ms` +
              `${result.violations.length ? ` — ${result.violations.join(' | ')}` : ''}\n`,
          );
        } catch (err) {
          report.summary.legsFailed += 1;
          report.routes.push({ label: route.label, hash: route.hash, status: 'fail', violations: [String(err?.message ?? err).split('\n')[0].slice(0, 200)] });
          process.stdout.write(`FAIL [lab] ${route.label}: ${String(err?.message ?? err).split('\n')[0]}\n`);
        }
      }
    } finally {
      await browser.close().catch(() => {});
    }
  } finally {
    server.close();
  }

  const reportPath = join(opts.out, 'report.json');
  writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(
    `quality-5-2: ${report.summary.legsRun} legs run, ${report.summary.legsFailed} failed; ` +
      `lighthouse: ${report.lighthouse.status}; bundle: ${report.bundle.status}\n`,
  );
  process.stdout.write(`quality-5-2: report written to ${reportPath}\n`);
  return report.summary.legsFailed > 0 ? 1 : 0;
}

const invokedAsScript =
  process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedAsScript) {
  process.exitCode = await main();
}
