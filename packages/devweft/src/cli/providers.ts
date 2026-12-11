// `devweft providers` (M9-03, ADR-041 decision 5; ADR-017/018/021): a
// loopback client only. `providers test <id>` posts the explicit one-call
// connection test (`POST /v1/providers/:id/test`); the store is never opened
// from here. Exit 0 when the provider answers, 1 when the test ran and
// failed; the result detail is printed as data (ADR-020) and never carries
// a key or response content.
import { parseArgs } from 'node:util';
import type { DataRoots } from '../platform/index.ts';
import { LoopbackClient } from './client.ts';
import type { ClientOutcome } from './client.ts';
import { EXIT_FAILURE, EXIT_OK, EXIT_USAGE } from './client.ts';
import { sanitize, jsonLine } from './render.ts';
import type { CliIo } from './index.ts';

/** Structural slice of LoopbackClient the providers command needs (test seam). */
export interface ProvidersApiClient {
  request<T>(method: string, path: string, body?: unknown): Promise<ClientOutcome<T>>;
}

/** The `POST /v1/providers/:id/test` response body (contract shape). */
export interface ConnectionTestBody {
  ok: boolean;
  latencyMs: number | null;
  detail: string;
  checkedAt: string;
}

export interface ProvidersCommandOptions {
  roots: DataRoots;
  /** Full `providers …` argv after the command word. */
  args: string[];
  json: boolean;
  /** Endpoint override; the CLI defaults to livedata.json discovery. */
  host?: string | undefined;
  port?: number | undefined;
  /** Injected client seam for tests; defaults to a LoopbackClient connection. */
  client?: ProvidersApiClient | undefined;
}

export const PROVIDERS_USAGE =
  'Usage: devweft providers test <id> [--model <m>] [--key <id>] [--json]\n' +
  '  Make one minimal list-models call to the provider/gateway and report the result.\n';

export async function runProvidersCommand(options: ProvidersCommandOptions, io: CliIo): Promise<number> {
  let parsed: ReturnType<typeof parseArgs>;
  try {
    parsed = parseArgs({
      args: options.args,
      allowPositionals: true,
      options: {
        json: { type: 'boolean' },
        model: { type: 'string' },
        key: { type: 'string' },
        help: { type: 'boolean' },
        h: { type: 'boolean', short: 'h' },
      },
    });
  } catch (err) {
    io.stderr(`${PROVIDERS_USAGE}devweft providers: ${(err as Error).message}\n`);
    return EXIT_USAGE;
  }
  const positionals = parsed.positionals;
  const [sub, id] = positionals;
  if (sub !== 'test' || id === undefined || id === '' || positionals.length !== 2) {
    io.stderr(`${PROVIDERS_USAGE}devweft providers: expected "providers test <id>"\n`);
    return EXIT_USAGE;
  }
  const body: Record<string, string> = {};
  if (typeof parsed.values.model === 'string') body['model'] = parsed.values.model;
  if (typeof parsed.values.key === 'string') body['keyId'] = parsed.values.key;

  let client: ProvidersApiClient;
  if (options.client) {
    client = options.client;
  } else {
    const connected = await LoopbackClient.connect({ roots: options.roots, host: options.host, port: options.port });
    if (!connected.ok) {
      io.stderr(`devweft providers: ${sanitize(connected.message)}\n`);
      return connected.exitCode;
    }
    client = connected.value;
  }

  const res = await client.request<ConnectionTestBody>('POST', `/v1/providers/${encodeURIComponent(id)}/test`, body);
  if (!res.ok) {
    io.stderr(`devweft providers: ${sanitize(res.message)}\n`);
    return res.exitCode;
  }
  const result = res.value;
  if (options.json) {
    io.stdout(`${jsonLine(result)}\n`);
  } else {
    const authHint = !result.ok && /HTTP 401\/403/.test(result.detail) ? ` (devweft key add ${sanitize(id)})` : '';
    io.stdout(`${result.ok ? 'ok' : 'failed'}  ${sanitize(result.detail)}${authHint}${result.latencyMs !== null ? `  (${result.latencyMs} ms)` : ''}\n`);
  }
  return result.ok ? EXIT_OK : EXIT_FAILURE;
}
