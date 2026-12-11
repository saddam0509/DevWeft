// TokenEconomizer report (M10-01, ADR-042): per registered project ×
// agent with TokenEconomizer installed, run `te status --json` and map
// the plugin's own numbers verbatim onto dashboard rows. Savings are
// never estimated; any failure omits that row only. Cached 60 s.

import { join } from 'node:path';
import type {
  AgentPluginsCommandRunner,
  AgentPluginsFileSystem,
  TokenEconomizerRow,
} from './types.ts';
import { tokenEconomizerCloneDir } from './install.ts';

/** `te status` timeout (ms). Local argv only. */
export const TE_STATUS_TIMEOUT_MS = 10_000;

/** Report cache lifetime (ms). */
export const TE_REPORT_CACHE_MS = 60_000;

/**
 * Overall budget for one fresh report build (ms; M10-02 fold-in): every
 * `te status` call starts concurrently and the batch is raced against
 * this budget, so one hanging host can no longer delay the dashboard by
 * 10 s per project×host pair. Rows still pending at expiry are omitted.
 */
export const TE_REPORT_BUDGET_MS = 15_000;

export type TeHost = TokenEconomizerRow['host'];

const HOST_BY_AGENT: Readonly<Record<string, TeHost>> = {
  'claude-code': 'claude',
  codex: 'codex',
  opencode: 'opencode',
};

export interface TeReportOptions {
  commandRunner: AgentPluginsCommandRunner;
  fileSystem: AgentPluginsFileSystem;
  dataRoot: string;
  homeDir: string;
  /** Agents with TokenEconomizer installed (discovery state). */
  installedAgents(thread?: undefined): readonly string[];
  now?: (() => number) | undefined;
  /** Overall fresh-build budget (ms); default `TE_REPORT_BUDGET_MS`. Test seam. */
  budgetMs?: number | undefined;
}

function asRecord(v: unknown): Record<string, unknown> | null {
  return typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

function finiteNumber(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

/**
 * Map one `te status --json` payload onto a dashboard row. Returns
 * `null` when any mapped field is missing or malformed — the row is
 * omitted, never partially invented.
 */
export function parseTeStatus(
  stdout: string,
  projectId: string,
  host: TeHost,
): TokenEconomizerRow | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(stdout) as unknown;
  } catch {
    return null;
  }
  const root = asRecord(parsed);
  if (!root) return null;
  const ledger = asRecord(root.ledger);
  const microskills = asRecord(root.microskills);
  const toolprune = asRecord(root.toolprune);
  if (!ledger || !microskills || !toolprune) return null;
  const sessions = finiteNumber(ledger.sessions);
  const effectiveTokens = finiteNumber(ledger.effective_tokens);
  const overheadTokens = finiteNumber(ledger.overhead_tokens);
  const nudges = finiteNumber(ledger.nudges);
  const factsInjected = finiteNumber(microskills.injected_lines);
  const proposalRaw = toolprune.proposal;
  if (
    sessions === null || effectiveTokens === null || overheadTokens === null ||
    nudges === null || factsInjected === null || !Array.isArray(proposalRaw)
  ) {
    return null;
  }
  const toolpruneProposal = proposalRaw.filter((p): p is string => typeof p === 'string');
  if (toolpruneProposal.length !== proposalRaw.length) return null;
  return {
    projectId,
    host,
    sessions,
    effectiveTokens,
    overheadTokens,
    factsInjected,
    nudges,
    toolpruneProposal,
  };
}

/** Resolve the `te` executable: installed launcher first, else the pinned clone. */
export function resolveTeExecutable(
  fileSystem: AgentPluginsFileSystem,
  homeDir: string,
  dataRoot: string,
): string | null {
  const installed = join(homeDir, '.tokeneconomizer', 'bin', 'te');
  if (fileSystem.exists(installed)) return installed;
  const clone = join(tokenEconomizerCloneDir(dataRoot), 'plugin', 'scripts', 'te');
  if (fileSystem.exists(clone)) return clone;
  return null;
}

/**
 * Create the cached TokenEconomizer reporter. Rows are cached per
 * project+host for 60 s; a failed/absent lookup caches nothing (the
 * next read retries, keeping failures cheap and honest).
 */
export function createTokenEconomizerReporter(options: TeReportOptions): {
  report(projects: readonly { id: string; repositoryPath: string }[]): Promise<TokenEconomizerRow[]>;
} {
  const now = options.now ?? Date.now;
  const cache = new Map<string, { at: number; row: TokenEconomizerRow }>();

  async function fetchRow(
    project: { id: string; repositoryPath: string },
    host: TeHost,
  ): Promise<TokenEconomizerRow | null> {
    const key = `${project.id}\u0000${host}`;
    const hit = cache.get(key);
    if (hit && now() - hit.at < TE_REPORT_CACHE_MS) return hit.row;
    const te = resolveTeExecutable(options.fileSystem, options.homeDir, options.dataRoot);
    if (te === null) return null;
    let res: Awaited<ReturnType<AgentPluginsCommandRunner['run']>> = null;
    try {
      res = await options.commandRunner.run(
        te,
        ['status', '--json', '--cwd', project.repositoryPath, '--host', host],
        { timeoutMs: TE_STATUS_TIMEOUT_MS },
      );
    } catch {
      res = null;
    }
    if (res === null || res.code !== 0) return null;
    const row = parseTeStatus(res.stdout, project.id, host);
    if (row !== null) cache.set(key, { at: now(), row });
    return row;
  }

  return {
    async report(projects) {
      const hosts: TeHost[] = [];
      for (const agent of options.installedAgents()) {
        const host = HOST_BY_AGENT[agent];
        if (host && !hosts.includes(host)) hosts.push(host);
      }
      if (hosts.length === 0 || projects.length === 0) return [];
      // M10-02 fold-in: every cache-missing call starts concurrently and
      // the whole batch races one 15 s budget — a hanging host omits
      // only its own row instead of delaying all the others.
      const jobs: Array<{ project: { id: string; repositoryPath: string }; host: TeHost }> = [];
      for (const project of projects) {
        for (const host of hosts) jobs.push({ project, host });
      }
      const budgetMs = options.budgetMs ?? TE_REPORT_BUDGET_MS;
      const slots: Array<{ row: TokenEconomizerRow | null }> = jobs.map(() => ({ row: null }));
      const pending = jobs.map(async ({ project, host }, i) => {
        try {
          const row = await fetchRow(project, host);
          (slots[i] as { row: TokenEconomizerRow | null }).row = row;
          return row;
        } catch {
          // One failing lookup never breaks the rest of the report.
          return null;
        }
      });
      await Promise.race([
        Promise.allSettled(pending),
        new Promise<void>((resolve) => {
          const timer = setTimeout(resolve, budgetMs);
          timer.unref?.();
        }),
      ]);
      // Rows that answered inside the budget (or were already cached)
      // are returned; still-pending rows are omitted — their fetchRow
      // continues in the background and caches on landing, so the next
      // read within 60 s serves them without another process run.
      return slots
        .map((s) => s.row)
        .filter((r): r is TokenEconomizerRow => r !== null);
    },
  };
}
