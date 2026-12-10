// `devweft supervise` (M3-09, DW-005; ADR-017/018): a loopback client
// only. The running controller (`devweft serve`) owns the store and the
// dispatcher's in-memory activity map; this command goes through
// `LoopbackClient` to the read-scope `GET /v1/supervision` route and
// renders the running attempts with idle ages plus recent stalls, crashes
// and escalations as data — the store is never opened from here, so with
// no controller running it fails with the standard "controller
// unreachable" outcome. Read-only: nothing here changes state.
import { parseArgs } from 'node:util';
import type { DataRoots } from '../platform/index.ts';
import { LoopbackClient } from './client.ts';
import type { ClientOutcome } from './client.ts';
import { EXIT_OK, EXIT_USAGE } from './client.ts';
import { sanitize, jsonLine } from './render.ts';
import type { CliIo } from './index.ts';

/** Structural slice of LoopbackClient the supervise command needs (test seam). */
export interface SuperviseApiClient {
  request<T>(method: string, path: string, body?: unknown): Promise<ClientOutcome<T>>;
}

/** One running attempt as the API returns it (M3-09 supervision view). */
export interface SupervisionRunningRow {
  taskId: string;
  attempt: number;
  owner: string;
  projectId: string | null;
  lastActivityAt: number;
  idleMs: number;
}

/** One recent stall/crash/escalation row as the API returns it. */
export interface SupervisionRecentRow {
  id: number;
  kind: string;
  taskId: string | null;
  projectId: string | null;
  at: number;
  attempt: number | null;
  reason: string;
  idleMs: number | null;
}

/** The supervision view body (`GET /v1/supervision`). */
export interface SupervisionViewBody {
  generatedAt: number;
  running: SupervisionRunningRow[];
  recent: SupervisionRecentRow[];
}

export interface SuperviseCommandOptions {
  roots: DataRoots;
  /** Full `supervise …` argv after the command word. */
  args: string[];
  json: boolean;
  /** Endpoint override; the CLI defaults to livedata.json discovery. */
  host?: string | undefined;
  port?: number | undefined;
  /** Injected client seam for tests; defaults to a LoopbackClient connection. */
  client?: SuperviseApiClient | undefined;
}

const SUPERVISE_USAGE =
  'Usage: devweft supervise [--json]\n' +
  '  supervise   show running attempts with idle ages and recent stalls, crashes and escalations (read-only)\n';

function printView(io: CliIo, body: SupervisionViewBody, json: boolean): void {
  const running = Array.isArray(body.running) ? body.running : [];
  const recent = Array.isArray(body.recent) ? body.recent : [];
  if (json) {
    io.stdout(`${jsonLine({ generatedAt: body.generatedAt, running, recent })}\n`);
    return;
  }
  io.stdout(`supervision (generated ${sanitize(new Date(body.generatedAt).toISOString())})\n\n`);
  io.stdout('Running attempts:\n');
  if (running.length === 0) io.stdout('  (none running)\n');
  for (const r of running) {
    io.stdout(`  ${sanitize(r.taskId)}  attempt ${r.attempt}  idle ${r.idleMs}ms  owner ${sanitize(r.owner)}\n`);
  }
  io.stdout('\nRecent stalls, crashes and escalations:\n');
  if (recent.length === 0) io.stdout('  (none)\n');
  for (const e of recent) {
    const idle = e.idleMs !== null && e.idleMs !== undefined ? ` idle ${e.idleMs}ms` : '';
    io.stdout(`  ${sanitize(e.kind)}  ${sanitize(e.taskId ?? '-')}${e.attempt !== null ? ` attempt ${e.attempt}` : ''}${idle}  ${sanitize(e.reason)}\n`);
  }
}

export async function runSuperviseCommand(options: SuperviseCommandOptions, io: CliIo): Promise<number> {
  let values: Record<string, string | boolean>;
  let positionals: string[];
  try {
    const parsed = parseArgs({
      args: options.args,
      allowPositionals: true,
      options: {
        json: { type: 'boolean' },
        help: { type: 'boolean' },
        h: { type: 'boolean', short: 'h' },
      },
    });
    values = parsed.values as Record<string, string | boolean>;
    positionals = parsed.positionals;
  } catch (err) {
    io.stderr(`devweft supervise: ${err instanceof Error ? err.message : String(err)}\n\n${SUPERVISE_USAGE}`);
    return EXIT_USAGE;
  }
  if (values.help === true || values.h === true) {
    io.stdout(SUPERVISE_USAGE);
    return EXIT_OK;
  }
  if (positionals.length > 0) {
    io.stderr(`devweft supervise: unexpected argument "${sanitize(positionals[0] as string)}"\n\n${SUPERVISE_USAGE}`);
    return EXIT_USAGE;
  }

  // Connect (or use the injected seam). With no live controller this is
  // the standard unreachable outcome (exit 4) — never a store fallback.
  let client: SuperviseApiClient;
  if (options.client) {
    client = options.client;
  } else {
    const connected = await LoopbackClient.connect({ roots: options.roots, host: options.host, port: options.port });
    if (!connected.ok) {
      io.stderr(`devweft supervise: ${sanitize(connected.message)}\n`);
      return connected.exitCode;
    }
    client = connected.value;
  }

  const res = await client.request<SupervisionViewBody>('GET', '/v1/supervision');
  if (!res.ok) {
    io.stderr(`devweft supervise: ${sanitize(res.message)}\n`);
    return res.exitCode;
  }
  printView(io, res.value, options.json);
  return EXIT_OK;
}
