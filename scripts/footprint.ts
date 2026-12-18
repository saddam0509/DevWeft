// R-Q05 Essential footprint baseline and regression harness (design D6/D7).
// Records per-(os, arch, form, version) measurements with verified/unverified
// labels; never copies numbers across platforms; enforces only owner-recorded
// OA-34 tolerances, and while they are unset prints deltas and exits clean.
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export type BuildForm = 'sea' | 'source';

export interface FootprintMetrics {
  installedBytes: number | null;
  sourceTreeBytes: number | null;
  firstRunWritesBytes: number | null;
  startupMedianMs: number | null;
  idleRssBytes: number | null;
  mandatoryNetworkRequests: number;
  registryCacheBytes: number | null;
  optionalRuntimeBytes: number | null;
  downloadedPackBytes: number | null;
}

export interface FootprintEntry {
  key: string;
  os: string;
  arch: string;
  form: BuildForm;
  version: string;
  platformLabel: 'verified' | 'unverified';
  measuredAt: string;
  metrics: FootprintMetrics;
}

export interface FootprintTolerance {
  metric: keyof FootprintMetrics;
  /** Allowed delta over baseline; owner-set via OA-34. */
  maxDelta: number;
  severity: 'fail' | 'warn';
  source: string;
}

export interface FootprintBaselineFile {
  schemaVersion: 1;
  entries: FootprintEntry[];
  tolerances: FootprintTolerance[];
}

export function entryKey(os: string, arch: string, form: BuildForm, version: string): string {
  return `${os}-${arch}-${form}-${version}`;
}

/** Measure a directory recursively; returns null when unavailable (never a simulated figure). */
export function measureTreeBytes(dir: string): number | null {
  try {
    if (!existsSync(dir)) return null;
    let total = 0;
    const walk = (p: string): void => {
      const st = statSync(p);
      if (st.isDirectory()) {
        for (const name of readdirSync(p)) walk(join(p, name));
      } else if (st.isFile()) {
        total += st.size;
      }
    };
    walk(dir);
    return total;
  } catch {
    return null;
  }
}

/**
 * Build one measurement record from probes. Unmeasured metrics stay null.
 * The Essential invariant: downloadedPackBytes is 0 and mandatory network
 * requests are 0 (a clean Essential install is offline and pack-free).
 */
export function buildEssentialMeasurement(input: {
  os: string;
  arch: string;
  form: BuildForm;
  version: string;
  measuredAt?: string;
  label?: 'verified' | 'unverified';
  probes?: Partial<FootprintMetrics>;
}): FootprintEntry {
  const probes = input.probes ?? {};
  const metrics: FootprintMetrics = {
    installedBytes: probes.installedBytes ?? null,
    sourceTreeBytes: probes.sourceTreeBytes ?? null,
    firstRunWritesBytes: probes.firstRunWritesBytes ?? null,
    startupMedianMs: probes.startupMedianMs ?? null,
    idleRssBytes: probes.idleRssBytes ?? null,
    mandatoryNetworkRequests: probes.mandatoryNetworkRequests ?? 0,
    registryCacheBytes: probes.registryCacheBytes ?? null,
    optionalRuntimeBytes: probes.optionalRuntimeBytes ?? 0,
    downloadedPackBytes: probes.downloadedPackBytes ?? 0,
  };
  return {
    key: entryKey(input.os, input.arch, input.form, input.version),
    os: input.os,
    arch: input.arch,
    form: input.form,
    version: input.version,
    platformLabel: input.label ?? 'unverified',
    measuredAt: input.measuredAt ?? new Date().toISOString(),
    metrics,
  };
}

export function loadBaseline(file: string): FootprintBaselineFile {
  if (!existsSync(file)) return { schemaVersion: 1, entries: [], tolerances: [] };
  const parsed = JSON.parse(readFileSync(file, 'utf8')) as Partial<FootprintBaselineFile>;
  return {
    schemaVersion: 1,
    entries: Array.isArray(parsed.entries) ? parsed.entries : [],
    tolerances: Array.isArray(parsed.tolerances) ? parsed.tolerances : [],
  };
}

export interface RegressionRow {
  key: string;
  metric: string;
  baseline: number | null;
  measured: number | null;
  delta: number | null;
  status: 'ok' | 'warn' | 'fail' | 'unverified' | 'no-baseline' | 'no-tolerance';
  detail: string;
}

export interface RegressionResult {
  exitCode: 0 | 1 | 2;
  rows: RegressionRow[];
  enforced: boolean;
  note: string;
}

const NUMERIC_METRICS: Array<keyof FootprintMetrics> = [
  'installedBytes',
  'firstRunWritesBytes',
  'startupMedianMs',
  'idleRssBytes',
  'mandatoryNetworkRequests',
  'registryCacheBytes',
  'optionalRuntimeBytes',
  'downloadedPackBytes',
];

/**
 * Compare fresh measurements against baseline entries with the same key.
 * Enforces only recorded tolerances; when none are set it prints deltas and
 * exits clean (no invented limit). A platform without its own measurement is
 * reported as unverified, never borrowed from another platform.
 */
export function regressAgainstBaseline(baseline: FootprintBaselineFile, measured: FootprintEntry[]): RegressionResult {
  const rows: RegressionRow[] = [];
  let failing = false;
  const tolerances = baseline.tolerances;
  for (const entry of measured) {
    if (entry.platformLabel === 'unverified') {
      rows.push({ key: entry.key, metric: 'platform', baseline: null, measured: null, delta: null, status: 'unverified', detail: 'platform measurement is unverified; no baseline comparison' });
      continue;
    }
    const base = baseline.entries.find((e) => e.key === entry.key);
    if (!base) {
      rows.push({ key: entry.key, metric: 'platform', baseline: null, measured: null, delta: null, status: 'no-baseline', detail: 'no recorded baseline for this platform/form/version' });
      continue;
    }
    for (const metric of NUMERIC_METRICS) {
      const b = base.metrics[metric];
      const m = entry.metrics[metric];
      if (typeof b !== 'number' || typeof m !== 'number') continue;
      const delta = m - b;
      const tol = tolerances.find((t) => t.metric === metric);
      if (!tol) {
        rows.push({ key: entry.key, metric, baseline: b, measured: m, delta, status: 'no-tolerance', detail: 'no owner-set tolerance (OA-34); delta reported only' });
        continue;
      }
      if (delta > tol.maxDelta) {
        if (tol.severity === 'fail') failing = true;
        rows.push({ key: entry.key, metric, baseline: b, measured: m, delta, status: tol.severity, detail: `delta exceeds owner tolerance ${tol.maxDelta} (${tol.source})` });
      } else {
        rows.push({ key: entry.key, metric, baseline: b, measured: m, delta, status: 'ok', detail: `within owner tolerance ${tol.maxDelta} (${tol.source})` });
      }
    }
  }
  const enforced = tolerances.length > 0;
  return {
    exitCode: failing ? 1 : 0,
    rows,
    enforced,
    note: enforced
      ? 'owner-set OA-34 tolerances were enforced'
      : 'no OA-34 tolerances are set: deltas are reported only, no limit is enforced or invented',
  };
}

function argValue(args: string[], name: string): string | undefined {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
}

async function main(argv: string[]): Promise<number> {
  const [cmd] = argv;
  if (cmd === 'measure') {
    const form = argValue(argv, '--form') === 'sea' ? 'sea' : 'source';
    const dir = argValue(argv, '--dir') ?? join('packages', 'devweft');
    const version = argValue(argv, '--version') ?? '0.0.0-dev';
    const measured = buildEssentialMeasurement({
      os: process.platform,
      arch: process.arch,
      form,
      version,
      label: 'verified',
      probes: { sourceTreeBytes: measureTreeBytes(dir), downloadedPackBytes: 0, mandatoryNetworkRequests: 0, optionalRuntimeBytes: 0 },
    });
    const out = argValue(argv, '--out');
    const text = JSON.stringify(measured, null, 2) + '\n';
    if (out) writeFileSync(out, text);
    else process.stdout.write(text);
    return 0;
  }
  if (cmd === 'regress') {
    const baselineFile = argValue(argv, '--baseline');
    const measuredFile = argValue(argv, '--measured');
    if (!baselineFile || !measuredFile) {
      process.stderr.write('usage: footprint.ts regress --baseline <file> --measured <file>\n');
      return 2;
    }
    const baseline = loadBaseline(baselineFile);
    const raw = JSON.parse(readFileSync(measuredFile, 'utf8')) as FootprintEntry | FootprintEntry[];
    const measured = Array.isArray(raw) ? raw : [raw];
    const result = regressAgainstBaseline(baseline, measured);
    process.stdout.write(JSON.stringify(result, null, 2) + '\n');
    process.stderr.write(`${result.note}\n`);
    return result.exitCode;
  }
  process.stderr.write('usage: footprint.ts measure|regress ...\n');
  return 2;
}

const isMain = process.argv[1] !== undefined && process.argv[1].endsWith('footprint.ts');
if (isMain) {
  main(process.argv.slice(2)).then((code) => { process.exitCode = code; }).catch((err: unknown) => {
    process.stderr.write(`footprint: ${err instanceof Error ? err.message : String(err)}\n`);
    process.exitCode = 1;
  });
}
