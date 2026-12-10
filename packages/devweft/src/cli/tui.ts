// `devweft tui` (M5-03, ADR-020 as amended by ADR-038; DW-003, DW-021,
// DW-022, DW-024): the Ink 8 bounded live view as a loopback client only.
// The running controller (`devweft serve`) owns the store (ADR-017); this
// command connects through `LoopbackClient`, follows the consumed SSE
// stream resumed by Last-Event-ID, and never opens the store itself.
//
// Non-TTY stdin/stdout (or an Ink initialisation failure) degrades to the
// plain CLI line output of the same feed — no box-drawing, no ANSI
// full-screen control, no keyboard block — the `logs -f` shape. Plain CLI
// commands and `logs -f` stay first-class; the TUI is one more client.

import { parseArgs } from 'node:util';
import type { DataRoots } from '../platform/index.ts';
import { LoopbackClient, EXIT_OK, EXIT_USAGE } from './client.ts';
import type { ClientOutcome } from './client.ts';
import { sanitize, jsonLine } from './render.ts';
import type { CliIo } from './index.ts';
import type { TuiApprovalItem, TuiTaskRow } from '../tui/index.ts';

/**
 * One degraded (non-TTY) output line: kind, id and sanitised payload, no
 * ANSI or box-drawing. The formatter is duplicated from the tui model's
 * `formatPlainLine` on purpose: this module must not statically import
 * the tui port, whose Ink renderer is loaded lazily below (and must stay
 * absent for installs without ink — and for the `about` scratch copies,
 * which copy `src/` with no node_modules at all).
 */
function formatPlainLine(event: Record<string, unknown>): string {
  const id = typeof event.id === 'number' ? event.id : 0;
  const kind = typeof event.kind === 'string' ? sanitize(event.kind) : 'event';
  // Sanitise payload strings before JSON-encoding (see the tui model):
  // after encoding, a raw ESC is the visible text `\u001b` and inert to a
  // post-encoding strip.
  const payload = event.payload !== undefined ? JSON.stringify(sanitizeValue(event.payload)) : '';
  return payload === '' ? `${kind} ${id}` : `${kind} ${id} ${payload}`;
}

function sanitizeValue(value: unknown): unknown {
  if (typeof value === 'string') return sanitize(value);
  if (Array.isArray(value)) return value.map(sanitizeValue);
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = sanitizeValue(v);
    }
    return out;
  }
  return value;
}

/** Structural slice of LoopbackClient the tui command needs (test seam). */
export interface TuiApiClient {
  request<T>(method: string, path: string, body?: unknown): Promise<ClientOutcome<T>>;
  followEvents(opts: {
    lastId: number;
    onEvent: (event: Record<string, unknown>) => void;
    signal: AbortSignal;
    retryWindowMs?: number;
    roots?: DataRoots;
  }): Promise<{ lastId: number; interrupted: boolean; message?: string }>;
}

export interface TuiCommandOptions {
  roots: DataRoots;
  /** Full `tui …` argv after the command word. */
  args: string[];
  json: boolean;
  /** Endpoint override; the CLI defaults to livedata.json discovery. */
  host?: string | undefined;
  port?: number | undefined;
  /** Injected client seam for tests; defaults to a LoopbackClient connection. */
  client?: TuiApiClient | undefined;
  /** TTY probes (default: process stdio); injectable for degradation tests. */
  stdinIsTTY?: boolean | undefined;
  stdoutIsTTY?: boolean | undefined;
  /** Abort signal for the stream (tests / shutdown); default none. */
  signal?: AbortSignal | undefined;
}

const TUI_USAGE =
  'Usage: devweft tui [--project <id>] [--json]\n' +
  '  tui   Ink bounded live view over the event stream (loopback client; degrades to plain lines when not a TTY)\n';

interface TaskRowBody {
  id: string;
  status: string;
  projectId: string;
  branch?: string | null;
  attempt?: number;
}

function toTaskRows(tasks: readonly TaskRowBody[]): TuiTaskRow[] {
  return tasks.map((t) => ({
    id: t.id,
    status: t.status,
    projectId: t.projectId,
    branch: t.branch ?? null,
    attempt: t.attempt ?? 0,
  }));
}

/**
 * Degraded plain streaming: print each event as one sanitised line (or one
 * JSON object with `--json`), following the same Last-Event-ID resume as
 * interactive `logs -f`. Never blocks on keyboard input.
 */
async function runDegraded(
  options: TuiCommandOptions,
  io: CliIo,
  client: TuiApiClient,
): Promise<number> {
  const controller = new AbortController();
  const signal = options.signal ?? controller.signal;
  const onSig = (): void => controller.abort();
  if (!options.signal) {
    process.once('SIGINT', onSig);
    process.once('SIGTERM', onSig);
  }
  try {
    const outcome = await client.followEvents({
      lastId: 0,
      signal,
      roots: options.roots,
      retryWindowMs: 15_000,
      onEvent: (event) => {
        if (options.json) io.stdout(`${jsonLine(event)}\n`);
        else io.stdout(`${formatPlainLine(event)}\n`);
      },
    });
    if (outcome.interrupted) {
      io.stderr(`devweft tui: stream interrupted: ${outcome.message ?? 'could not resume'} (last event id ${outcome.lastId})\n`);
      return 1;
    }
    return EXIT_OK;
  } finally {
    if (!options.signal) {
      process.removeListener('SIGINT', onSig);
      process.removeListener('SIGTERM', onSig);
    }
  }
}

export async function runTuiCommand(options: TuiCommandOptions, io: CliIo): Promise<number> {
  let values: Record<string, string | boolean>;
  let positionals: string[];
  try {
    const parsed = parseArgs({
      args: options.args,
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
    io.stderr(`devweft tui: ${err instanceof Error ? err.message : String(err)}\n\n${TUI_USAGE}`);
    return EXIT_USAGE;
  }
  if (values.help === true || values.h === true) {
    io.stdout(TUI_USAGE);
    return EXIT_OK;
  }
  if (positionals.length > 0) {
    io.stderr(`devweft tui: unexpected argument "${sanitize(positionals[0] as string)}"\n\n${TUI_USAGE}`);
    return EXIT_USAGE;
  }
  const project = values.project as string | undefined;

  // Connect (or use the injected seam). With no live controller this is the
  // standard unreachable outcome (exit 4) — never a store fallback.
  let client: TuiApiClient;
  if (options.client) {
    client = options.client;
  } else {
    const connected = await LoopbackClient.connect({ roots: options.roots, host: options.host, port: options.port });
    if (!connected.ok) {
      io.stderr(`devweft tui: ${sanitize(connected.message)}\n`);
      return connected.exitCode;
    }
    client = connected.value;
  }

  const stdinTTY = options.stdinIsTTY ?? process.stdin.isTTY === true;
  const stdoutTTY = options.stdoutIsTTY ?? io.isTTY ?? process.stdout.isTTY === true;
  const interactive = stdinTTY && stdoutTTY;

  if (!interactive) {
    return runDegraded(options, io, client);
  }

  // Interactive: bind the seams to the loopback client. The stream source
  // reports status transitions for the status bar and replays from the
  // last received id on reconnect (Last-Event-ID resume — the client
  // re-discovers the endpoint each round, so a restarted controller on a
  // new ephemeral port is picked up with no gap or duplicate).
  const controller = new AbortController();
  const signal = options.signal ?? controller.signal;
  try {
    // Lazy Ink load: the degraded path (and every other command) must not
    // pay for — or fail on — the Ink/React import graph. A missing or
    // broken Ink install degrades to plain lines below.
    const ink = await import('../tui/index.ts').catch(() => null);
    if (ink === null) throw new Error('ink is not installed');
    const instance = ink.renderTui({
      ...(project ? { project } : {}),
      events: {
        follow: (handlers) => {
          handlers.onStatus('connecting');
          void client.followEvents({
            lastId: 0,
            signal,
            roots: options.roots,
            retryWindowMs: 15_000,
            // M8-04 (DW-024): a delivered event proves the stream is live —
            // report `connected` (the model also does this; both paths agree).
            onEvent: (event) => {
              handlers.onStatus('connected');
              handlers.onEvents([event]);
            },
          }).then((outcome) => {
            handlers.onStatus(outcome.interrupted ? 'unreachable' : 'connecting');
          });
          return () => controller.abort();
        },
      },
      tasks: {
        listTasks: async (pid) => {
          const path = pid ? `/v1/tasks?project=${encodeURIComponent(pid)}` : '/v1/tasks';
          const listed = await client.request<{ tasks: TaskRowBody[] }>('GET', path);
          if (!listed.ok) return [];
          return toTaskRows(listed.value.tasks ?? []);
        },
      },
      approver: {
        approve: async (item: TuiApprovalItem) => {
          const res = await client.request('POST', `/v1/tasks/${encodeURIComponent(item.taskId)}/approve-merge`, {});
          return res.ok ? { ok: true } : { ok: false, message: res.message };
        },
      },
      // The bearer principal admitted through admit() holds the local
      // scope (ADR-018); the approve control is scoped by it and the
      // controller's admit() stays authoritative on every request.
      scopes: ['local'],
    });
    await instance.waitUntilExit();
    return EXIT_OK;
  } catch (err) {
    // Ink failed to initialise: degrade to plain lines rather than dying
    // with a half-drawn screen (living spec: "the same degradation applies
    // when Ink fails to initialise").
    io.stderr(`devweft tui: full-screen view unavailable (${err instanceof Error ? err.message : String(err)}); streaming plain lines\n`);
    return runDegraded(options, io, client);
  } finally {
    controller.abort();
  }
}

