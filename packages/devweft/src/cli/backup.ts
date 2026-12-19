// `devweft backup` (F3, production-pilot-readiness; recovery follow-ups):
// local operator commands for the primary SQLite store. `create` is
// online-safe (SQLite `VACUUM INTO`); `restore` replaces the store and must
// run with the controller stopped. `snapshots`, `prune`, `rehearse` and
// `recover` cover the automatic pre-migration snapshots. Runbook:
// docs/operations/BACKUP-RESTORE.md.
import { join } from 'node:path';
import type { DataRoots } from '../platform/index.ts';
import {
  createBackup,
  defaultBackupFile,
  listPreMigrationSnapshots,
  prunePreMigrationSnapshots,
  recoverStoreFromSnapshot,
  rehearseMigration,
  restoreBackup,
  verifyBackup,
} from '../store/index.ts';
import type { BackupCounts } from '../store/index.ts';
import { parseArgs } from 'node:util';
import { sanitize } from './render.ts';
import { EXIT_FAILURE, EXIT_OK, EXIT_USAGE } from './client.ts';
import type { CliIo } from './index.ts';

export interface BackupCliOptions {
  roots: DataRoots;
  args: string[];
  json: boolean;
}

const USAGE =
  'Usage: devweft backup create [<file>] | verify <file> | restore <file> [--force] | ' +
  'snapshots | prune --keep <n> | rehearse | recover [--yes]';

function formatCounts(c: BackupCounts): string {
  return `tasks ${c.tasks}, events ${c.events}, evidence ${c.evidence}, projects ${c.projects}, schema v${c.schemaVersion}`;
}

function storePath(roots: DataRoots): string {
  return join(roots.data, 'devweft.db');
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KiB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MiB`;
}

export async function runBackupCommand(options: BackupCliOptions, io: CliIo): Promise<number> {
  let parsed;
  try {
    parsed = parseArgs({
      args: options.args,
      allowPositionals: true,
      options: { force: { type: 'boolean' }, json: { type: 'boolean' }, keep: { type: 'string' }, yes: { type: 'boolean' } },
    });
  } catch (err) {
    io.stderr(`devweft backup: ${err instanceof Error ? err.message : String(err)}\n${USAGE}\n`);
    return EXIT_USAGE;
  }
  const sub = parsed.positionals[0];
  const rest = parsed.positionals.slice(1);
  const target = storePath(options.roots);
  if (sub === 'create') {
    if (rest.length > 1) return usage(io);
    const file = rest[0] ?? defaultBackupFile(options.roots.data);
    try {
      const result = createBackup(target, file);
      if (options.json) {
        io.stdout(`${JSON.stringify({ file: result.file, sha256: result.sha256, counts: result.counts })}\n`);
      } else {
        io.stdout(`backup created: ${sanitize(result.file)}\n`);
        io.stdout(`sha256: ${result.sha256}\n`);
        io.stdout(`counts: ${formatCounts(result.counts)}\n`);
      }
      return EXIT_OK;
    } catch (err) {
      io.stderr(`devweft backup create: ${err instanceof Error ? err.message : String(err)}\n`);
      return EXIT_FAILURE;
    }
  }
  if (sub === 'verify') {
    if (rest.length !== 1) return usage(io);
    const file = rest[0] as string;
    const problems = verifyBackup(file);
    if (problems.length > 0) {
      for (const p of problems) io.stderr(`devweft backup verify: ${p}\n`);
      return EXIT_FAILURE;
    }
    if (options.json) io.stdout(`${JSON.stringify({ file, ok: true })}\n`);
    else io.stdout(`backup ok: ${sanitize(file)}\n`);
    return EXIT_OK;
  }
  if (sub === 'restore') {
    if (rest.length !== 1) return usage(io);
    const file = rest[0] as string;
    try {
      const counts = restoreBackup(file, target, { force: parsed.values.force === true });
      if (options.json) {
        io.stdout(`${JSON.stringify({ restored: target, file, counts })}\n`);
      } else {
        io.stdout(`store restored: ${sanitize(target)}\n`);
        io.stdout(`counts: ${formatCounts(counts)}\n`);
      }
      return EXIT_OK;
    } catch (err) {
      io.stderr(`devweft backup restore: ${err instanceof Error ? err.message : String(err)}\n`);
      return EXIT_FAILURE;
    }
  }
  if (sub === 'snapshots') {
    if (rest.length !== 0) return usage(io);
    let snapshots;
    try {
      snapshots = listPreMigrationSnapshots(target);
    } catch (err) {
      io.stderr(`devweft backup snapshots: ${err instanceof Error ? err.message : String(err)}\n`);
      return EXIT_FAILURE;
    }
    if (options.json) {
      io.stdout(`${JSON.stringify({ store: target, snapshots })}\n`);
      return EXIT_OK;
    }
    if (snapshots.length === 0) {
      io.stdout(`no pre-migration snapshots beside ${sanitize(target)}\n`);
      return EXIT_OK;
    }
    for (const s of snapshots) {
      const state = s.verified ? 'verified' : `damaged (${s.problems.join('; ')})`;
      io.stdout(`v${s.version}  ${new Date(s.createdAt).toISOString()}  ${formatBytes(s.bytes)}  ${state}  ${sanitize(s.file)}\n`);
    }
    return EXIT_OK;
  }
  if (sub === 'prune') {
    if (rest.length !== 0) return usage(io);
    const keepText = parsed.values.keep;
    const keep = Number(keepText);
    if (typeof keepText !== 'string' || !Number.isInteger(keep) || keep < 1) {
      io.stderr(`devweft backup prune: --keep must be a whole number of 1 or more\n${USAGE}\n`);
      return EXIT_USAGE;
    }
    try {
      const result = prunePreMigrationSnapshots(target, keep);
      if (options.json) io.stdout(`${JSON.stringify({ kept: result.kept.map((s) => s.file), removed: result.removed })}\n`);
      else {
        for (const file of result.removed) io.stdout(`removed ${sanitize(file)}\n`);
        io.stdout(`kept ${result.kept.length} snapshot(s)\n`);
      }
      return EXIT_OK;
    } catch (err) {
      io.stderr(`devweft backup prune: ${err instanceof Error ? err.message : String(err)}\n`);
      return EXIT_FAILURE;
    }
  }
  if (sub === 'rehearse') {
    if (rest.length !== 0) return usage(io);
    try {
      const report = rehearseMigration(target);
      if (options.json) {
        io.stdout(`${JSON.stringify(report)}\n`);
        return report.ok ? EXIT_OK : EXIT_FAILURE;
      }
      io.stdout(`rehearsal ${report.ok ? 'ok' : 'FAILED'}: schema v${report.fromVersion} -> v${report.toVersion} on a copy\n`);
      io.stdout(`copy counts: ${formatCounts(report.counts)} (${report.durationMs} ms)\n`);
      for (const problem of report.problems) io.stderr(`rehearse: ${problem}\n`);
      io.stdout('the live store was not changed\n');
      return report.ok ? EXIT_OK : EXIT_FAILURE;
    } catch (err) {
      io.stderr(`devweft backup rehearse: ${err instanceof Error ? err.message : String(err)}\n`);
      return EXIT_FAILURE;
    }
  }
  if (sub === 'recover') {
    if (rest.length !== 0) return usage(io);
    if (parsed.values.yes !== true) {
      io.stderr(
        `devweft backup recover: stop the controller first, then rerun with --yes.\n` +
          `This replaces ${sanitize(target)} with the newest verified pre-migration snapshot and keeps the damaged file beside it.\n`,
      );
      return EXIT_USAGE;
    }
    try {
      const result = recoverStoreFromSnapshot(target);
      if (options.json) io.stdout(`${JSON.stringify(result)}\n`);
      else {
        io.stdout(`store recovered from ${sanitize(result.usedSnapshot)}\n`);
        io.stdout(`damaged file kept at ${sanitize(result.preservedDamagedFile)}\n`);
        io.stdout(`counts: ${formatCounts(result.counts)}\n`);
      }
      return EXIT_OK;
    } catch (err) {
      io.stderr(`devweft backup recover: ${err instanceof Error ? err.message : String(err)}\n`);
      return EXIT_FAILURE;
    }
  }
  return usage(io);
}

function usage(io: CliIo): number {
  io.stderr(`${USAGE}\n`);
  return EXIT_USAGE;
}
