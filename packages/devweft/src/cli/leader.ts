// `devweft leader show|set|auto` (M2-08b, DW-007; ADR-017 single writer):
// a loopback client only. The running controller (`devweft serve`) owns
// the store; these commands go through `LoopbackClient` and render the
// replies — the store is never opened from here, so with no controller
// running they fail with the standard "controller unreachable" outcome.
// Leadership changes are gated server-side by the human-principal check
// on the admitted Principal (ADR-018); this command never supplies
// credentials — candidate ids are public owner ids, and credential-shaped
// flags are usage errors by construction.
import { parseArgs } from 'node:util';
import type { DataRoots } from '../platform/index.ts';
import { LoopbackClient } from './client.ts';
import type { ClientOutcome } from './client.ts';
import { EXIT_OK, EXIT_USAGE } from './client.ts';
import { sanitize, jsonLine } from './render.ts';
import type { CliIo } from './index.ts';

/** Structural slice of LoopbackClient the leader command needs (test seam). */
export interface LeaderApiClient {
  request<T>(method: string, path: string, body?: unknown): Promise<ClientOutcome<T>>;
}

/** The flattened leadership view both routes return (M2-08b). */
export interface LeadershipView {
  projectId: string;
  candidateIds: string[] | null;
  minHoldMs: number;
  leaseTtlMs: number;
  holder: string | null;
  token: number | null;
  expiry: number | null;
}

export interface LeaderCommandOptions {
  roots: DataRoots;
  /** Full `leader …` argv after the command word (subcommand first). */
  args: string[];
  json: boolean;
  /** Endpoint override; the CLI defaults to livedata.json discovery. */
  host?: string | undefined;
  port?: number | undefined;
  /** Injected client seam for tests; defaults to a LoopbackClient connection. */
  client?: LeaderApiClient | undefined;
}

const LEADER_USAGE =
  'Usage: devweft leader show|set|auto --project <id> [candidates…]\n' +
  '  show  --project <id>                 (current config + lease holder)\n' +
  '  set   --project <id> <candidate-id>… (ordered named architect candidates)\n' +
  '  auto  --project <id>                 (automatic ranked succession)\n';

function printView(io: CliIo, view: LeadershipView, json: boolean): void {
  if (json) {
    io.stdout(`${jsonLine(view)}\n`);
    return;
  }
  io.stdout(`project ${sanitize(view.projectId)}\n`);
  if (view.holder !== null) {
    io.stdout(`  holder: ${sanitize(view.holder)}${view.token !== null ? ` (token ${view.token})` : ''}\n`);
  } else {
    io.stdout('  holder: (vacant)\n');
  }
  if (view.candidateIds === null) {
    io.stdout('  candidates: automatic (ranked succession)\n');
  } else {
    io.stdout('  candidates:\n');
    for (const id of view.candidateIds) {
      io.stdout(`    - ${sanitize(id)}\n`);
    }
  }
}

function fail(io: CliIo, sub: string, outcome: Extract<ClientOutcome<unknown>, { ok: false }>): number {
  io.stderr(`devweft leader ${sub}: ${sanitize(outcome.message)}\n`);
  return outcome.exitCode;
}

export async function runLeaderCommand(options: LeaderCommandOptions, io: CliIo): Promise<number> {
  const sub = options.args[0] ?? '';
  const rest = options.args.slice(1);
  if (sub !== 'show' && sub !== 'set' && sub !== 'auto') {
    io.stderr(LEADER_USAGE);
    return EXIT_USAGE;
  }

  let values: Record<string, string | boolean>;
  let positionals: string[];
  try {
    const parsed = parseArgs({
      args: rest,
      allowPositionals: true,
      options: {
        project: { type: 'string' },
        json: { type: 'boolean' },
        help: { type: 'boolean' },
        h: { type: 'boolean', short: 'h' },
      },
    });
    values = parsed.values as Record<string, string | boolean>;
    positionals = parsed.positionals;
  } catch (err) {
    io.stderr(`devweft leader ${sub}: ${err instanceof Error ? err.message : String(err)}\n\n${LEADER_USAGE}`);
    return EXIT_USAGE;
  }

  const project = values.project as string | undefined;
  if (!project) {
    io.stderr(`devweft leader ${sub}: --project <id> is required\n\n${LEADER_USAGE}`);
    return EXIT_USAGE;
  }
  if (sub === 'set') {
    if (positionals.length === 0) {
      io.stderr(`devweft leader set: at least one candidate id is required\n\n${LEADER_USAGE}`);
      return EXIT_USAGE;
    }
    if (positionals.some((id) => id.trim() === '')) {
      io.stderr(`devweft leader set: candidate ids must be non-empty\n\n${LEADER_USAGE}`);
      return EXIT_USAGE;
    }
    if (new Set(positionals).size !== positionals.length) {
      io.stderr(`devweft leader set: candidate ids must be unique\n\n${LEADER_USAGE}`);
      return EXIT_USAGE;
    }
  } else if (positionals.length > 0) {
    io.stderr(`devweft leader ${sub}: unexpected argument "${sanitize(positionals[0] as string)}"\n\n${LEADER_USAGE}`);
    return EXIT_USAGE;
  }

  // Connect (or use the injected seam). With no live controller this is
  // the standard unreachable outcome (exit 4) — never a store fallback.
  let client: LeaderApiClient;
  if (options.client) {
    client = options.client;
  } else {
    const connected = await LoopbackClient.connect({ roots: options.roots, host: options.host, port: options.port });
    if (!connected.ok) {
      io.stderr(`devweft leader ${sub}: ${sanitize(connected.message)}\n`);
      return connected.exitCode;
    }
    client = connected.value;
  }

  const path = `/v1/projects/${encodeURIComponent(project)}/leadership`;
  if (sub === 'show') {
    const res = await client.request<LeadershipView>('GET', path);
    if (!res.ok) return fail(io, sub, res);
    printView(io, res.value, options.json);
    return EXIT_OK;
  }
  const body = sub === 'set' ? { candidateIds: positionals } : { candidateIds: null };
  const res = await client.request<{ leadership: LeadershipView }>('POST', path, body);
  if (!res.ok) return fail(io, sub, res);
  printView(io, res.value.leadership, options.json);
  return EXIT_OK;
}
