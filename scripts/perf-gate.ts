// Store performance gate (store recovery follow-ups, item 10): measure the
// operations a user feels on start-up and on a health check, then compare
// against owner-set budgets. While no budget is recorded the run prints the
// measured values and exits clean — the same posture as OA-34 (report-only,
// no invented limit). Local, deterministic in shape, no network.
import { mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkStore, listPreMigrationSnapshots, openStore } from '../packages/devweft/src/store/index.ts';

export interface PerfMeasurement {
  /** Open (and migrate) a fresh store, ms. */
  storeOpenMs: number;
  /** Insert 2,000 events, ms. */
  insertEventsMs: number;
  /** Read-only health check of a 2,000-event store, ms. */
  checkStoreMs: number;
  /** List snapshots beside the store, ms. */
  listSnapshotsMs: number;
  /** Store file bytes after the run. */
  storeBytes: number;
}

export type PerfBudget = Partial<Record<keyof Omit<PerfMeasurement, 'storeBytes'>, number>>;

export interface PerfRow {
  metric: string;
  measured: number;
  budget: number | null;
  over: boolean;
}

/** Compare a measurement with budgets; a missing budget enforces nothing. */
export function comparePerf(measurement: PerfMeasurement, budget: PerfBudget): PerfRow[] {
  const metrics: Array<keyof Omit<PerfMeasurement, 'storeBytes'>> = ['storeOpenMs', 'insertEventsMs', 'checkStoreMs', 'listSnapshotsMs'];
  return metrics.map((metric) => {
    const limit = budget[metric];
    const measured = measurement[metric];
    const over = typeof limit === 'number' && Number.isFinite(limit) && measured > limit;
    return { metric, measured, budget: typeof limit === 'number' && Number.isFinite(limit) ? limit : null, over };
  });
}

/** Run the measurement on a scratch store; removes it afterwards. */
export function measureStorePerformance(eventCount = 2000): PerfMeasurement {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-perf-'));
  const file = join(dir, 'devweft.db');
  try {
    const t0 = performance.now();
    const store = openStore(file);
    const storeOpenMs = performance.now() - t0;
    const t1 = performance.now();
    store.withTransaction(() => {
      for (let i = 0; i < eventCount; i += 1) {
        store.appendEvent({ kind: 'perf.event', actor: 'perf-gate', payload: { i } });
      }
    });
    const insertEventsMs = performance.now() - t1;
    const t2 = performance.now();
    checkStore(file, { evidenceDir: null });
    const checkStoreMs = performance.now() - t2;
    const t3 = performance.now();
    listPreMigrationSnapshots(file);
    const listSnapshotsMs = performance.now() - t3;
    const storeBytes = statSync(file).size;
    store.close();
    return {
      storeOpenMs: Number(storeOpenMs.toFixed(1)),
      insertEventsMs: Number(insertEventsMs.toFixed(1)),
      checkStoreMs: Number(checkStoreMs.toFixed(1)),
      listSnapshotsMs: Number(listSnapshotsMs.toFixed(1)),
      storeBytes,
    };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export function main(json = process.argv.includes('--json')): number {
  const measurement = measureStorePerformance();
  const rows = comparePerf(measurement, {});
  if (json) {
    process.stdout.write(`${JSON.stringify({ measurement, rows })}\n`);
  } else {
    process.stdout.write('store performance (no budget set — report only)\n');
    for (const row of rows) process.stdout.write(`  ${row.metric}: ${row.measured} ms\n`);
    process.stdout.write(`  storeBytes: ${measurement.storeBytes}\n`);
  }
  return rows.some((row) => row.over) ? 1 : 0;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  process.exitCode = main();
}

// Keep the getter honest when typechecked with noUnusedLocals.
void comparePerf;
