// Quality 5.1 (website-v2-story task 5.1; brief WEB-06/QA-20): the
// Playwright viewport/theme matrix definition and, when a real browser
// run has been made (DEVWEFT_Q51_BROWSER=1), its report. The always-on
// assertions pin the matrix the task names — 320/390/768/1024/1280/1440,
// both themes, reduced motion, Firefox + WebKit fallback — plus the
// loopback/overflow/duration predicates the runner relies on. The
// browser legs themselves live in quality-5-1/run.mjs (repo-local
// harness, loopback only); this file never fakes a pass: without the
// env flag the report test is skipped, and a missing report fails it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ENGINES,
  KEYBOARD_WIDTHS,
  REDUCED_MOTION_WIDTHS,
  ROUTES,
  THEMES,
  VIEWPORTS,
  hasHorizontalOverflow,
  isLoopbackUrl,
  isZeroDuration,
} from './quality-5-1/matrix.ts';

const here = dirname(fileURLToPath(import.meta.url));
const qualityDir = join(here, 'quality-5-1');

function readRunSource(): string {
  return readFileSync(join(qualityDir, 'run.mjs'), 'utf8');
}

test('matrix pins the task viewports, themes, engines and routes', () => {
  assert.deepEqual(
    VIEWPORTS.map((v) => v.width),
    [320, 390, 768, 1024, 1280, 1440],
  );
  for (const v of VIEWPORTS) assert.ok(v.height > 0, `height for width ${v.width}`);
  assert.deepEqual([...THEMES], ['dark', 'light']);
  // Chromium primary; Firefox + WebKit are the named fallback engines.
  assert.deepEqual([...ENGINES], ['chromium', 'firefox', 'webkit']);
  assert.ok(ROUTES.some((r) => r.hash === '#/'), 'home route in matrix');
  assert.ok(ROUTES.some((r) => r.hash === '#/learn'), 'learn route in matrix');
  // Reduced-motion and keyboard legs span the narrow and wide ends.
  assert.ok(REDUCED_MOTION_WIDTHS.includes(320) && REDUCED_MOTION_WIDTHS.includes(1440));
  assert.ok(KEYBOARD_WIDTHS.includes(320) && KEYBOARD_WIDTHS.includes(1440));
});

test('loopback guard accepts only 127.0.0.1/localhost http URLs', () => {
  assert.equal(isLoopbackUrl('http://127.0.0.1:5173/#/'), true);
  assert.equal(isLoopbackUrl('http://localhost:4321/'), true);
  assert.equal(isLoopbackUrl('https://example.com/'), false);
  assert.equal(isLoopbackUrl('http://192.168.1.5:5173/'), false);
  assert.equal(isLoopbackUrl('http://127.0.0.1.evil.example/'), false);
  assert.equal(isLoopbackUrl('not a url'), false);
});

test('overflow and zero-duration predicates', () => {
  assert.equal(hasHorizontalOverflow(320, 320), false);
  assert.equal(hasHorizontalOverflow(321, 320), false); // 1px sub-pixel tolerance
  assert.equal(hasHorizontalOverflow(322, 320), true);
  assert.equal(hasHorizontalOverflow(1440, 1440), false);
  assert.equal(isZeroDuration('0s'), true);
  assert.equal(isZeroDuration('0ms'), true);
  assert.equal(isZeroDuration('0.0s'), true);
  assert.equal(isZeroDuration(''), true);
  assert.equal(isZeroDuration('0.65s'), false);
  assert.equal(isZeroDuration('900ms'), false);
});

test('browser runner is loopback-only and records axe honestly', () => {
  const src = readRunSource();
  // Hard safety: the runner refuses a non-loopback base URL before any
  // browser launches, and only ever binds 127.0.0.1.
  assert.match(src, /isLoopbackUrl\(/);
  assert.match(src, /listen\(0, '127\.0\.0\.1'/);
  // axe-core is not an installed dependency here; the runner must say
  // so precisely instead of reporting a pass it never measured.
  assert.match(src, /axe-core/);
  assert.match(src, /unavailable/);
  // Reduced motion is a real context option, not a CSS afterthought.
  assert.match(src, /reducedMotion: 'reduce'/);
});

test(
  'browser run report covers the matrix with no failed legs',
  { skip: process.env.DEVWEFT_Q51_BROWSER !== '1' },
  () => {
    const reportPath = join(qualityDir, 'out', 'report.json');
    assert.ok(
      existsSync(reportPath),
      'report.json missing — run: node packages/website/test/quality-5-1/run.mjs',
    );
    const report = JSON.parse(readFileSync(reportPath, 'utf8')) as {
      summary: { legsRun: number; legsFailed: number; enginesOk: string[] };
      engines: Record<string, { status: string; reason?: string; legsFailed: number }>;
      axe: { status: string; reason?: string };
    };
    assert.ok(report.summary.legsRun >= 20, `legs run: ${report.summary.legsRun}`);
    assert.equal(report.summary.legsFailed, 0);
    assert.ok(report.summary.enginesOk.includes('chromium'), 'chromium primary ran');
    for (const engine of ['firefox', 'webkit'] as const) {
      const legs = report.engines[engine];
      assert.ok(legs, `${engine} recorded (ok or precisely unavailable)`);
      if (legs.status === 'unavailable') {
        assert.ok(legs.reason && legs.reason.length > 10, `${engine} unavailable reason recorded`);
      } else {
        assert.equal(legs.legsFailed, 0, `${engine} legs failed`);
      }
    }
    // axe: either genuinely run, or an honest unavailable record —
    // never an unqualified pass.
    if (report.axe.status === 'unavailable') {
      assert.ok(report.axe.reason && report.axe.reason.length > 10, 'axe unavailable reason recorded');
    }
  },
);
