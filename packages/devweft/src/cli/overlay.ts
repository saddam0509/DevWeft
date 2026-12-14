// `devweft overlay add <provider/model> --access <a> --cost-input <n>
// --cost-output <n> --context <n> [--tools] [--trains-on-prompts <yes|no|unknown>]
// --evidence "<text>" [--yes]`
// (M9-05, ADR-041 decision 3; DW-023; R-N13 F2): a loopback client only. The
// running controller owns the reviewed-overlay file; this command
// confirms with the user (the prompt happens before any dial) and
// POSTs `{ entry, confirmation }` to `/v1/overlay/entries`, where the
// entry validates with the loader rules and the stored review fields
// come from the confirmation + controller clock. Without `--yes` the
// user must answer the `I reviewed this evidence (y/N)` prompt with a
// `y…` answer, or the command refuses (exit 2) having dialled nothing.
// The store is never opened from here.
import { parseArgs } from 'node:util';
import type { DataRoots } from '../platform/index.ts';
import { LoopbackClient } from './client.ts';
import type { ClientOutcome } from './client.ts';
import { EXIT_OK, EXIT_USAGE } from './client.ts';
import { sanitize, jsonLine } from './render.ts';
import type { CliIo } from './index.ts';

/** Structural slice of LoopbackClient the overlay command needs (test seam). */
export interface OverlayApiClient {
  request<T>(method: string, path: string, body?: unknown): Promise<ClientOutcome<T>>;
}

/** Response envelope of POST /v1/overlay/entries (UX-API-CONTRACTS). */
export interface OverlayEntryResponse {
  entry: Record<string, unknown>;
}

export interface OverlayCommandOptions {
  roots: DataRoots;
  /** Full `overlay …` argv after the command word (subcommand first). */
  args: string[];
  json: boolean;
  /** Endpoint override; the CLI defaults to livedata.json discovery. */
  host?: string | undefined;
  port?: number | undefined;
  /** Injected client seam for tests; defaults to a LoopbackClient connection. */
  client?: OverlayApiClient | undefined;
}

const OVERLAY_USAGE =
  'Usage: devweft overlay add <provider/model> --access <a> --cost-input <n> --cost-output <n> --context <n> [--tools] [--trains-on-prompts yes|no|unknown] --evidence "<text>" [--yes]\n' +
  '  --access          local | api-key | free-tier | subscription-cli\n' +
  '  --cost-input/-output  per-token cost; use 0 only where the evidence states the model is free\n' +
  '  --context         context limit (positive integer)\n' +
  '  --tools           the model supports tool calls\n' +
  '  --trains-on-prompts  yes | no | unknown (unknown keeps training-consent-missing)\n' +
  '  --evidence "<t>"  the evidence you reviewed (stored with the entry)\n' +
  '  --yes             skip the confirmation prompt\n';

const ACCESS_CLASSES = new Set(['local', 'api-key', 'free-tier', 'subscription-cli']);

function isProviderModel(value: string): boolean {
  const slash = value.indexOf('/');
  return slash > 0 && slash < value.length - 1 && !/\s/.test(value);
}

function usageError(io: CliIo, message: string): number {
  io.stderr(`devweft overlay add: ${sanitize(message)}\n\n${OVERLAY_USAGE}`);
  return EXIT_USAGE;
}

/** Parse a finite, non-negative cost flag; undefined (absent) stays absent. */
function parseCost(raw: string | undefined): number | undefined | 'invalid' {
  if (raw === undefined) return undefined;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return 'invalid';
  return n;
}

export async function runOverlayCommand(options: OverlayCommandOptions, io: CliIo): Promise<number> {
  const sub = options.args[0] ?? '';
  if (sub !== 'add') {
    io.stderr(OVERLAY_USAGE);
    return EXIT_USAGE;
  }
  const rest = options.args.slice(1);

  // Argument validation first (usage errors before any prompt or dial).
  let values: Record<string, string | boolean>;
  let positionals: string[];
  try {
    const parsed = parseArgs({
      args: rest,
      allowPositionals: true,
      options: {
        access: { type: 'string' },
        'cost-input': { type: 'string' },
        'cost-output': { type: 'string' },
        context: { type: 'string' },
        tools: { type: 'boolean' },
        'trains-on-prompts': { type: 'string' },
        evidence: { type: 'string' },
        yes: { type: 'boolean' },
        json: { type: 'boolean' },
        help: { type: 'boolean' },
        h: { type: 'boolean', short: 'h' },
      },
    });
    values = parsed.values as Record<string, string | boolean>;
    positionals = parsed.positionals;
  } catch (err) {
    return usageError(io, err instanceof Error ? err.message : String(err));
  }

  const target = positionals[0] ?? '';
  if (positionals.length !== 1 || !isProviderModel(target)) {
    return usageError(io, 'exactly one <provider/model> argument is required');
  }
  const slash = target.indexOf('/');
  const provider = target.slice(0, slash);
  const model = target.slice(slash + 1);

  const access = values.access as string | undefined;
  if (access === undefined || !ACCESS_CLASSES.has(access)) {
    return usageError(io, `--access must be one of: ${[...ACCESS_CLASSES].join(', ')}`);
  }
  const costInput = parseCost(values['cost-input'] as string | undefined);
  if (costInput === 'invalid') return usageError(io, '--cost-input must be a finite number >= 0');
  const costOutput = parseCost(values['cost-output'] as string | undefined);
  if (costOutput === 'invalid') return usageError(io, '--cost-output must be a finite number >= 0');

  const contextRaw = values.context as string | undefined;
  let context: number | undefined;
  if (contextRaw !== undefined) {
    context = Number(contextRaw);
    if (!Number.isInteger(context) || context <= 0) {
      return usageError(io, '--context must be a positive integer');
    }
  }

  // R-N13 F2: training use stated in the reviewed entry. `unknown` (or an
  // absent flag) leaves the field unset, keeping training-consent-missing.
  const trainsRaw = values['trains-on-prompts'] as string | undefined;
  let trainsOnPrompts: boolean | undefined;
  if (trainsRaw !== undefined) {
    if (trainsRaw === 'yes') trainsOnPrompts = true;
    else if (trainsRaw === 'no') trainsOnPrompts = false;
    else if (trainsRaw === 'unknown') trainsOnPrompts = undefined;
    else return usageError(io, '--trains-on-prompts must be yes, no or unknown');
  }

  const evidence = values.evidence as string | undefined;
  if (evidence === undefined || evidence === '') {
    return usageError(io, '--evidence "<text>" is required (the review evidence is stored with the entry)');
  }

  // Confirmation before dialling (M9-05 D7): without `--yes`, ask the
  // user to attest they reviewed the evidence. Anything but a `y…`
  // answer refuses with nothing dialled and nothing written.
  if (values.yes !== true) {
    const answer = await io.prompt('I reviewed this evidence (y/N) ');
    if (!/^y/i.test(answer.trim())) {
      io.stderr('devweft overlay add: refused — confirmation not given; nothing was written\n');
      return EXIT_USAGE;
    }
  }

  // Connect (or use the injected seam). With no live controller this is
  // the standard unreachable outcome (exit 4) — never a store fallback.
  let client: OverlayApiClient;
  if (options.client) {
    client = options.client;
  } else {
    const connected = await LoopbackClient.connect({ roots: options.roots, host: options.host, port: options.port });
    if (!connected.ok) {
      io.stderr(`devweft overlay add: ${sanitize(connected.message)}\n`);
      return connected.exitCode;
    }
    client = connected.value;
  }

  // The entry shape mirrors the reviewed-overlay file; the server
  // stamps reviewedBy/reviewedAt/evidence from the confirmation and
  // its own clock (reviewedBy is fixed locally as the CLI actor; the
  // server requires it non-empty and stores the confirmation's).
  const entry: Record<string, unknown> = {
    provider,
    model,
    access,
    toolCall: values.tools === true,
    reviewedBy: 'owner',
    reviewedAt: new Date().toISOString(),
    evidence,
  };
  if (costInput !== undefined || costOutput !== undefined) {
    entry.cost = {
      ...(costInput !== undefined ? { input: costInput } : {}),
      ...(costOutput !== undefined ? { output: costOutput } : {}),
    };
  }
  if (context !== undefined) entry.limit = { context };
  if (trainsOnPrompts !== undefined) entry.trainsOnPrompts = trainsOnPrompts;

  const res = await client.request<OverlayEntryResponse>('POST', '/v1/overlay/entries', {
    entry,
    confirmation: { reviewedBy: 'owner', acknowledged: true, evidence },
  });
  if (!res.ok) {
    io.stderr(`devweft overlay add: ${sanitize(res.message)}\n`);
    return res.exitCode;
  }

  if (options.json) {
    io.stdout(`${jsonLine(res.value.entry)}\n`);
  } else {
    const stored = res.value.entry;
    io.stdout(
      `overlay entry stored: ${sanitize(String(stored.provider ?? provider))}/${sanitize(String(stored.model ?? model))} ` +
      `(access ${sanitize(String(stored.access ?? access))}, reviewed ${sanitize(String(stored.reviewedAt ?? ''))})\n`,
    );
  }
  return EXIT_OK;
}
