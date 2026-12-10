// OmniRoute gateway adapter (M2-05, #36; ADR-015 as amended by ADR-038).
//
// Contract derived read-only from omniroute@3.8.54 (`$(npm root -g)/omniroute`):
// `GET /api/combos` lists combos; each combo has `name`, `strategy` and
// authored `models[]` steps (string "provider/model" or structured step
// objects with `kind`, `providerId`/`provider`, `model`). See
// openspec/changes/m2-05-gateway-adapter/design.md for source paths.
//
// Read-only and fail-closed: only GET, only to a loopback host, injected
// base URL/token only (no config, env, key or database reads), and any
// topology the gateway does not state completely (combo-ref or wildcard
// steps, dynamic auto/fusion strategies, capability routes, replies that
// are unreachable, slow, non-2xx or malformed) yields unknown members.

import { Platform } from '../platform/index.ts';
import type { GatewayMemberEvidence, GatewayRouteRequest } from '../models/index.ts';
import type { Gateway, OmniRouteGatewayOptions } from './index.ts';

const DEFAULT_TIMEOUT_MS = 10_000;
const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);

/** Strategies whose members are authored steps, not a dynamic candidate pool. */
const AUTHORED_STRATEGIES = new Set([
  'priority',
  'weighted',
  'round-robin',
  'context-relay',
  'fill-first',
  'p2c',
  'random',
  'least-used',
  'cost-optimized',
  'reset-aware',
  'reset-window',
  'expiry-first',
  'headroom',
  'quota-weighted',
  'strict-random',
  'context-optimized',
  'cache-optimized',
]);

type JsonRecord = Record<string, unknown>;

const isRecord = (value: unknown): value is JsonRecord =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const trimmed = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;

/** Split "provider/model" at the first slash; both parts must be non-empty. */
function splitRef(ref: string): { provider: string; model: string } | undefined {
  const slash = ref.indexOf('/');
  if (slash <= 0) return undefined;
  const provider = ref.slice(0, slash).trim();
  const model = ref.slice(slash + 1).trim();
  return provider.length > 0 && model.length > 0 ? { provider, model } : undefined;
}

/**
 * Map one combo step to a member, or undefined when the step does not state
 * a single upstream provider/model (combo-ref, provider-wildcard, or any
 * unrecognized shape). `canonicalProvider` is set only from an explicit
 * step `providerId` that differs from the member provider.
 */
function stepToMember(step: unknown): GatewayMemberEvidence | undefined {
  if (typeof step === 'string') {
    const ref = trimmed(step);
    const parts = ref !== undefined ? splitRef(ref) : undefined;
    if (parts === undefined || parts.model.includes('*')) return undefined;
    return { provider: parts.provider, model: parts.model };
  }
  if (!isRecord(step)) return undefined;
  if (step.kind !== undefined && step.kind !== 'model') return undefined;
  const rawModel = trimmed(step.model);
  if (rawModel === undefined) return undefined;
  const providerId = trimmed(step.providerId);
  const provider = trimmed(step.provider);
  // The member provider is what the model names (its prefix, else the
  // legacy `provider` field, else `providerId`); an explicit `providerId`
  // that differs from it is the canonical provider the gateway states.
  const parts =
    splitRef(rawModel) ??
    (provider !== undefined || providerId !== undefined
      ? { provider: provider ?? (providerId as string), model: rawModel }
      : undefined);
  if (parts === undefined) return undefined;
  if (parts.model.includes('*')) return undefined;
  const member: GatewayMemberEvidence = { provider: parts.provider, model: parts.model };
  if (providerId !== undefined && providerId !== parts.provider) {
    member.canonicalProvider = providerId;
  }
  return member;
}

/** Parse a combos list payload, or undefined when the shape is not stateable. */
function parseCombos(payload: unknown): JsonRecord[] | undefined {
  if (Array.isArray(payload)) return payload.filter(isRecord);
  if (isRecord(payload) && Array.isArray(payload.combos)) return payload.combos.filter(isRecord);
  return undefined;
}

/**
 * Map the matched combo to route evidence. Unknown topology (absent
 * `models`, dynamic strategy, capability routes, any unstateable step)
 * yields `members: undefined`; an explicitly empty `models: []` stays an
 * explicit empty list, which the resolver blocks as an empty route.
 */
function comboToRoute(alias: string, combo: JsonRecord): GatewayRouteRequest {
  const models = combo.models;
  if (!Array.isArray(models)) return { alias, members: undefined };
  const strategy = trimmed(combo.strategy) ?? 'priority';
  if (!AUTHORED_STRATEGIES.has(strategy)) return { alias, members: undefined };
  if (isRecord(combo.routes) && Object.keys(combo.routes).length > 0) {
    return { alias, members: undefined };
  }
  const members: GatewayMemberEvidence[] = [];
  for (const step of models) {
    const member = stepToMember(step);
    if (member === undefined) return { alias, members: undefined };
    members.push(member);
  }
  return { alias, members };
}

/** Validate and normalise the injected base URL; loopback hosts only. */
function loopbackBaseUrl(baseUrl: string): URL {
  let url: URL;
  try {
    url = new URL(baseUrl);
  } catch {
    throw new Error(`gateway base URL is not a valid URL: ${baseUrl}`);
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error(`gateway base URL must use http or https: ${baseUrl}`);
  }
  if (!LOOPBACK_HOSTS.has(url.hostname.toLowerCase())) {
    throw new Error(`gateway base URL must be a loopback host: ${baseUrl}`);
  }
  url.username = '';
  url.password = '';
  url.hash = '';
  return url;
}

/**
 * Create the read-only OmniRoute gateway adapter. The base URL is validated
 * eagerly (loopback only) and the combos destination is registered with the
 * platform until `close()`.
 */
export function createOmniRouteGateway(options: OmniRouteGatewayOptions): Gateway {
  const base = loopbackBaseUrl(options.baseUrl);
  base.pathname = `${base.pathname.replace(/\/+$/, '')}/`;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    throw new Error('gateway timeoutMs must be a positive number');
  }
  const token = options.token?.trim() ?? '';
  const doFetch = options.fetch ?? fetch;
  const destination = `GET ${new URL('api/combos', base).href}`;
  const unregister = Platform.registerOutboundDestination(destination);
  let closed = false;

  async function resolveRoute(alias: string): Promise<GatewayRouteRequest> {
    const name = typeof alias === 'string' ? alias.trim() : '';
    if (name === '') return { alias, members: undefined };
    try {
      const headers: Record<string, string> = { accept: 'application/json' };
      if (token !== '') headers.authorization = `Bearer ${token}`;
      const response = await doFetch(new URL('api/combos', base), {
        method: 'GET',
        headers,
        redirect: 'error', // a redirect could leave loopback; treat it as unknown topology
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!response.ok) return { alias, members: undefined };
      const payload: unknown = await response.json().catch(() => undefined);
      const combos = parseCombos(payload);
      if (combos === undefined) return { alias, members: undefined };
      const matches = combos.filter((combo) => trimmed(combo.name) === name);
      if (matches.length !== 1) return { alias, members: undefined };
      return comboToRoute(alias, matches[0] as JsonRecord);
    } catch {
      return { alias, members: undefined };
    }
  }

  return {
    resolveRoute,
    close(): void {
      if (closed) return;
      closed = true;
      unregister();
    },
  };
}
