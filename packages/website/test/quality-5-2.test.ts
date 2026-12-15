// Quality 5.2 (website-v2-story task 5.2; brief WEB-06): the
// performance budget definition and, when a real run has been made
// (DEVWEFT_Q52_BROWSER=1), its report over the production build.
// The always-on assertions pin the spec thresholds — p75 LCP ≤ 2.5s,
// INP ≤ 200ms, CLS ≤ 0.1, JavaScript per route ≤ 120 KB gzip — plus
// the honest-leg rules the runner relies on: an unmeasured metric is
// a violation (never a pass), and the Lighthouse leg is recorded
// `unavailable` with a reason when lighthouse is not installed
// (adding it needs its own dependency approval; no new deps here).
// The browser legs themselves live in quality-5-2/run.mjs
// (repo-local harness, loopback only).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  BUDGETS,
  ROUTES,
  assessBundle,
  assessVitals,
  gzipBytes,
  isLoopbackUrl,
} from './quality-5-2/budgets.ts';

const here = dirname(fileURLToPath(import.meta.url));
const qualityDir = join(here, 'quality-5-2');

function readRunSource(): string {
  return readFileSync(join(qualityDir, 'run.mjs'), 'utf8');
}

test('budgets pin the spec thresholds', () => {
  assert.equal(BUDGETS.lcpMs, 2500);
  assert.equal(BUDGETS.inpMs, 200);
  assert.equal(BUDGETS.cls, 0.1);
  assert.equal(BUDGETS.jsGzipBytesPerRoute, 120 * 1024);
  // Representative routes: home (story) and learn (M9).
  assert.ok(ROUTES.some((r) => r.hash === '#/'), 'home route in budgets');
  assert.ok(ROUTES.some((r) => r.hash === '#/learn'), 'learn route in budgets');
});

test('vitals assessor passes within budget and fails over it', () => {
  assert.deepEqual(assessVitals({ lcpMs: 2400, inpMs: 190, cls: 0.09 }), []);
  assert.deepEqual(assessVitals({ lcpMs: 2500, inpMs: 200, cls: 0.1 }), []); // at limit passes
  const over = assessVitals({ lcpMs: 2501, inpMs: 201, cls: 0.11 });
  assert.equal(over.length, 3);
  assert.match(over.join(' '), /LCP 2501ms > 2500ms/);
  assert.match(over.join(' '), /INP 201ms > 200ms/);
  assert.match(over.join(' '), /CLS 0\.110 > 0\.1/);
});

test('an unmeasured metric is a violation, never a pass', () => {
  const missing = assessVitals({ lcpMs: null, inpMs: null, cls: null });
  assert.equal(missing.length, 3);
  assert.match(missing.join(' '), /LCP unmeasured/);
  assert.match(missing.join(' '), /INP unmeasured/);
  assert.match(missing.join(' '), /CLS unmeasured/);
  // Negative metrics are nonsense, not passes.
  assert.match(assessVitals({ lcpMs: -1, inpMs: 10, cls: 0 }).join(' '), /LCP/);
});

test('bundle assessor enforces the 120 KB gzip per-route budget', () => {
  const ok = [{ name: 'assets/index-abc.js', gzipBytes: 97 * 1024 }];
  assert.deepEqual(assessBundle(ok), []);
  const over = [
    { name: 'assets/index-abc.js', gzipBytes: 121 * 1024 },
    { name: 'assets/learn-def.js', gzipBytes: 10 * 1024 },
  ];
  const violations = assessBundle(over);
  assert.equal(violations.length, 1);
  assert.match(violations[0] ?? '', /index-abc\.js/);
  assert.match(violations[0] ?? '', /exceeds 120 KB gzip/);
  assert.deepEqual(assessBundle([]), []); // no JS files: nothing to charge
});

test('gzipBytes measures real gzip size', () => {
  const payload = Buffer.from('devweft '.repeat(2048), 'utf8');
  const measured = gzipBytes(payload);
  assert.equal(measured, gzipSync(payload).length);
  assert.ok(measured < payload.length, 'compressible payload shrinks');
  assert.ok(gzipBytes(Buffer.alloc(0)) > 0, 'empty input still has gzip framing');
});

test('loopback guard accepts only 127.0.0.1/localhost http URLs', () => {
  assert.equal(isLoopbackUrl('http://127.0.0.1:4173/#/'), true);
  assert.equal(isLoopbackUrl('http://localhost:4321/'), true);
  assert.equal(isLoopbackUrl('https://example.com/'), false);
  assert.equal(isLoopbackUrl('http://192.168.1.5:4173/'), false);
  assert.equal(isLoopbackUrl('not a url'), false);
});

test('runner is loopback-only, attempts Lighthouse, and records it honestly', () => {
  const src = readRunSource();
  assert.match(src, /isLoopbackUrl\(/);
  assert.match(src, /listen\(0, '127\.0\.0\.1'/);
  // Lighthouse is attempted, and when absent recorded unavailable with
  // a reason — never reported as a measured pass.
  assert.match(src, /lighthouse/);
  assert.match(src, /unavailable/);
  // The lab-leg substitute measures via PerformanceObserver.
  assert.match(src, /largest-contentful-paint/);
  assert.match(src, /layout-shift/);
});

test(
  'browser run report covers routes and bundle with no failed legs',
  { skip: process.env.DEVWEFT_Q52_BROWSER !== '1' },
  () => {
    const reportPath = join(qualityDir, 'out', 'report.json');
    assert.ok(
      existsSync(reportPath),
      'report.json missing — run: node packages/website/test/quality-5-2/run.mjs',
    );
    const report = JSON.parse(readFileSync(reportPath, 'utf8')) as {
      summary: { legsRun: number; legsFailed: number };
      routes: Array<{
        label: string;
        status: string;
        violations: string[];
      }>;
      bundle: { status: string; violations: string[]; files: Array<{ name: string; gzipBytes: number }> };
      lighthouse: { status: string; reason?: string };
    };
    assert.ok(report.summary.legsRun >= 2, `legs run: ${report.summary.legsRun}`);
    assert.equal(report.summary.legsFailed, 0);
    for (const route of report.routes) {
      assert.equal(route.status, 'ok', `${route.label} leg ok`);
      assert.deepEqual(route.violations, [], `${route.label} within vitals budgets`);
    }
    // Bundle: every shipped JS file within the per-route gzip budget.
    assert.equal(report.bundle.status, 'ok');
    assert.deepEqual(report.bundle.violations, []);
    assert.ok(report.bundle.files.length >= 1, 'at least one JS file measured');
    for (const f of report.bundle.files) {
      assert.ok(f.gzipBytes <= BUDGETS.jsGzipBytesPerRoute, `${f.name} ${f.gzipBytes}B`);
    }
    // Lighthouse: either genuinely run, or an honest unavailable record.
    if (report.lighthouse.status === 'unavailable') {
      assert.ok(
        report.lighthouse.reason && report.lighthouse.reason.length > 10,
        'lighthouse unavailable reason recorded',
      );
    }
  },
);
