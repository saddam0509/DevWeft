// `devweft router` (free-model-router 6.2, ADR-018): a loopback client only.
// `router status|sources|enable|disable|order|consent|connect|test|explain|token` read/post the
// shared `/v1/router/*` routes (the server's human gate decides; a refusal prints its
// message verbatim). The store is never opened from here. No secret or key material ever
// prints except the raw router token from `router token` (option 9).
import { parseArgs } from 'node:util';
import type { DataRoots } from '../platform/index.ts';
import { LoopbackClient } from './client.ts';
import type { ClientOutcome } from './client.ts';
import { EXIT_FAILURE, EXIT_OK, EXIT_USAGE } from './client.ts';
import { sanitize, jsonLine } from './render.ts';
import type { CliIo } from './index.ts';

/** Structural slice of LoopbackClient the router command needs (test seam). */
export interface RouterApiClient {
  request<T>(method: string, path: string, body?: unknown): Promise<ClientOutcome<T>>;
}

/** One source as `GET /v1/router/sources` returns it (metadata only). */
export interface RouterSourceView {
  id: string;
  label: string;
  tier: string;
  auth: string;
  enabled: boolean;
  connected: boolean;
  status: string;
  consentNeeded: boolean;
  consented: boolean;
  consentReasons: string[];
  terms: string;
  warning: string | null;
  limitsNote: string;
  verifiedOn: string | null;
  limits: { rpd: number | null; tpd: number | null };
  usageToday: { requests: number; tokens: number };
  priority: number | null;
  coolingUntil: number | null;
  lockReason: string | null;
  modelCount: number | null;
}

/** `GET /v1/router/endpoint` body (option 1). */
export interface RouterEndpoint {
  running: boolean;
  reason: string | null;
  baseUrl: string;
  port: number;
  tokenMasked: string | null;
  token?: string | null;
}

/** `POST /v1/router/order` body. */
export interface RouterOrderBody {
  mode: 'auto' | 'manual';
  order?: string[];
}

/** `PUT /v1/router/order` response body. */
export interface RouterOrderResult {
  mode: 'auto' | 'manual';
}

export interface RouterCommandOptions {
  roots: DataRoots;
  /** Full `router …` argv after the command word. */
  args: string[];
  json: boolean;
  /** Endpoint override; the CLI defaults to livedata.json discovery. */
  host?: string | undefined;
  port?: number | undefined;
  /** Injected client seam for tests; defaults to a LoopbackClient connection. */
  client?: RouterApiClient | undefined;
}

export const ROUTER_USAGE =
  'Usage: devweft router status|sources|enable|disable|order|consent|connect|test|explain|token [--json]\n' +
  '  status                     the router endpoint: on/off, masked token, order mode\n' +
  '  sources                    one line per source: status, usage, and manual order slot\n' +
  '  enable|disable <id>        put {enabled} on a source\n' +
  '  order auto|<id> [<id>…]    PUT {mode:"auto"} or {mode:"manual", order:[ids]}\n' +
  '  consent <id>               print terms, warning and consent reasons; --accept/--revoke PUT consent\n' +
  '  connect <id> --key <vault-key-id> [--account <account-id>]\n' +
  '                             PUT keyId (and accountId); human principal only\n' +
  '  test <id>                  POST /v1/router/test/<id>: ok or failure outcome\n' +
  '  explain                    numbered ranked list plus left-out candidates\n' +
  '  token [--rotate]           print ONLY the raw token (rotate first with --rotate)\n';

export async function runRouterCommand(options: RouterCommandOptions, io: CliIo): Promise<number> {
  let parsed: ReturnType<typeof parseArgs>;
  try {
    parsed = parseArgs({
      args: options.args,
      allowPositionals: true,
      options: {
        json: { type: 'boolean' },
        accept: { type: 'boolean' },
        revoke: { type: 'boolean' },
        rotate: { type: 'boolean' },
        key: { type: 'string' },
        account: { type: 'string' },
        help: { type: 'boolean' },
        h: { type: 'boolean', short: 'h' },
      },
    });
  } catch (err) {
    io.stderr(`${ROUTER_USAGE}devweft router: ${(err as Error).message}\n`);
    return EXIT_USAGE;
  }
  const positionals = parsed.positionals;
  const [sub] = positionals;
  const isStatus = (sub === undefined || sub === 'status') && positionals.length <= 1;
  const isSources = sub === 'sources' && positionals.length === 1;
  const isStateChange = (sub === 'enable' || sub === 'disable') && positionals.length === 2 && positionals[1] !== '';
  const isOrderAuto = sub === 'order' && positionals.length === 2 && positionals[1] === 'auto';
  const isOrderManual = sub === 'order' && positionals.length >= 2 && positionals.slice(1).every((id) => id !== '');
  const isConsent = sub === 'consent' && positionals.length >= 2 && positionals[1] !== '';
  const isConnect = sub === 'connect' && positionals.length >= 2 && positionals[1] !== '';
  const isTest = sub === 'test' && positionals.length === 2 && positionals[1] !== '';
  const isExplain = sub === 'explain' && positionals.length === 1;
  const isToken = sub === 'token' && positionals.length <= 2;
  if (!isStatus && !isSources && !isStateChange && !isOrderAuto && !isOrderManual && !isConsent && !isConnect && !isTest && !isExplain && !isToken) {
    io.stderr(`${ROUTER_USAGE}devweft router: expected "router status", "router sources", "router enable|disable <id>", "router order auto|<id>…", "router consent <id> [--accept|--revoke]", "router connect <id> --key <id> [--account <id>]", "router test <id>", "router explain" or "router token [--rotate]"\n`);
    return EXIT_USAGE;
  }

  let client: RouterApiClient;
  if (options.client) {
    client = options.client;
  } else {
    const connected = await LoopbackClient.connect({ roots: options.roots, host: options.host, port: options.port });
    if (!connected.ok) {
      io.stderr(`devweft router: ${sanitize(connected.message)}\n`);
      return connected.exitCode;
    }
    client = connected.value;
  }

  if (isStatus) {
    const modeRes = await client.request<{ mode: string }>('GET', '/v1/router/sources');
    if (!modeRes.ok) {
      io.stderr(`devweft router: ${sanitize(modeRes.message)}\n`);
      return modeRes.exitCode;
    }
    const mode = modeRes.value.mode ?? 'auto';
    const epRes = await client.request<RouterEndpoint>('GET', '/v1/router/endpoint');
    if (!epRes.ok) {
      io.stderr(`devweft router: ${sanitize(epRes.message)}\n`);
      return epRes.exitCode;
    }
    const ep = epRes.value;
    if (options.json) {
      io.stdout(`${jsonLine({ running: ep.running, reason: ep.reason, baseUrl: ep.baseUrl, port: ep.port, tokenMasked: ep.tokenMasked, mode })}\n`);
      return EXIT_OK;
    }
    if (ep.running) {
      io.stdout(`Free router: on at ${sanitize(ep.baseUrl)}\n`);
      io.stdout(`Token: ${sanitize(ep.tokenMasked ?? '(none)')} (show it with: devweft router token)\n`);
    } else {
      io.stdout(`Free router: off — ${sanitize(ep.reason ?? 'unknown')}\n`);
    }
    io.stdout(`Order: ${mode === 'manual' ? 'your order' : 'automatic'}\n`);
    return EXIT_OK;
  }

  if (isSources) {
    const res = await client.request<{ mode: string; sources: RouterSourceView[] }>('GET', '/v1/router/sources');
    if (!res.ok) {
      io.stderr(`devweft router: ${sanitize(res.message)}\n`);
      return res.exitCode;
    }
    const { sources, mode } = res.value;
    if (options.json) {
      io.stdout(`${jsonLine(res.value)}\n`);
      return EXIT_OK;
    }
    const manual = mode === 'manual';
    const width = Math.max(2, ...sources.map((s) => s.id.length)) + 2;
    // In your order, list sources the way they are tried (numbered first, the rest after).
    const rows = manual ? [...sources].sort((a, b) => (a.priority ?? Infinity) - (b.priority ?? Infinity)) : sources;
    for (const s of rows) {
      const id = s.id.padEnd(width);
      const label = statusLabel(s);
      const usage = `${s.usageToday.requests} requests today`;
      const slot = manual && s.priority !== null ? ` #${s.priority + 1}` : '';
      io.stdout(`${id}${label.padEnd(30)}${usage}${slot}\n`);
    }
    return EXIT_OK;
  }

  if (isStateChange) {
    const action = sub === 'enable' ? 'enable' : 'disable';
    const id = positionals[1] as string;
    const res = await client.request<{ ok: boolean }>('PUT', `/v1/router/sources/${encodeURIComponent(id)}`, { enabled: action === 'enable' });
    if (!res.ok) {
      io.stderr(`devweft router: ${sanitize(res.message)}\n`);
      return res.exitCode;
    }
    if (options.json) {
      io.stdout(`${jsonLine({ id, enabled: action === 'enable' })}\n`);
    } else {
      io.stdout(`${sanitize(id)} ${action === 'enable' ? 'enabled' : 'disabled'}\n`);
    }
    return EXIT_OK;
  }

  if (isOrderAuto || isOrderManual) {
    const body: RouterOrderBody = isOrderAuto ? { mode: 'auto' } : { mode: 'manual', order: positionals.slice(1) as string[] };
    const res = await client.request<RouterOrderResult>('PUT', '/v1/router/order', body);
    if (!res.ok) {
      io.stderr(`devweft router: ${sanitize(res.message)}\n`);
      return res.exitCode;
    }
    if (options.json) {
      io.stdout(`${jsonLine(res.value)}\n`);
    } else {
      io.stdout(`order ${res.value.mode === 'manual' ? 'manual' : 'automatic'}\n`);
    }
    return EXIT_OK;
  }

  if (isConsent) {
    const id = positionals[1] as string;
    const accept = parsed.values.accept === true;
    const revoke = parsed.values.revoke === true;
    if (accept && revoke) {
      io.stderr(`${ROUTER_USAGE}devweft router: --accept and --revoke cannot be used together\n`);
      return EXIT_USAGE;
    }
    if (!accept && !revoke) {
      // Read the source and print its terms, warning and consent reasons; change nothing.
      const res = await client.request<RouterSourceView>('GET', `/v1/router/sources/${encodeURIComponent(id)}`);
      if (!res.ok) {
        io.stderr(`devweft router: ${sanitize(res.message)}\n`);
        return res.exitCode;
      }
      const s = res.value;
      if (options.json) {
        io.stdout(`${jsonLine({ id: s.id, terms: s.terms, warning: s.warning, consentReasons: s.consentReasons, consented: s.consented })}\n`);
        return EXIT_OK;
      }
      io.stdout(`${sanitize(s.terms)}\n`);
      if (s.warning !== null && s.warning !== '') io.stdout(`${sanitize(s.warning)}\n`);
      for (const reason of s.consentReasons) io.stdout(`- ${sanitize(reason)}\n`);
      io.stdout('Run again with --accept to agree.\n');
      return EXIT_OK;
    }
    const res = await client.request<{ ok: boolean }>('PUT', `/v1/router/sources/${encodeURIComponent(id)}`, { consent: accept });
    if (!res.ok) {
      io.stderr(`devweft router: ${sanitize(res.message)}\n`);
      return res.exitCode;
    }
    if (options.json) {
      io.stdout(`${jsonLine({ id, consent: accept })}\n`);
    } else {
      io.stdout(`${sanitize(id)} ${accept ? 'accepted' : 'revoked'}\n`);
    }
    return EXIT_OK;
  }

  if (isConnect) {
    const id = positionals[1] as string;
    const key = typeof parsed.values.key === 'string' ? parsed.values.key : undefined;
    const account = typeof parsed.values.account === 'string' ? parsed.values.account : undefined;
    if (key === undefined || key === '') {
      io.stderr(`${ROUTER_USAGE}devweft router: connect requires --key <vault-key-id>\n`);
      return EXIT_USAGE;
    }
    const body: Record<string, unknown> = { keyId: key };
    if (account !== undefined && account !== '') body.accountId = account;
    const res = await client.request<{ ok: boolean }>('PUT', `/v1/router/sources/${encodeURIComponent(id)}`, body);
    if (!res.ok) {
      const message = sanitize(res.message);
      if (/No key ".+" in the vault/.test(message)) {
        io.stderr(`devweft router: ${message}\nAdd the key first with: devweft keys add\n`);
      } else {
        io.stderr(`devweft router: ${message}\n`);
      }
      return res.exitCode;
    }
    if (options.json) {
      io.stdout(`${jsonLine({ id, keyId: key, accountId: account ?? null })}\n`);
    } else {
      io.stdout(`${sanitize(id)} connected (key ${sanitize(key)}${account !== undefined && account !== '' ? `, account ${sanitize(account)}` : ''})\n`);
    }
    return EXIT_OK;
  }

  if (isTest) {
    const id = positionals[1] as string;
    const res = await client.request<{ ok: boolean; latencyMs: number; modelCount: number; outcome: string }>('POST', `/v1/router/test/${encodeURIComponent(id)}`);
    if (!res.ok) {
      io.stderr(`devweft router: ${sanitize(res.message)}\n`);
      return res.exitCode;
    }
    const { ok, latencyMs, modelCount, outcome } = res.value;
    if (options.json) {
      io.stdout(`${jsonLine({ id, ok, latencyMs, modelCount, outcome })}\n`);
      return EXIT_OK;
    }
    if (ok) {
      io.stdout(`OK: ${modelCount} free model${modelCount === 1 ? '' : 's'}, ${latencyMs} ms\n`);
      return EXIT_OK;
    }
    io.stdout(`Failed: ${sanitize(outcome)}\n`);
    return EXIT_FAILURE;
  }

  if (isExplain) {
    const res = await client.request<{ ordered: Array<{ source: string; model: string; score: number }>; excluded: Array<{ source: string; model: string; reason: string }> }>('GET', '/v1/router/explain');
    if (!res.ok) {
      io.stderr(`devweft router: ${sanitize(res.message)}\n`);
      return res.exitCode;
    }
    if (options.json) {
      io.stdout(`${jsonLine(res.value)}\n`);
      return EXIT_OK;
    }
    let i = 0;
    for (const c of res.value.ordered) {
      i += 1;
      io.stdout(`${i}. ${sanitize(c.source)}/${sanitize(c.model)}  score ${c.score.toFixed(2)}\n`);
    }
    if (res.value.excluded.length > 0) {
      io.stdout('Left out:\n');
      for (const c of res.value.excluded) {
        io.stdout(`${sanitize(c.source)}/${sanitize(c.model)} — ${sanitize(c.reason)}\n`);
      }
    }
    return EXIT_OK;
  }

  // isToken
  const rotate = parsed.values.rotate === true;
  if (sub === 'token' && positionals.length > 1) {
    io.stderr(`${ROUTER_USAGE}devweft router: token takes no id; use --rotate to get a new token\n`);
    return EXIT_USAGE;
  }
  if (rotate) {
    const res = await client.request<RouterEndpoint>('POST', '/v1/router/endpoint/rotate');
    if (!res.ok) {
      io.stderr(`devweft router: ${sanitize(res.message)}\n`);
      return res.exitCode;
    }
    return printToken(res.value, io);
  }
  const epRes = await client.request<RouterEndpoint>('GET', '/v1/router/endpoint/token');
  if (!epRes.ok) {
    io.stderr(`devweft router: ${sanitize(epRes.message)}\n`);
    return epRes.exitCode;
  }
  return printToken(epRes.value, io);
}

/** Only the raw token goes to stdout (so `$(devweft router token)` works); an off router says why on stderr. */
function printToken(ep: RouterEndpoint, io: CliIo): number {
  if (typeof ep.token !== 'string' || ep.token === '') {
    io.stderr(`devweft router: the free router is off — ${sanitize(ep.reason ?? 'not running')}\n`);
    return EXIT_FAILURE;
  }
  io.stdout(`${ep.token}\n`);
  return EXIT_OK;
}

function statusLabel(s: RouterSourceView): string {
  switch (s.status) {
    case 'ready': return 'Ready';
    case 'off': return 'Off';
    case 'needs-key': return 'Needs a key';
    case 'needs-consent': return 'Needs your OK';
    case 'cooling': return 'Busy, back soon';
    case 'unreachable': return 'Not running';
    case 'locked': {
      const reason = (s.lockReason ?? '').toLowerCase();
      if (reason.includes('region')) return 'Not available in your region';
      return 'Key rejected';
    }
    default: return s.status;
  }
}
