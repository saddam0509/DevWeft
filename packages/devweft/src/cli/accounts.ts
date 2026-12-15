// `devweft account add|status|list|sign-in|sign-out|pause|clear-pause`
// (ADR-021, ADR-020; DW-006, DW-011): a loopback client only. The running
// controller (`devweft serve`) is the single store writer (ADR-017);
// this command sends requests through `LoopbackClient` and renders the
// replies — it never opens the store and never runs migrations. When the
// controller is not running it fails with the standard "controller
// unreachable" outcome. DevWeft records the runner's native sign-in state
// and official limit pauses; it never signs in, never probes a provider,
// and never accepts or stores credential material — credential-shaped
// flags are usage errors by construction. Mutations are gated server-side
// by the human-principal check on the admitted Principal (ADR-018/021).
import { parseArgs } from 'node:util';
import type { DataRoots } from '../platform/index.ts';
import { LoopbackClient } from './client.ts';
import type { ClientOutcome } from './client.ts';
import { EXIT_OK, EXIT_FAILURE, EXIT_USAGE, pageQuery, parsePageArgs, requestAllPages, showingLine } from './client.ts';
import type { AccountStatus } from '../accounts/index.ts';
import { sanitize, jsonLine } from './render.ts';
import type { CliIo } from './index.ts';

/** Structural slice of LoopbackClient the account command needs (test seam). */
export interface AccountApiClient {
  request<T>(method: string, path: string, body?: unknown): Promise<ClientOutcome<T>>;
}

export interface AccountCommandOptions {
  roots: DataRoots;
  /** Full `account …` argv after the command word (subcommand first). */
  args: string[];
  json: boolean;
  /** Endpoint override for tests; the CLI defaults to livedata.json discovery. */
  host?: string | undefined;
  port?: number | undefined;
  /** Injected client seam for tests; defaults to a LoopbackClient connection. */
  client?: AccountApiClient | undefined;
}

const ACCOUNT_USAGE =
  'Usage: devweft account add|status|list|sign-in|sign-out|pause|clear-pause [options]\n' +
  '  add         --id <id> --provider <provider>\n' +
  '  status      --id <id>\n' +
  '  list        [--provider <provider>] [--limit <1-100>] [--offset <n>]\n' +
  '  sign-in     --id <id>   (record the runner native sign-in; DevWeft does not sign in)\n' +
  '  sign-out    --id <id>\n' +
  '  pause       --id <id> --until <epoch-ms|ISO> --source <official store|endpoint>\n' +
  '  clear-pause --id <id>\n';

const SUBCOMMANDS = new Set(['add', 'status', 'list', 'sign-in', 'sign-out', 'pause', 'clear-pause']);

/** Parse `--until` as epoch-ms or ISO-8601; throws on anything else. */
function parseUntil(raw: string): number {
  if (/^\d+$/.test(raw)) {
    const n = Number(raw);
    if (Number.isSafeInteger(n)) return n;
  }
  const parsed = Date.parse(raw);
  if (!Number.isNaN(parsed)) return parsed;
  throw new Error(`--until must be an epoch-ms or ISO timestamp, got "${raw}"`);
}

function printStatus(io: CliIo, status: AccountStatus, json: boolean): void {
  if (json) {
    io.stdout(`${jsonLine(status)}\n`);
    return;
  }
  io.stdout(`${sanitize(status.id)}  provider: ${sanitize(status.provider)}\n`);
  io.stdout(`  signedIn: ${status.signedIn}\n`);
  io.stdout(`  signedInAt: ${status.signedInAt === null ? 'none' : status.signedInAt}\n`);
  io.stdout(`  pausedUntil: ${status.pausedUntil === null ? 'none' : status.pausedUntil}\n`);
  if (status.resetSource !== null) {
    io.stdout(`  resetSource: ${sanitize(status.resetSource)}\n`);
  }
}

function fail(io: CliIo, sub: string, outcome: Extract<ClientOutcome<unknown>, { ok: false }>): number {
  io.stderr(`devweft account ${sub}: ${sanitize(outcome.message)}\n`);
  return outcome.exitCode;
}

export async function runAccountCommand(options: AccountCommandOptions, io: CliIo): Promise<number> {
  const sub = options.args[0] ?? '';
  const rest = options.args.slice(1);
  if (!SUBCOMMANDS.has(sub)) {
    io.stderr(ACCOUNT_USAGE);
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
        limit: { type: 'string' },
        offset: { type: 'string' },
        provider: { type: 'string' },
        until: { type: 'string' },
        source: { type: 'string' },
        json: { type: 'boolean' },
        help: { type: 'boolean' },
        h: { type: 'boolean', short: 'h' },
      },
    });
    values = parsed.values as Record<string, string | boolean>;
    positionals = parsed.positionals;
  } catch (err) {
    io.stderr(`devweft account ${sub}: ${err instanceof Error ? err.message : String(err)}\n\n${ACCOUNT_USAGE}`);
    return EXIT_USAGE;
  }
  if (positionals.length > 0) {
    io.stderr(`devweft account ${sub}: unexpected argument "${sanitize(positionals[0] as string)}"\n\n${ACCOUNT_USAGE}`);
    return EXIT_USAGE;
  }

  const id = values.id as string | undefined;
  const provider = values.provider as string | undefined;
  if (sub !== 'list' && !id) {
    io.stderr(`devweft account ${sub}: --id <id> is required\n\n${ACCOUNT_USAGE}`);
    return EXIT_USAGE;
  }
  if (sub === 'add' && !provider) {
    io.stderr('devweft account add: --provider <provider> is required\n\n' + ACCOUNT_USAGE);
    return EXIT_USAGE;
  }
  if (sub === 'pause' && (values.until === undefined || values.source === undefined)) {
    io.stderr('devweft account pause: --until <epoch-ms|ISO> and --source <text> are required\n\n' + ACCOUNT_USAGE);
    return EXIT_USAGE;
  }

  // Connect (or use the injected seam). With no live controller this is the
  // standard unreachable outcome (exit 4) — never a store fallback.
  let client: AccountApiClient;
  if (options.client) {
    client = options.client;
  } else {
    const connected = await LoopbackClient.connect({ roots: options.roots, host: options.host, port: options.port });
    if (!connected.ok) {
      io.stderr(`devweft account ${sub}: ${sanitize(connected.message)}\n`);
      return connected.exitCode;
    }
    client = connected.value;
  }

  switch (sub) {
    case 'add': {
      const res = await client.request<{ account: AccountStatus }>('POST', '/v1/accounts', { id, provider });
      if (!res.ok) return fail(io, sub, res);
      printStatus(io, res.value.account, options.json);
      return EXIT_OK;
    }
    case 'status': {
      const res = await client.request<{ account: AccountStatus }>('GET', `/v1/accounts/${encodeURIComponent(id as string)}`);
      if (!res.ok) return fail(io, sub, res);
      printStatus(io, res.value.account, options.json);
      return EXIT_OK;
    }
    case 'list': {
      const providerQuery = provider ? `provider=${encodeURIComponent(provider)}` : '';
      const pageArgs = parsePageArgs(values);
      if ('error' in pageArgs) {
        io.stderr(`devweft account list: ${pageArgs.error}\n\n${ACCOUNT_USAGE}`);
        return EXIT_USAGE;
      }
      const explicit = pageArgs.limit !== undefined || pageArgs.offset !== undefined;
      const withPage = (offset: number, limit: number): string => {
        const qs = new URLSearchParams();
        if (provider) qs.set('provider', provider);
        qs.set('limit', String(limit));
        qs.set('offset', String(offset));
        return `/v1/accounts?${qs.toString()}`;
      };
      const res = explicit
        ? await client.request<{ rows: AccountStatus[]; total: number }>(
            'GET',
            `/v1/accounts?${[providerQuery, pageQuery(pageArgs).slice(1)].filter((s) => s !== '').join('&')}`,
          )
        : await requestAllPages<AccountStatus>(client, withPage);
      if (!res.ok) return fail(io, sub, res);
      const accounts = res.value.rows ?? [];
      if (options.json) {
        for (const account of accounts) io.stdout(`${jsonLine(account)}\n`);
      } else if (accounts.length === 0) {
        io.stdout(explicit ? '(no accounts on this page)\n' : '(no accounts)\n');
      } else {
        for (const status of accounts) {
          io.stdout(`${sanitize(status.id)}  provider: ${sanitize(status.provider)}  signedIn: ${status.signedIn}  pausedUntil: ${status.pausedUntil === null ? 'none' : status.pausedUntil}\n`);
        }
      }
      if (!options.json) io.stdout(`${showingLine(accounts.length, res.value.total)}\n`);
      return EXIT_OK;
    }
    case 'sign-in': {
      const res = await client.request<{ account: AccountStatus }>('POST', `/v1/accounts/${encodeURIComponent(id as string)}/commands`, { command: 'sign-in' });
      if (!res.ok) return fail(io, sub, res);
      printStatus(io, res.value.account, options.json);
      return EXIT_OK;
    }
    case 'sign-out': {
      const res = await client.request<{ account: AccountStatus }>('POST', `/v1/accounts/${encodeURIComponent(id as string)}/commands`, { command: 'sign-out' });
      if (!res.ok) return fail(io, sub, res);
      printStatus(io, res.value.account, options.json);
      return EXIT_OK;
    }
    case 'pause': {
      let until: number;
      try {
        until = parseUntil(values.until as string);
      } catch (err) {
        io.stderr(`devweft account pause: ${sanitize(err instanceof Error ? err.message : String(err))}\n`);
        return EXIT_FAILURE;
      }
      const res = await client.request<{ account: AccountStatus }>('POST', `/v1/accounts/${encodeURIComponent(id as string)}/commands`, {
        command: 'pause',
        pausedUntil: until,
        resetSource: values.source as string,
      });
      if (!res.ok) return fail(io, sub, res);
      printStatus(io, res.value.account, options.json);
      return EXIT_OK;
    }
    case 'clear-pause': {
      const res = await client.request<{ account: AccountStatus }>('POST', `/v1/accounts/${encodeURIComponent(id as string)}/commands`, { command: 'clear-pause' });
      if (!res.ok) return fail(io, sub, res);
      printStatus(io, res.value.account, options.json);
      return EXIT_OK;
    }
    default:
      return EXIT_USAGE;
  }
}
