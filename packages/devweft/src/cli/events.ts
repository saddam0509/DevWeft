// `devweft events prune --older-than-days <n> --yes` (F11,
// production-pilot-readiness): operator retention command for the event log.
// Opens the store for this maintenance write and deletes events older than
// the cutoff, recording one `events-pruned` audit event. Stop the controller
// first for a quiet maintenance window (documented in BACKUP-RESTORE.md).
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import type { DataRoots } from '../platform/index.ts';
import { openStore } from '../store/index.ts';
import { EXIT_FAILURE, EXIT_OK, EXIT_USAGE } from './client.ts';
import type { CliIo } from './index.ts';

export interface EventsCliOptions {
  roots: DataRoots;
  args: string[];
  json: boolean;
  /** Injectable clock (tests). */
  now?: () => number;
}

const USAGE = 'Usage: devweft events prune --older-than-days <days> --yes [--json]';

export async function runEventsCommand(options: EventsCliOptions, io: CliIo): Promise<number> {
  const sub = options.args[0];
  if (sub !== 'prune') {
    io.stderr(`${USAGE}\n`);
    return EXIT_USAGE;
  }
  let parsed;
  try {
    parsed = parseArgs({
      args: options.args.slice(1),
      allowPositionals: false,
      options: { 'older-than-days': { type: 'string' }, yes: { type: 'boolean' }, json: { type: 'boolean' } },
    });
  } catch (err) {
    io.stderr(`devweft events: ${err instanceof Error ? err.message : String(err)}\n${USAGE}\n`);
    return EXIT_USAGE;
  }
  const rawDays = parsed.values['older-than-days'];
  const days = typeof rawDays === 'string' ? Number(rawDays) : NaN;
  if (!Number.isInteger(days) || days < 1) {
    io.stderr(`devweft events prune: --older-than-days must be a positive whole number\n${USAGE}\n`);
    return EXIT_USAGE;
  }
  if (parsed.values.yes !== true) {
    io.stderr('devweft events prune: deletion is permanent; pass --yes to confirm\n');
    return EXIT_USAGE;
  }
  const file = join(options.roots.data, 'devweft.db');
  if (!existsSync(file)) {
    io.stderr(`devweft events prune: store not found at ${file}\n`);
    return EXIT_FAILURE;
  }
  const now = (options.now ?? Date.now)();
  const cutoff = now - days * 86_400_000;
  let deleted = 0;
  try {
    const store = openStore(file);
    try {
      deleted = store.pruneEvents(cutoff);
    } finally {
      store.close();
    }
  } catch (err) {
    io.stderr(`devweft events prune: ${err instanceof Error ? err.message : String(err)}\n`);
    return EXIT_FAILURE;
  }
  if (options.json) {
    io.stdout(`${JSON.stringify({ deleted, cutoff, olderThanDays: days })}\n`);
  } else {
    io.stdout(`events pruned: ${deleted} event(s) older than ${days} day(s)\n`);
  }
  return EXIT_OK;
}
