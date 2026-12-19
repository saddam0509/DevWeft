// `devweft store check|compact|export|import`: read-only health, compaction and
// portable export/import for the primary SQLite store. Import refuses an
// existing store unless `--force`, and always builds the schema with the
// current migrations. Local only: no network.
import { join } from 'node:path';
import type { DataRoots } from '../platform/index.ts';
import {
  checkStore,
  compactStore,
  exportStore,
  importStore,
  ImportConflictError,
  readExportManifest,
} from '../store/index.ts';
import { parseArgs } from 'node:util';
import { sanitize } from './render.ts';
import { EXIT_FAILURE, EXIT_OK, EXIT_USAGE } from './client.ts';
import type { CliIo } from './index.ts';

export interface StoreCliOptions {
  roots: DataRoots;
  args: string[];
  json: boolean;
}

const USAGE = 'Usage: devweft store check [--json] | compact | export <dir> | import <dir> [--force] [--replace-conflicts]';

function storePath(roots: DataRoots): string {
  return join(roots.data, 'devweft.db');
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KiB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MiB`;
}

export async function runStoreCommand(options: StoreCliOptions, io: CliIo): Promise<number> {
  let parsed;
  try {
    parsed = parseArgs({
      args: options.args,
      allowPositionals: true,
      options: { json: { type: 'boolean' }, force: { type: 'boolean' }, 'replace-conflicts': { type: 'boolean' } },
    });
  } catch (err) {
    io.stderr(`devweft store: ${err instanceof Error ? err.message : String(err)}\n${USAGE}\n`);
    return EXIT_USAGE;
  }
  const sub = parsed.positionals[0];
  const rest = parsed.positionals.slice(1);
  const target = storePath(options.roots);
  if (sub === 'check') {
    if (rest.length !== 0) return usage(io);
    try {
      const report = checkStore(target, { evidenceDir: join(options.roots.data, 'evidence') });
      if (options.json) {
        io.stdout(`${JSON.stringify(report)}\n`);
        return report.ok ? EXIT_OK : EXIT_FAILURE;
      }
      io.stdout(`store: ${sanitize(report.storeFile)}\n`);
      io.stdout(`schema: v${report.schemaVersion} (this build knows v${report.latestSchemaVersion})\n`);
      io.stdout(
        `counts: tasks ${report.counts.tasks}, events ${report.counts.events}, evidence ${report.counts.evidence}, projects ${report.counts.projects}\n`,
      );
      io.stdout(
        `size: ${formatBytes(report.sizes.bytes)} (wal ${formatBytes(report.sizes.walBytes)}, shm ${formatBytes(report.sizes.shmBytes)})\n`,
      );
      io.stdout(`integrity: ${report.integrity.length === 0 ? 'ok' : report.integrity.join('; ')}\n`);
      io.stdout(`foreign keys: ${report.foreignKeyViolations} violation(s)\n`);
      io.stdout(
        `evidence: ${report.evidence.rows} row(s), ${report.evidence.files} file(s)${report.evidence.checkedDir ? '' : ' (not checked)'}\n`,
      );
      for (const file of report.evidence.missingFiles) io.stdout(`  missing evidence file: ${sanitize(file)}\n`);
      if (report.evidence.missingTotal > report.evidence.missingFiles.length) {
        io.stdout(`  ... ${report.evidence.missingTotal - report.evidence.missingFiles.length} more missing\n`);
      }
      io.stdout(`snapshots: ${report.snapshots.length}\n`);
      for (const s of report.snapshots) {
        io.stdout(`  v${s.version}  ${new Date(s.createdAt).toISOString()}  ${formatBytes(s.bytes)}  ${s.verified ? 'verified' : 'damaged'}\n`);
      }
      if (report.ok) io.stdout('store check: ok\n');
      else {
        for (const problem of report.problems) io.stderr(`store check: ${problem}\n`);
      }
      return report.ok ? EXIT_OK : EXIT_FAILURE;
    } catch (err) {
      io.stderr(`devweft store check: ${err instanceof Error ? err.message : String(err)}\n`);
      return EXIT_FAILURE;
    }
  }
  if (sub === 'compact') {
    if (rest.length !== 0) return usage(io);
    try {
      const result = compactStore(target);
      if (options.json) io.stdout(`${JSON.stringify(result)}\n`);
      else io.stdout(`store compacted: ${formatBytes(result.before)} -> ${formatBytes(result.after)} (saved ${formatBytes(result.saved)})\n`);
      return EXIT_OK;
    } catch (err) {
      io.stderr(`devweft store compact: ${err instanceof Error ? err.message : String(err)}\n`);
      return EXIT_FAILURE;
    }
  }
  if (sub === 'export') {
    if (rest.length !== 1) return usage(io);
    const dir = rest[0] as string;
    try {
      const result = exportStore(target, dir);
      if (options.json) io.stdout(`${JSON.stringify(result)}\n`);
      else {
        io.stdout(`store exported to ${sanitize(result.dir)} (schema v${result.schemaVersion})\n`);
        io.stdout(`tables: ${result.tables.length}, rows: ${result.totalRows}\n`);
      }
      return EXIT_OK;
    } catch (err) {
      io.stderr(`devweft store export: ${err instanceof Error ? err.message : String(err)}\n`);
      return EXIT_FAILURE;
    }
  }
  if (sub === 'import') {
    if (rest.length !== 1) return usage(io);
    const dir = rest[0] as string;
    try {
      const manifest = readExportManifest(dir);
      const result = importStore(dir, target, {
        force: parsed.values.force === true,
        conflicts: parsed.values['replace-conflicts'] === true ? 'replace' : 'refuse',
      });
      if (options.json) io.stdout(`${JSON.stringify({ manifest, result })}\n`);
      else {
        io.stdout(`store imported into ${sanitize(result.target)} (from schema v${manifest.schemaVersion})\n`);
        io.stdout(`tables: ${result.tables.length}, rows: ${result.totalRows}\n`);
        if (result.unchangedRows > 0) io.stdout(`unchanged: ${result.unchangedRows} row(s) already matched\n`);
        if (result.replacedRows > 0) io.stdout(`replaced: ${result.replacedRows} row(s) with --replace-conflicts\n`);
        if (result.skippedTables.length > 0) {
          io.stderr(`import: skipped tables this schema does not know: ${result.skippedTables.join(', ')}\n`);
        }
        for (const s of result.skippedColumns) {
          io.stderr(`import: ${s.table} dropped unknown column(s): ${s.columns.join(', ')}\n`);
        }
      }
      return EXIT_OK;
    } catch (err) {
      if (err instanceof ImportConflictError) {
        if (options.json) {
          io.stdout(`${JSON.stringify({ error: 'import-conflict', conflicts: err.conflicts })}\n`);
        } else {
          io.stderr(
            `devweft store import: refused: ${err.conflicts.length} row(s) would replace data already in the store\n`,
          );
          for (const conflict of err.conflicts.slice(0, 10)) {
            io.stderr(
              `  ${conflict.table} ${JSON.stringify(conflict.key)} differs in: ${conflict.columns.join(', ')}\n`,
            );
          }
          if (err.conflicts.length > 10) io.stderr(`  ... ${err.conflicts.length - 10} more\n`);
          io.stderr('  pass --replace-conflicts to replace these rows\n');
        }
        return EXIT_FAILURE;
      }
      io.stderr(`devweft store import: ${err instanceof Error ? err.message : String(err)}\n`);
      return EXIT_FAILURE;
    }
  }
  return usage(io);
}

function usage(io: CliIo): number {
  io.stderr(`${USAGE}\n`);
  return EXIT_USAGE;
}
