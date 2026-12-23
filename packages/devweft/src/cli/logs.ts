// `devweft logs [-f] [--task <id>] [--events]` (ADR-033; deferred M1-03c).
// Plain `logs` (and `--task` file reads) read local JSON-lines files and
// never send logs off the machine. The documented follow entry point,
// `logs -f` (living cli spec: "Line streaming and logs -f full history"),
// tails the controller event stream over SSE resumed by Last-Event-ID, so
// it survives disconnects and controller restarts with no gap or duplicate;
// `--events` is the retained alias for exactly the same path. A `--task`
// follow stays on the local attempt files (the logging spec's file surface).
// Content is sanitised before printing (untrusted output as data).
//
// M8-05 (#79): `-f`/`--follow` alone decides streaming. Without it, `logs`
// (including `--events` and `--task <id>`, with or without `--events`)
// prints what exists and exits 0; only `-f` follows. Before the fix,
// `logs --events` without `-f` streamed forever.

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { DataRoots } from '../platform/index.ts';
import { LoopbackClient, EXIT_OK, EXIT_FAILURE } from './client.ts';
import { sanitize, jsonLine } from './render.ts';
import type { CliIo } from './index.ts';

export interface LogsOptions {
  roots: DataRoots;
  task?: string | undefined;
  follow: boolean;
  events: boolean;
  json: boolean;
  host?: string | undefined;
  port?: number | undefined;
  signal?: AbortSignal | undefined;
}

interface LogRecord {
  ts?: string;
  level?: string;
  module?: string;
  msg?: string;
  stream?: string;
  text?: string;
  [key: string]: unknown;
}

/**
 * ORC-16: OpenCode `run --format json` prints one JSON envelope per line.
 * Render the parts a person reads (assistant text, tool calls, rate-limit
 * retries, errors) and drop step bookkeeping; anything else is printed as is.
 * Returns null for a line that should be hidden.
 */
export function humanizeAgentLine(text: string): string | null {
  const t = text.trim();
  if (!t.startsWith('{')) return text;
  let e: { type?: unknown; part?: Record<string, unknown>; error?: { type?: unknown; message?: unknown } };
  try { e = JSON.parse(t) as typeof e; } catch { return text; }
  const part = e.part ?? {};
  switch (e.type) {
    case 'step_start':
    case 'step_finish':
      return null;
    case 'text':
      return typeof part.text === 'string' ? `agent: ${part.text}` : null;
    case 'tool_use': {
      const state = (part.state ?? {}) as { status?: unknown; input?: unknown; error?: unknown };
      const input = state.input === undefined ? '' : JSON.stringify(state.input);
      const short = input.length > 160 ? `${input.slice(0, 160)}…` : input;
      const status = typeof state.status === 'string' ? ` [${state.status}]` : '';
      return `tool ${typeof part.tool === 'string' ? part.tool : '?'} ${short}${status}`;
    }
    case 'retry':
      return `retry: ${typeof e.error?.type === 'string' ? e.error.type : 'error'} ${typeof e.error?.message === 'string' ? e.error.message : ''}`.trim();
    case 'error':
      return `error: ${typeof e.error?.message === 'string' ? e.error.message : JSON.stringify(e.error ?? {})}`;
    default:
      return text;
  }
}

function renderRecord(record: LogRecord, json: boolean): string | null {
  if (json) return jsonLine(record);
  if (typeof record.text === 'string') {
    const human = humanizeAgentLine(record.text);
    return human === null ? null : sanitize(human);
  }
  if (typeof record.msg === 'string') return sanitize(record.msg);
  return sanitize(JSON.stringify(record));
}

function parseLine(line: string): LogRecord | null {
  const trimmed = line.trim();
  if (trimmed === '') return null;
  try {
    const parsed = JSON.parse(trimmed) as unknown;
    if (parsed !== null && typeof parsed === 'object') return parsed as LogRecord;
  } catch { /* fall through */ }
  return { msg: trimmed };
}

function controllerLogPath(roots: DataRoots): string {
  return join(roots.logs, 'controller.jsonl');
}

function taskLogFiles(roots: DataRoots, taskId: string): string[] {
  const dir = join(roots.logs, 'tasks', taskId.replace(/[/\\]/g, '_'));
  if (!existsSync(dir)) return [];
  const files = readdirSync(dir)
    .filter((f) => f.endsWith('.log'))
    .sort((a, b) => {
      const na = Number.parseInt(a, 10);
      const nb = Number.parseInt(b, 10);
      if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;
      return a.localeCompare(b);
    });
  return files.map((f) => join(dir, f));
}

function readHistory(path: string): { records: LogRecord[]; offset: number } {
  try {
    const buf = readFileSync(path);
    const text = buf.toString('utf8');
    const records: LogRecord[] = [];
    for (const line of text.split('\n')) {
      const rec = parseLine(line);
      if (rec) records.push(rec);
    }
    return { records, offset: buf.length };
  } catch {
    return { records: [], offset: 0 };
  }
}

export async function runLogs(options: LogsOptions, io: CliIo): Promise<number> {
  // Documented follow entry point: plain `logs -f` (and its retained alias
  // `--events -f`) streams stored then live controller events via SSE with
  // Last-Event-ID resume across restarts (living cli spec; EXECUTION
  // scenario 9). `--task <id> -f` stays on the local attempt files below;
  // `-f` there is a file follow, not the event stream.
  //
  // M8-05 (#79): only `-f`/`--follow` follows. `--events` without follow is
  // a one-shot snapshot read through the same SSE replay, then exits 0.
  // Plain `logs -f` keeps the documented SSE entry point (living cli spec;
  // the restart/resume test drives it), and `--events` is its retained
  // alias in follow mode.
  if (options.task === undefined && options.follow) {
    return runEventsLogs(options, io);
  }
  if (options.task === undefined && options.events) {
    return runEventsOnce(options, io);
  }

  const files: string[] = [];
  if (options.task !== undefined) {
    const taskFiles = taskLogFiles(options.roots, options.task);
    if (taskFiles.length === 0) {
      io.stderr(`devweft logs: no logs exist for task ${options.task} (looked under ${join(options.roots.logs, 'tasks', options.task)})\n`);
      return EXIT_FAILURE;
    }
    files.push(...taskFiles);
  } else {
    files.push(controllerLogPath(options.roots));
  }

  const offsets = new Map<string, number>();
  for (const file of files) {
    const { records, offset } = readHistory(file);
    offsets.set(file, offset);
    for (const record of records) {
      const line = renderRecord(record, options.json);
      if (line !== null) io.stdout(`${line}\n`);
    }
  }

  if (!options.follow) return EXIT_OK;

  // Follow: poll for appended bytes; SIGINT (or the injected signal) ends
  // cleanly. A vanished file mid-follow is a reported interruption.
  const signal = options.signal;
  return new Promise<number>((resolvePromise) => {
    let settled = false;
    const finish = (code: number): void => {
      if (settled) return;
      settled = true;
      clearInterval(timer);
      resolvePromise(code);
    };
    const onSignal = (): void => finish(EXIT_OK);
    if (signal) {
      if (signal.aborted) { finish(EXIT_OK); return; }
      signal.addEventListener('abort', onSignal, { once: true });
    } else {
      process.once('SIGINT', onSignal);
      process.once('SIGTERM', onSignal);
    }
    const timer = setInterval(() => {
      for (const file of files) {
        let size: number;
        try {
          size = statSync(file).size;
        } catch {
          io.stderr(`devweft logs: interrupted: log file disappeared (${file})\n`);
          finish(EXIT_FAILURE);
          return;
        }
        const offset = offsets.get(file) ?? 0;
        if (size <= offset) continue;
        let chunk = '';
        try {
          chunk = readFileSync(file).subarray(offset).toString('utf8');
        } catch (err) {
          io.stderr(`devweft logs: interrupted: ${err instanceof Error ? err.message : String(err)}\n`);
          finish(EXIT_FAILURE);
          return;
        }
        // Only complete lines are printed; the partial tail is retried next tick
        // from its start (we advance only past the last newline).
        const lastNl = chunk.lastIndexOf('\n');
        if (lastNl === -1) continue;
        const complete = chunk.slice(0, lastNl + 1);
        offsets.set(file, offset + Buffer.byteLength(complete, 'utf8'));
        for (const line of complete.split('\n')) {
          const rec = parseLine(line);
          const rendered = rec ? renderRecord(rec, options.json) : null;
          if (rendered !== null) io.stdout(`${rendered}\n`);
        }
      }
    }, 100);
    // Referenced on purpose: the follow runs until a signal ends it.
  });
}

/**
 * One-shot events read (M8-05, #79): `logs --events` without `-f` prints the
 * stored events once and exits 0, instead of following forever. Uses the
 * bounded replay read, which ends deterministically on the server's
 * `replay-complete` marker (M8-05 correction); an unreachable controller
 * keeps the follow path's failure reporting (the connect failure is
 * reported before any stream), and a stream that drops before the marker
 * exits non-zero instead of reporting a partial snapshot as success.
 */
async function runEventsOnce(options: LogsOptions, io: CliIo): Promise<number> {
  const connected = await LoopbackClient.connect({ roots: options.roots, host: options.host, port: options.port });
  if (!connected.ok) {
    io.stderr(`devweft logs: ${connected.message}\n`);
    return connected.exitCode;
  }
  const client = connected.value;
  const controller = new AbortController();
  const signal = options.signal ?? controller.signal;
  const onSig = (): void => controller.abort();
  if (!options.signal) {
    process.once('SIGINT', onSig);
    process.once('SIGTERM', onSig);
  }
  const outcome = await client.readEventsOnce({
    afterId: 0,
    signal,
    roots: options.roots,
    onEvent: (event) => {
      if (options.json) {
        io.stdout(`${jsonLine(event)}\n`);
      } else {
        const id = typeof event.id === 'number' ? event.id : 0;
        const kind = typeof event.kind === 'string' ? event.kind : 'event';
        const payload = event.payload !== undefined ? sanitize(JSON.stringify(event.payload)) : '';
        io.stdout(payload === '' ? `${kind} ${id}\n` : `${kind} ${id} ${payload}\n`);
      }
    },
  });
  if (outcome.interrupted) {
    io.stderr(`devweft logs: ${outcome.message ?? 'event stream interrupted before replay completed'} (last event id ${outcome.lastId})\n`);
    return EXIT_FAILURE;
  }
  return EXIT_OK;
}

async function runEventsLogs(options: LogsOptions, io: CliIo): Promise<number> {
  const connected = await LoopbackClient.connect({ roots: options.roots, host: options.host, port: options.port });
  if (!connected.ok) {
    io.stderr(`devweft logs: ${connected.message}\n`);
    return connected.exitCode;
  }
  const client = connected.value;
  const controller = new AbortController();
  const signal = options.signal ?? controller.signal;
  const onSig = (): void => controller.abort();
  if (!options.signal) {
    process.once('SIGINT', onSig);
    process.once('SIGTERM', onSig);
  }
  let lastId = 0;
  // History-then-live in one stream: the first connection replays every
  // stored event from id 0 (Last-Event-ID resume), then follows live ones.
  // Reconnection after a controller restart re-sends the last received id
  // and re-discovers the endpoint via livedata.json (new ephemeral port).
  const outcome = await client.followEvents({
    lastId,
    signal,
    roots: options.roots,
    retryWindowMs: 15_000,
    onEvent: (event) => {
      const id = typeof event.id === 'number' ? event.id : lastId;
      lastId = id;
      if (options.json) {
        io.stdout(`${jsonLine(event)}\n`);
      } else {
        const kind = typeof event.kind === 'string' ? event.kind : 'event';
        const payload = event.payload !== undefined ? sanitize(JSON.stringify(event.payload)) : '';
        io.stdout(payload === '' ? `${kind} ${id}\n` : `${kind} ${id} ${payload}\n`);
      }
    },
  });
  if (outcome.interrupted) {
    io.stderr(`devweft logs: stream interrupted: ${outcome.message ?? 'could not resume'} (last event id ${outcome.lastId})\n`);
    return EXIT_FAILURE;
  }
  return EXIT_OK;
}
