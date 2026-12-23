// `devweft architect status`: read-only view of the pre-built architecture.
// It reads `architecture.json` from the config root (the built-in starting
// point when absent), the listed `allowedRunners` keys and the recorded limit
// pauses. It writes nothing and opens the store read-only.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { DataRoots } from '../platform/index.ts';
import { loadConfig } from '../config/index.ts';
import { planArchitecture, WEIGHT_ORDER } from '../architect/index.ts';
import type { PauseState, TaskWeight } from '../architect/index.ts';
import { readArchitectureFile } from './architecture.ts';
import { EXIT_FAILURE, EXIT_OK, EXIT_USAGE } from './client.ts';
import type { CliIo } from './index.ts';
import { sanitize } from './render.ts';

export interface ArchitectCliOptions {
  roots: DataRoots;
  args: string[];
  json: boolean;
}

const USAGE =
  'Usage: devweft architect status [--weight trivial|small|standard|heavy|critical] [--json]\n' +
  '  Show the active architect, its backup, the workers and the model step for a task weight.';

/** Recorded pauses, read without writing (an absent store means none). */
function readPauses(storeFile: string, now: number): PauseState[] {
  if (!existsSync(storeFile)) return [];
  let db: DatabaseSync | undefined;
  try {
    db = new DatabaseSync(storeFile, { readOnly: true });
    const rows = db
      .prepare('SELECT a.provider AS provider, p.paused_until AS pausedUntil FROM limit_pauses p JOIN accounts a ON a.id = p.account_id')
      .all() as Array<{ provider: string; pausedUntil: number }>;
    return rows.filter((row) => Number(row.pausedUntil) > now).map((row) => ({
      provider: String(row.provider),
      pausedUntil: Number(row.pausedUntil),
    }));
  } catch {
    return [];
  } finally {
    db?.close();
  }
}

function weightArg(value: string | undefined): TaskWeight | null {
  if (value === undefined) return null;
  return (WEIGHT_ORDER as readonly string[]).includes(value) ? (value as TaskWeight) : null;
}

export function runArchitectCommand(options: ArchitectCliOptions, io: CliIo): number {
  const rest = [...options.args];
  // `architect status` is the one subcommand; a bare `architect` shows it too.
  if (rest[0] === 'status') rest.shift();
  let weight: TaskWeight | undefined;
  while (rest.length > 0) {
    const arg = rest.shift() as string;
    if (arg === '--weight') {
      const parsed = weightArg(rest.shift());
      if (parsed === null) {
        io.stderr(`devweft architect: unknown weight\n${USAGE}\n`);
        return EXIT_USAGE;
      }
      weight = parsed;
      continue;
    }
    if (arg === '--json') continue;
    io.stderr(`devweft architect: unknown argument "${arg}"\n${USAGE}\n`);
    return EXIT_USAGE;
  }

  const configPath = join(options.roots.config, 'architecture.json');
  const loaded = readArchitectureFile(configPath);
  if (loaded.issues.length > 0) {
    for (const issue of loaded.issues) io.stderr(`devweft architect: ${sanitize(configPath)}: ${issue}\n`);
    io.stderr('devweft architect: the config is invalid; fix it and run again (the built-in plan was not used for a report)\n');
    return EXIT_FAILURE;
  }
  let availableModels: string[] = [];
  try {
    const config = loadConfig({ userFile: join(options.roots.config, 'config.json') });
    const runners = config.get('allowedRunners');
    availableModels = Array.isArray(runners) ? runners.filter((key): key is string => typeof key === 'string') : [];
  } catch {
    availableModels = [];
  }
  const now = Date.now();
  const chosenWeight = weight ?? 'standard';
  const plan = planArchitecture(loaded.config, chosenWeight, {
    now,
    availableModels,
    pauses: readPauses(join(options.roots.data, 'devweft.db'), now),
  });

  // Defect 5: warn the owner when any architect ladder model key is not in
  // `allowedRunners` — after recipe apply, `allowedRunners` carries the
  // overlay keys (e.g. `omniroute/coding-free-fallback`, the default free
  // ladder key since ORC-08); an edited ladder may still name unlisted keys.
  const ladderModels = new Set<string>();
  for (const tier of loaded.config.tiers) {
    for (const step of ['light', 'standard', 'deep'] as const) {
      const m = tier.ladder[step];
      if (m) ladderModels.add(m);
    }
  }
  const missingLadder = [...ladderModels].filter((m) => !availableModels.includes(m));
  if (missingLadder.length > 0 && !options.json) {
    io.stderr(`devweft architect: note: some ladder models are not in allowedRunners: ${missingLadder.join(', ')}. Add them to use them (recipe apply writes them, or edit config.json).\n`);
  }

  if (options.json) {
    io.stdout(`${JSON.stringify({ source: loaded.source, weight: chosenWeight, plan, missingAllowedRunners: missingLadder })}\n`);
    return EXIT_OK;
  }
  io.stdout(`architecture: ${sanitize(loaded.source)} (schema version ${loaded.config.version})\n`);
  io.stdout(`task weight: ${chosenWeight} -> ${plan.step} step\n`);
  io.stdout(`note: ${plan.note}\n`);
  const label = (role: string, tierId: string, model: string | null, state: string): string =>
    `  ${role}: ${tierId}${model === null ? '' : ` on ${model}`} - ${state}\n`;
  for (const status of plan.statuses) {
    if (status.role === 'worker' || status.role === 'reviewer') continue;
    const state = status.reason === 'active'
      ? 'active'
      : status.reason === 'backup-active'
        ? 'active (backup)'
        : status.reason === 'limit-paused'
          ? `limit-paused until ${new Date(status.pausedUntil ?? now).toISOString()}`
          : status.reason === 'not-listed'
            ? 'not listed'
            : 'ready';
    io.stdout(label(status.role, status.tierId, status.model, state));
  }
  for (const worker of plan.workers) {
    io.stdout(label('worker', worker.tierId, worker.model, worker.available ? 'ready' : worker.reason));
  }
  if (plan.reviewer !== null) {
    io.stdout(label('reviewer', plan.reviewer.tierId, plan.reviewer.model, 'active'));
  }
  if (plan.handbackAt !== null) {
    io.stdout(`hand-back: ${new Date(plan.handbackAt).toISOString()}\n`);
  }
  return EXIT_OK;
}
