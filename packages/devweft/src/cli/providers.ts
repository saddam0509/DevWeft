// `devweft providers` (M9-03, ADR-041 decision 5; ADR-017/018/021;
// R-U02b): a loopback client only. `providers test <id>` posts the explicit
// one-call connection test (`POST /v1/providers/:id/test`);
// `providers list` reads the SAME `GET /v1/providers` records the hub/TUI
// render; `providers enable|disable <id>` POSTs the shared routes (the
// server's human gate decides — a refusal prints its detail verbatim).
// The store is never opened from here. Exit 0 when the provider answers,
// 1 when the test ran and failed; the result detail is printed as data
// (ADR-020) and never carries a key or response content.
import { parseArgs } from 'node:util';
import type { DataRoots } from '../platform/index.ts';
import { LoopbackClient, requestAllPages, showingLine } from './client.ts';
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

/** One registered provider record as `GET /v1/providers` returns it (metadata only). */
export interface ProviderListRecord {
  id: string;
  kind: string;
  displayName: string | null;
  baseUrl?: string;
  keyId?: string;
  models?: string[];
  enabled: boolean;
  runningOnDisabledCount?: number;
  createdAt: number;
  updatedAt: number;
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
  'Usage: devweft providers list|add|remove|enable|disable|test ... [--json]\n' +
  '  list                       registered provider records (the same rows the hub shows)\n' +
  '  add <id> [--kind known|custom|local] [--name <n>] [--base-url <url>] [--key <id>] [--model <m>]...\n' +
  '                             register a provider (same checks as the web form; no key is read here)\n' +
  '  remove <id>                delete a provider record\n' +
  '  enable|disable <id>        post the shared enable/disable route (human gate on enable)\n' +
  '  test <id> [--model <m>] [--key <id>]\n' +
  '                             make one minimal list-models call and report the result\n';

const VALID_PROVIDER_KINDS = ['known', 'custom', 'local'];

export async function runProvidersCommand(options: ProvidersCommandOptions, io: CliIo): Promise<number> {
  let parsed: ReturnType<typeof parseArgs>;
  try {
    parsed = parseArgs({
      args: options.args,
      allowPositionals: true,
      options: {
        json: { type: 'boolean' },
        key: { type: 'string' },
        kind: { type: 'string' },
        name: { type: 'string' },
        'base-url': { type: 'string' },
        model: { type: 'string', multiple: true },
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
  const isList = sub === 'list' && positionals.length === 1;
  const isStateChange = (sub === 'enable' || sub === 'disable') && id !== undefined && id !== '' && positionals.length === 2;
  const isTest = sub === 'test' && id !== undefined && id !== '' && positionals.length === 2;
  const isAdd = sub === 'add' && id !== undefined && id !== '' && positionals.length === 2;
  const isRemove = sub === 'remove' && id !== undefined && id !== '' && positionals.length === 2;
  if (!isList && !isStateChange && !isTest && !isAdd && !isRemove) {
    io.stderr(`${PROVIDERS_USAGE}devweft providers: expected "providers list", "providers add|remove <id>", "providers enable|disable <id>", or "providers test <id>"\n`);
    return EXIT_USAGE;
  }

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

  if (isList) {
    // R-U01b pagination contract: page through `{rows,total}` (100/page)
    // so a >25-row registry is never silently truncated at the default
    // first page. `--json` keeps this command's `{providers:[…]}` shape.
    const res = await requestAllPages<ProviderListRecord>(client, (offset, limit) => `/v1/providers?limit=${limit}&offset=${offset}`);
    if (!res.ok) {
      io.stderr(`devweft providers: ${sanitize(res.message)}\n`);
      return res.exitCode;
    }
    const rows = res.value.rows;
    if (options.json) {
      io.stdout(`${jsonLine({ providers: rows })}\n`);
    } else if (rows.length === 0) {
      io.stdout('no registered providers (register one: devweft providers add <id>, or use the web UI or TUI)\n');
    } else {
      for (const r of rows) {
        const state = r.enabled ? 'enabled' : 'disabled';
        const running = !r.enabled && (r.runningOnDisabledCount ?? 0) > 0 ? ` (${r.runningOnDisabledCount} running)` : '';
        const models = r.models !== undefined && r.models.length > 0 ? ` models=${r.models.join(',')}` : '';
        io.stdout(`${sanitize(r.id)}  ${sanitize(r.kind)}  ${state}${running}${models}${r.baseUrl !== undefined ? `  ${sanitize(r.baseUrl)}` : ''}\n`);
      }
      io.stdout(`${showingLine(rows.length, res.value.total)}\n`);
    }
    return EXIT_OK;
  }

  if (isStateChange) {
    const action = sub === 'enable' ? 'enable' : 'disable';
    const res = await client.request<{ provider: ProviderListRecord }>('POST', `/v1/providers/${encodeURIComponent(id as string)}/${action}`);
    if (!res.ok) {
      // Refusals print the server detail verbatim (ADR-020) — the human
      // gate's 403 is the operator's answer, not a silent failure.
      io.stderr(`devweft providers: ${sanitize(res.message)}\n`);
      return res.exitCode;
    }
    const p = res.value.provider;
    if (options.json) {
      io.stdout(`${jsonLine(p)}\n`);
    } else {
      io.stdout(`${sanitize(p.id)} ${p.enabled ? 'enabled' : 'disabled'}\n`);
    }
    return EXIT_OK;
  }

  if (isAdd) {
    // Same route and server checks as the web form (`POST /v1/providers`):
    // kind, base URL and id rules are the controller's, not copied here.
    // `--kind` defaults to `known` when no base URL is given, else `custom`;
    // an unknown kind is refused here (exit 2) before any controller call.
    // No key value is read: `--key` names a vault entry (`devweft key add`).
    const baseUrl = typeof parsed.values['base-url'] === 'string' ? parsed.values['base-url'] : undefined;
    const kind = typeof parsed.values.kind === 'string' ? parsed.values.kind : baseUrl === undefined ? 'known' : 'custom';
    if (!VALID_PROVIDER_KINDS.includes(kind)) {
      io.stderr(`devweft providers: unknown --kind "${kind}". Valid kinds: ${VALID_PROVIDER_KINDS.join(', ')}\n`);
      return EXIT_USAGE;
    }
    const models = Array.isArray(parsed.values.model) ? (parsed.values.model as string[]) : [];
    const addBody: Record<string, unknown> = {
      id,
      kind,
      ...(typeof parsed.values.name === 'string' ? { displayName: parsed.values.name } : {}),
      ...(baseUrl !== undefined ? { baseUrl } : {}),
      ...(typeof parsed.values.key === 'string' ? { keyId: parsed.values.key } : {}),
      ...(models.length > 0 ? { models } : {}),
    };
    const res = await client.request<{ provider: ProviderListRecord }>('POST', '/v1/providers', addBody);
    if (!res.ok) {
      io.stderr(`devweft providers: ${sanitize(res.message)}\n`);
      return res.exitCode;
    }
    const p = res.value.provider;
    if (options.json) io.stdout(`${jsonLine(p)}\n`);
    else {
      io.stdout(`registered ${sanitize(p.id)}  ${sanitize(p.kind)}  ${p.enabled ? 'enabled' : 'disabled'}\n`);
      io.stdout(`next: devweft providers enable ${sanitize(p.id)} && devweft providers test ${sanitize(p.id)}\n`);
    }
    return EXIT_OK;
  }

  if (isRemove) {
    const res = await client.request<{ provider?: ProviderListRecord }>('DELETE', `/v1/providers/${encodeURIComponent(id as string)}`);
    if (!res.ok) {
      io.stderr(`devweft providers: ${sanitize(res.message)}\n`);
      return res.exitCode;
    }
    if (options.json) io.stdout(`${jsonLine({ removed: id })}\n`);
    else io.stdout(`removed ${sanitize(id as string)}\n`);
    return EXIT_OK;
  }

  const body: Record<string, string> = {};
  const testModel = Array.isArray(parsed.values.model) ? (parsed.values.model as string[])[0] : undefined;
  if (testModel !== undefined) body['model'] = testModel;
  if (typeof parsed.values.key === 'string') body['keyId'] = parsed.values.key;

  const res = await client.request<ConnectionTestBody>('POST', `/v1/providers/${encodeURIComponent(id as string)}/test`, body);
  if (!res.ok) {
    io.stderr(`devweft providers: ${sanitize(res.message)}\n`);
    return res.exitCode;
  }
  const result = res.value;
  if (options.json) {
    io.stdout(`${jsonLine(result)}\n`);
  } else {
    const authHint = !result.ok && /HTTP 401\/403/.test(result.detail) ? ` (devweft key add ${sanitize(id as string)})` : '';
    io.stdout(`${result.ok ? 'ok' : 'failed'}  ${sanitize(result.detail)}${authHint}${result.latencyMs !== null ? `  (${result.latencyMs} ms)` : ''}\n`);
  }
  return result.ok ? EXIT_OK : EXIT_FAILURE;
}
