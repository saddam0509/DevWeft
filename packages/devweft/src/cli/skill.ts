// `devweft skill list|show|approve|override|reject` (ADR-024, ADR-020;
// DW-012, DW-022; M3-04): a loopback client only. The running controller
// (`devweft serve`) is the single store writer (ADR-017); this command sends
// requests through `LoopbackClient` and renders the replies — it never opens
// the store and never runs migrations. Reads use read scope; decisions are
// local-scope writes gated server-side by the human-principal check
// (ADR-018/024) — a remote, agent, or architect principal is refused before
// any write. Verdicts render the stored wording verbatim ("no findings by
// … on …"); nothing here labels a skill safe.
import { parseArgs } from 'node:util';
import type { DataRoots } from '../platform/index.ts';
import { LoopbackClient } from './client.ts';
import type { ClientOutcome } from './client.ts';
import { EXIT_OK, EXIT_USAGE } from './client.ts';
import { sanitize, jsonLine } from './render.ts';
import type { CliIo } from './index.ts';

/** Structural slice of LoopbackClient the skill command needs (test seam). */
export interface SkillApiClient {
  request<T>(method: string, path: string, body?: unknown): Promise<ClientOutcome<T>>;
}

export interface SkillCommandOptions {
  roots: DataRoots;
  /** Full `skill …` argv after the command word (subcommand first). */
  args: string[];
  json: boolean;
  /** Endpoint override for tests; the CLI defaults to livedata.json discovery. */
  host?: string;
  port?: number;
  /** Injected client seam for tests; defaults to a LoopbackClient connection. */
  client?: SkillApiClient;
}

const SKILL_USAGE =
  'Usage: devweft skill list|show|approve|override|reject [options]\n' +
  '  list                       [--status <status>]\n' +
  '  show                       --id <intake-id>\n' +
  '  approve                    --id <intake-id>\n' +
  '  override                   --id <intake-id> --reason <text>\n' +
  '  reject                     --id <intake-id>\n';

const SUBCOMMANDS = new Set(['list', 'show', 'approve', 'override', 'reject']);

interface SkillSummary {
  id: string;
  sourceName: string;
  status: string;
  licence: string | null;
  treeDigest: string | null;
  risk?: string;
  verdict?: string;
}

function printSummary(io: CliIo, skill: SkillSummary, json: boolean): void {
  if (json) {
    const row: Record<string, unknown> = { ...(skill as unknown as Record<string, unknown>) };
    for (const key of Object.keys(row)) {
      if (row[key] === undefined) delete row[key];
    }
    io.stdout(`${jsonLine(row)}\n`);
    return;
  }
  const licence = skill.licence === null ? 'unknown' : skill.licence;
  io.stdout(`${sanitize(skill.id)}  ${sanitize(skill.sourceName)}  status: ${sanitize(skill.status)}  licence: ${sanitize(licence)}\n`);
  if (skill.risk) io.stdout(`  risk: ${sanitize(skill.risk)}\n`);
  if (skill.verdict) io.stdout(`  verdict: ${sanitize(skill.verdict)}\n`);
}

function printDetail(io: CliIo, skill: SkillSummary & { findings?: unknown[] }, json: boolean): void {
  printSummary(io, skill, json);
  if (json) return;
  const findings = Array.isArray(skill.findings) ? skill.findings : [];
  for (const f of findings) {
    const row = f as Record<string, unknown>;
    const where = typeof row.filePath === 'string' ? ` ${sanitize(row.filePath)}` : '';
    io.stdout(`  [${sanitize(String(row.severity ?? ''))}]${where} ${sanitize(String(row.message ?? ''))}\n`);
  }
}

function fail(io: CliIo, sub: string, outcome: ClientOutcome<unknown>): number {
  io.stderr(`devweft skill ${sub}: ${sanitize(outcome.message)}\n`);
  return outcome.exitCode;
}

export async function runSkillCommand(options: SkillCommandOptions, io: CliIo): Promise<number> {
  const sub = options.args[0] ?? '';
  const rest = options.args.slice(1);
  if (!SUBCOMMANDS.has(sub)) {
    io.stderr(SKILL_USAGE);
    return EXIT_USAGE;
  }

  let values: Record<string, string | boolean>;
  let positionals: string[];
  try {
    const parsed = parseArgs({
      args: rest,
      allowPositionals: true,
      options: {
        id: { type: 'string' },
        status: { type: 'string' },
        reason: { type: 'string' },
        json: { type: 'boolean' },
        help: { type: 'boolean' },
        h: { type: 'boolean', short: 'h' },
      },
    });
    values = parsed.values as Record<string, string | boolean>;
    positionals = parsed.positionals;
  } catch (err) {
    io.stderr(`devweft skill ${sub}: ${err instanceof Error ? err.message : String(err)}\n\n${SKILL_USAGE}`);
    return EXIT_USAGE;
  }
  if (positionals.length > 0) {
    io.stderr(`devweft skill ${sub}: unexpected argument "${sanitize(positionals[0] as string)}"\n\n${SKILL_USAGE}`);
    return EXIT_USAGE;
  }

  const id = values.id as string | undefined;
  if (sub !== 'list' && !id) {
    io.stderr(`devweft skill ${sub}: --id <intake-id> is required\n\n${SKILL_USAGE}`);
    return EXIT_USAGE;
  }
  if (sub === 'override' && !(values.reason as string | undefined)) {
    io.stderr('devweft skill override: --reason <text> is required\n\n' + SKILL_USAGE);
    return EXIT_USAGE;
  }

  // Connect (or use the injected seam). With no live controller this is the
  // standard unreachable outcome (exit 4) — never a store fallback.
  let client: SkillApiClient;
  if (options.client) {
    client = options.client;
  } else {
    const connected = await LoopbackClient.connect({ roots: options.roots, host: options.host, port: options.port });
    if (!connected.ok) {
      io.stderr(`devweft skill ${sub}: ${sanitize(connected.message)}\n`);
      return connected.exitCode;
    }
    client = connected.value;
  }

  switch (sub) {
    case 'list': {
      const status = values.status as string | undefined;
      const query = status ? `?status=${encodeURIComponent(status)}` : '';
      const res = await client.request<{ skills: SkillSummary[] }>('GET', `/v1/skills${query}`);
      if (!res.ok) return fail(io, sub, res);
      for (const skill of res.value.skills) printSummary(io, skill, options.json);
      return EXIT_OK;
    }
    case 'show': {
      const res = await client.request<{ skill: SkillSummary & { findings?: unknown[] } }>('GET', `/v1/skills/${encodeURIComponent(id as string)}`);
      if (!res.ok) return fail(io, sub, res);
      printDetail(io, res.value.skill, options.json);
      return EXIT_OK;
    }
    case 'approve': {
      const res = await client.request<{ skill: unknown }>('POST', `/v1/skills/${encodeURIComponent(id as string)}/commands`, { command: 'approve' });
      if (!res.ok) return fail(io, sub, res);
      printSummary(io, res.value.skill as SkillSummary, options.json);
      return EXIT_OK;
    }
    case 'override': {
      const res = await client.request<{ skill: unknown }>('POST', `/v1/skills/${encodeURIComponent(id as string)}/commands`, {
        command: 'override',
        reason: values.reason as string,
      });
      if (!res.ok) return fail(io, sub, res);
      printSummary(io, res.value.skill as SkillSummary, options.json);
      return EXIT_OK;
    }
    case 'reject': {
      const res = await client.request<{ skill: unknown }>('POST', `/v1/skills/${encodeURIComponent(id as string)}/commands`, { command: 'reject' });
      if (!res.ok) return fail(io, sub, res);
      printSummary(io, res.value.skill as SkillSummary, options.json);
      return EXIT_OK;
    }
    default:
      return EXIT_USAGE;
  }
}
