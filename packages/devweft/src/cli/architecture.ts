// Shared reading of `architecture.json` and the recorded limit pauses, for the
// read-only `architect status` view and for serve dispatch. Both callers must
// judge the same file the same way: absent means the built-in plan, and an
// invalid file is named with every issue instead of being half-applied.
import { existsSync, readFileSync } from 'node:fs';
import { coerceArchitecture, defaultArchitecture, validateArchitecture } from '../architect/index.ts';
import type { ArchitectureConfig, PauseState } from '../architect/index.ts';
import type { Store } from '../store/index.ts';

export interface ArchitectureFile {
  config: ArchitectureConfig;
  /** The file path, or `built-in` when no file exists. */
  source: string;
  issues: string[];
}

/** Read and validate one architecture file. */
export function readArchitectureFile(configPath: string): ArchitectureFile {
  if (!existsSync(configPath)) {
    return { config: defaultArchitecture(), source: 'built-in', issues: [] };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(configPath, 'utf8'));
  } catch (err) {
    return {
      config: defaultArchitecture(),
      source: 'built-in',
      issues: [`${configPath} is not valid JSON: ${err instanceof Error ? err.message : String(err)}`],
    };
  }
  const issues = validateArchitecture(parsed);
  if (issues.length > 0) return { config: coerceArchitecture(parsed), source: 'built-in', issues };
  return { config: coerceArchitecture(parsed), source: configPath, issues: [] };
}

/**
 * Recorded pauses that have not ended yet, as the planner reads them. A pause
 * that has passed is left out, so the primary architect returns by itself
 * without a timer or a restart.
 */
export function pausesFromStore(store: Store, now: number): PauseState[] {
  const pauses: PauseState[] = [];
  for (const account of store.listAccounts()) {
    const pause = store.getLimitPause(account.id);
    if (pause !== null && pause.pausedUntil > now) {
      pauses.push({ provider: account.provider, pausedUntil: pause.pausedUntil });
    }
  }
  return pauses;
}
