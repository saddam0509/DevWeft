// Quality 5.2 budget definition (website-v2-story task 5.2; brief
// WEB-06, spec 'Website performance budget'): pure data + predicates
// so node --test can assert the thresholds without a browser. The
// browser runner (run.mjs) mirrors these constants — keep in sync;
// the always-on test in ../quality-5-2.test.ts pins this copy.
import { gzipSync } from 'node:zlib';

export interface BudgetThresholds {
  /** p75 LCP ceiling in milliseconds (spec: ≤ 2.5s). */
  lcpMs: number;
  /** p75 INP ceiling in milliseconds (spec: ≤ 200ms). */
  inpMs: number;
  /** p75 CLS ceiling (spec: ≤ 0.1). */
  cls: number;
  /** JavaScript per route ceiling, gzipped bytes (spec: ≤ 120 KB). */
  jsGzipBytesPerRoute: number;
}

export const BUDGETS: BudgetThresholds = {
  lcpMs: 2500,
  inpMs: 200,
  cls: 0.1,
  jsGzipBytesPerRoute: 120 * 1024,
};

export interface RouteDef {
  hash: string;
  label: string;
}

/** Representative routes: home covers the story modules; learn covers M9. */
export const ROUTES: readonly RouteDef[] = [
  { hash: '#/', label: 'home' },
  { hash: '#/learn', label: 'learn' },
];

/** Loopback guard: only 127.0.0.1 / localhost http URLs may be tested. */
export function isLoopbackUrl(url: string): boolean {
  let parsed: URL;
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

/** Gzipped size in bytes — the same measure `vite build` reports. */
export function gzipBytes(data: Buffer): number {
  return gzipSync(data).length;
}

export interface Vitals {
  lcpMs: number | null;
  inpMs: number | null;
  cls: number | null;
}

/**
 * Assess measured vitals against BUDGETS. Returns one violation string
 * per breached or unmeasured metric — an unmeasured metric is always a
 * violation (never a silent pass), and negative values are rejected.
 */
export function assessVitals(v: Vitals): string[] {
  const violations: string[] = [];
  if (v.lcpMs === null) violations.push('LCP unmeasured (limit 2500ms)');
  else if (!(v.lcpMs >= 0)) violations.push(`LCP invalid: ${v.lcpMs}ms`);
  else if (v.lcpMs > BUDGETS.lcpMs) violations.push(`LCP ${Math.round(v.lcpMs)}ms > ${BUDGETS.lcpMs}ms`);
  if (v.inpMs === null) violations.push('INP unmeasured (limit 200ms)');
  else if (!(v.inpMs >= 0)) violations.push(`INP invalid: ${v.inpMs}ms`);
  else if (v.inpMs > BUDGETS.inpMs) violations.push(`INP ${Math.round(v.inpMs)}ms > ${BUDGETS.inpMs}ms`);
  if (v.cls === null) violations.push('CLS unmeasured (limit 0.1)');
  else if (!(v.cls >= 0)) violations.push(`CLS invalid: ${v.cls}`);
  else if (v.cls > BUDGETS.cls) violations.push(`CLS ${v.cls.toFixed(3)} > ${BUDGETS.cls}`);
  return violations;
}

export interface BundleFile {
  name: string;
  gzipBytes: number;
}

/**
 * Assess shipped JS files against the per-route gzip budget. Each file
 * is charged against the budget (conservative: the app is one bundle,
 * so per-file is the only route-level charge available offline).
 */
export function assessBundle(files: BundleFile[]): string[] {
  const violations: string[] = [];
  for (const f of files) {
    if (f.gzipBytes > BUDGETS.jsGzipBytesPerRoute) {
      violations.push(
        `${f.name}: ${Math.round(f.gzipBytes / 1024)} KB gzip exceeds 120 KB gzip per-route budget`,
      );
    }
  }
  return violations;
}
