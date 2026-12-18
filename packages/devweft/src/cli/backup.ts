// `devweft backup create|verify|restore` (F3, production-pilot-readiness):
// local operator commands for the primary SQLite store. `create` is
// online-safe (SQLite `VACUUM INTO`); `restore` replaces the store and must
// run with the controller stopped. Runbook: docs/operations/BACKUP-RESTORE.md.
import { join } from 'node:path';
import type { DataRoots } from '../platform/index.ts';
import {
  createBackup,
  defaultBackupFile,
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

const USAGE = 'Usage: devweft backup create [<file>] | verify <file> | restore <file> [--force]';

function formatCounts(c: BackupCounts): string {
  return `tasks ${c.tasks}, events ${c.events}, evidence ${c.evidence}, projects ${c.projects}, schema v${c.schemaVersion}`;
}

function storePath(roots: DataRoots): string {
  return join(roots.data, 'devweft.db');
}

export async function runBackupCommand(options: BackupCliOptions, io: CliIo): Promise<number> {
  let parsed;
  try {
    parsed = parseArgs({
      args: options.args,
      allowPositionals: true,
      options: { force: { type: 'boolean' }, json: { type: 'boolean' } },
    });
  } catch (err) {
    io.stderr(`devweft backup: ${err instanceof Error ? err.message : String(err)}\n${USAGE}\n`);
    return EXIT_USAGE;
  }
  const sub = parsed.positionals[0];
  const rest = parsed.positionals.slice(1);
  if (sub === 'create') {
    if (rest.length > 1) return usage(io);
    const file = rest[0] ?? defaultBackupFile(options.roots.data);
    try {
      const result = createBackup(storePath(options.roots), file);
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
    const target = storePath(options.roots);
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
  return usage(io);
}

function usage(io: CliIo): number {
  io.stderr(`${USAGE}\n`);
  return EXIT_USAGE;
}
