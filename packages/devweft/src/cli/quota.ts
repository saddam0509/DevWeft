// `devweft quota` (M2-09, DW-006/DW-008; ADR-017/018/021): a loopback
// client only. The running controller (`devweft serve`) owns the store and
// the quota readers; this command goes through `LoopbackClient` and renders
// the rows — the store is never opened from here, so with no controller
// running it fails with the standard "controller unreachable" outcome.
// Remaining quota is shown only as reported, with source and time; the
// unknown state is printed as the word "unknown", never as a number, and
// nothing is estimated (design decisions 2–4).
import { parseArgs } from 'node:util';
import type { DataRoots } from '../platform/index.ts';
import { LoopbackClient } from './client.ts';
import type { ClientOutcome } from './client.ts';
import { EXIT_OK, EXIT_USAGE, pageQuery, parsePageArgs, requestAllPages, showingLine } from './client.ts';
import { sanitize, jsonLine } from './render.ts';
import type { CliIo } from './index.ts';
import type { QuotaViewRow } from '../accounts/index.ts';

/** Structural slice of LoopbackClient the quota command needs (test seam). */
export interface QuotaApiClient {
  request<T>(method: string, path: string, body?: unknown): Promise<ClientOutcome<T>>;
}

/** The quota response body (M2-09): one row per account. */
export interface QuotaBody {
  rows: QuotaViewRow[];
  total: number;
}

export type { QuotaViewRow };

export interface QuotaCommandOptions {
  roots: DataRoots;
  /** Full `quota …` argv after the command word. */
  args: string[];
  json: boolean;
  /** Endpoint override; the CLI defaults to livedata.json discovery. */
  host?: string | undefined;
  port?: number | undefined;
  /** Injected client seam for tests; defaults to a LoopbackClient connection. */
  client?: QuotaApiClient | undefined;
}

const QUOTA_USAGE =
  'Usage: devweft quota [--json] [--limit <1-100>] [--offset <n>]\n' +
  '  (read-only provider quota view via the controller API; unknown quota is shown as "unknown")\n';

function printRows(io: CliIo, rows: QuotaViewRow[], json: boolean): void {
  if (json) {
    for (const row of rows) io.stdout(`${jsonLine(row)}\n`);
    return;
  }
  if (rows.length === 0) {
    io.stdout('(no accounts)\n');
    return;
  }
  for (const row of rows) {
    const remaining = row.remaining;
    const remainingText = remaining.state === 'reported'
      ? `${remaining.remaining} ${sanitize(remaining.unit)} via ${sanitize(remaining.source)} at ${remaining.at}${remaining.window !== undefined ? ` (${sanitize(remaining.window)})` : ''}`
      : `unknown (${remaining.reason})`;
    const availabilityText = row.availability.state === 'limit-paused'
      ? `limit-paused until ${row.availability.pausedUntil} (${sanitize(row.availability.resetSource)})`
      : 'available';
    io.stdout(
      `${sanitize(row.id)}  provider: ${sanitize(row.provider)}  signedIn: ${row.signedIn}` +
      `  ${availabilityText}  attempts24h: ${row.attemptsLast24h}  remaining: ${remainingText}\n`,
    );
  }
}

export async function runQuotaCommand(options: QuotaCommandOptions, io: CliIo): Promise<number> {
  let pageValues: Record<string, string | boolean> = {};
  try {
    const parsed = parseArgs({
      args: options.args,
      allowPositionals: true,
      options: {
        json: { type: 'boolean' },
        limit: { type: 'string' },
        offset: { type: 'string' },
        help: { type: 'boolean' },
        h: { type: 'boolean', short: 'h' },
      },
    });
    if (parsed.positionals.length > 0) {
      io.stderr(`devweft quota: unexpected argument "${sanitize(parsed.positionals[0] as string)}"\n\n${QUOTA_USAGE}`);
      return EXIT_USAGE;
    }
    if (parsed.values.help === true || parsed.values.h === true) {
      io.stdout(QUOTA_USAGE);
      return EXIT_OK;
    }
    pageValues = parsed.values as Record<string, string | boolean>;
  } catch (err) {
    io.stderr(`devweft quota: ${err instanceof Error ? err.message : String(err)}\n\n${QUOTA_USAGE}`);
    return EXIT_USAGE;
  }

  // Connect (or use the injected seam). With no live controller this is the
  // standard unreachable outcome (exit 4) — never a store fallback.
  let client: QuotaApiClient;
  if (options.client) {
    client = options.client;
  } else {
    const connected = await LoopbackClient.connect({ roots: options.roots, host: options.host, port: options.port });
    if (!connected.ok) {
      io.stderr(`devweft quota: ${sanitize(connected.message)}\n`);
      return connected.exitCode;
    }
    client = connected.value;
  }

  const json = options.json || pageValues.json === true;
  const pageArgs = parsePageArgs(pageValues);
  if ('error' in pageArgs) {
    io.stderr(`devweft quota: ${pageArgs.error}\n\n${QUOTA_USAGE}`);
    return EXIT_USAGE;
  }
  const explicit = pageArgs.limit !== undefined || pageArgs.offset !== undefined;
  const res = explicit
    ? await client.request<QuotaBody>('GET', `/v1/quota?${pageQuery(pageArgs).slice(1)}`)
    : await requestAllPages<QuotaViewRow>(client, (offset, limit) => `/v1/quota?limit=${limit}&offset=${offset}`);
  if (!res.ok) {
    io.stderr(`devweft quota: ${sanitize(res.message)}\n`);
    return res.exitCode;
  }
  const rows = Array.isArray(res.value.rows) ? res.value.rows : [];
  printRows(io, rows, json);
  if (!json) io.stdout(`${showingLine(rows.length, res.value.total)}\n`);
  return EXIT_OK;
}
