// Provider connection test (M9-03, ADR-041 decision 5; ADR-021; DW-005,
// DW-022): exactly one minimal list-models call per explicit user action,
// key from the vault seam or the environment, 10 s timeout. Response
// content is discarded after the status/shape check — never stored,
// logged or returned. This is the ONLY network-making path in discovery.

import { createLoopbackHttpProbe, isLoopbackProbeUrl, parseOpenAiModelIds, parseOllamaModels, KNOWN_ENV_KEYS } from './detect.ts';
import { createOutboundProbe } from './outbound-probe.ts';
import type { OutboundProbe } from './outbound-probe.ts';
import type { ConnectionTestResult, DiscoveryPorts, HttpProbe, HttpProbeResult } from './types.ts';

/** Connection-test call timeout (ms). */
export const TEST_TIMEOUT_MS = 10_000;

/** Provider id → env var holding its key (vault seam wins when present). */
export const PROVIDER_ENV_VARS: Readonly<Record<string, string>> = {
  openai: 'OPENAI_API_KEY',
  anthropic: 'ANTHROPIC_API_KEY',
  google: 'GEMINI_API_KEY',
  gemini: 'GEMINI_API_KEY',
  openrouter: 'OPENROUTER_API_KEY',
  groq: 'GROQ_API_KEY',
  mistral: 'MISTRAL_API_KEY',
  deepseek: 'DEEPSEEK_API_KEY',
  xai: 'XAI_API_KEY',
  cohere: 'COHERE_API_KEY',
  together: 'TOGETHER_API_KEY',
  fireworks: 'FIREWORKS_API_KEY',
  perplexity: 'PERPLEXITY_API_KEY',
};

/**
 * OpenAI-compatible base URLs for the documented hosted providers. Used only
 * because the user explicitly pressed "Test connection" (ADR-041 decision 5).
 * Anthropic/Google native APIs are not OpenAI-compatible; their documented
 * OpenAI-compatible surfaces are listed (Anthropic compat endpoint). Unknown
 * providers resolve to no endpoint and make no call.
 */
export const PROVIDER_BASE_URLS: Readonly<Record<string, string>> = {
  openai: 'https://api.openai.com/v1',
  anthropic: 'https://api.anthropic.com/v1',
  google: 'https://generativelanguage.googleapis.com/v1beta/openai',
  gemini: 'https://generativelanguage.googleapis.com/v1beta/openai',
  openrouter: 'https://openrouter.ai/api/v1',
  groq: 'https://api.groq.com/openai/v1',
  mistral: 'https://api.mistral.ai/v1',
  deepseek: 'https://api.deepseek.com/v1',
  xai: 'https://api.x.ai/v1',
  cohere: 'https://api.cohere.com/compatibility/v1',
  together: 'https://api.together.xyz/v1',
  fireworks: 'https://api.fireworks.ai/inference/v1',
  perplexity: 'https://api.perplexity.ai',
};

/**
 * Vault seam input: resolve a stored key id to its secret. The vault itself
 * is M9-01; until it exists the serve wiring passes no resolver and keys
 * come from the environment only. Secrets are handled in-memory and never
 * logged, stored or returned.
 */
export type KeyResolver = (keyId: string) => Promise<string | null> | string | null;

/**
 * A registered provider record's test-relevant slice (R-U02b, design §5):
 * the stored base URL is probed only on this explicit test, and the bound
 * vault key id travels with it — a cleared binding (null after a baseUrl
 * change) means no key is resolved or sent.
 */
export interface RegisteredTestEndpoint {
  baseUrl: string;
  kind: 'known' | 'custom' | 'local' | string;
  keyId: string | null;
}

export interface ConnectionTesterOptions {
  /** Vault seam (M9-01); absent ⇒ environment only. */
  resolveKey?: KeyResolver;
  /**
   * Resolve a provider id to its registered record (R-U02b). A truthy
   * result wins over the catalogue/port resolution below, and suppresses
   * the `PROVIDER_ENV_VARS` fallback for custom ids.
   */
  registeredEndpoint?: (providerId: string) => RegisteredTestEndpoint | null;
  /** Outbound probe seam (R-U02b); defaults to the production outbound probe. */
  outboundProbe?: OutboundProbe;
  /** HTTP probe seam; defaults to the loopback probe for local endpoints. */
  httpProbe?: HttpProbe;
  /** Environment for fallback keys (controller environment). */
  env: Readonly<Record<string, string | undefined>>;
  /** Configured gateway base URL (loopback-validated by config), if any. */
  gatewayBaseUrl?: string | null;
  /** Discovery ports for loopback gateway/local-server ids. */
  ports: DiscoveryPorts;
  /**
   * CORRECTION 1: gateway/local-server endpoints discovered from OpenCode's
   * config; they take precedence over the configured ports (the instance
   * the user actually configured wins). Loopback-only, normalized bases.
   */
  discoveredEndpoints?: { omniroute?: string | undefined; magpie?: string | undefined; ollama?: string | undefined; lmstudio?: string | undefined };
  now?: () => number;
}

export interface ConnectionTestInput {
  providerId: string;
  model?: string | undefined;
  keyId?: string | undefined;
}

export interface ConnectionTester {
  test(input: ConnectionTestInput): Promise<ConnectionTestResult>;
}

interface ResolvedEndpoint {
  base: string;
  /** Model-list path relative to base (`/v1/models` or `/api/tags`). */
  path: string;
  kind: 'gateway' | 'ollama' | 'provider';
  /** Reached through the configured gateway because the id has no endpoint of its own. */
  viaGateway?: boolean;
}

/** Resolve the endpoint for a provider id (loopback ids first). */
export function resolveTestEndpoint(
  providerId: string,
  opts: {
    ports: DiscoveryPorts;
    gatewayBaseUrl?: string | null;
    discoveredEndpoints?: { omniroute?: string | undefined; magpie?: string | undefined; ollama?: string | undefined; lmstudio?: string | undefined } | undefined;
  },
): ResolvedEndpoint | null {
  const id = providerId.trim().toLowerCase();
  const discovered = opts.discoveredEndpoints;
  if (id === 'omniroute') {
    const base = discovered?.omniroute ?? `http://127.0.0.1:${opts.ports.omniroute}`;
    return { base, path: '/v1/models', kind: 'gateway' };
  }
  if (id === 'magpie') {
    const base = discovered?.magpie ?? `http://127.0.0.1:${opts.ports.magpie}`;
    return { base, path: '/v1/models', kind: 'gateway' };
  }
  if (id === 'ollama') {
    const base = discovered?.ollama ?? `http://127.0.0.1:${opts.ports.ollama}`;
    return { base, path: '/api/tags', kind: 'ollama' };
  }
  if (id === 'lmstudio') {
    const base = discovered?.lmstudio ?? `http://127.0.0.1:${opts.ports.lmstudio}`;
    return { base, path: '/v1/models', kind: 'gateway' };
  }
  const hosted = PROVIDER_BASE_URLS[id];
  if (hosted) return { base: hosted, path: '/models', kind: 'provider' };
  const gw = opts.gatewayBaseUrl?.trim();
  if (gw && isLoopbackProbeUrl(gw)) {
    return { base: gw.replace(/\/$/, ''), path: gw.endsWith('/v1') ? '/models' : '/v1/models', kind: 'gateway', viaGateway: true };
  }
  return null;
}

/** Create the one-call connection tester (ADR-041 decision 5). */
export function createConnectionTester(options: ConnectionTesterOptions): ConnectionTester {
  const now = options.now ?? Date.now;
  const loopbackProbe = createLoopbackHttpProbe();
  const outbound = options.outboundProbe ?? createOutboundProbe();

  /**
   * Key resolution (R-U02b): a registered record's bound key (vault seam)
   * is the only key for a custom id — no env fallback (design §5). For
   * catalogue ids the historical order stands: explicit keyId → vault,
   * then `PROVIDER_ENV_VARS` environment fallback.
   */
  async function resolveSecret(
    providerId: string,
    keyId: string | undefined,
    registered: RegisteredTestEndpoint | null,
  ): Promise<string | null> {
    if (registered !== null) {
      if (registered.kind === 'custom') {
        if (registered.keyId && options.resolveKey) {
          const secret = await options.resolveKey(registered.keyId);
          return typeof secret === 'string' && secret.length > 0 ? secret : null;
        }
        return null;
      }
      if (registered.keyId && options.resolveKey) {
        const secret = await options.resolveKey(registered.keyId);
        if (typeof secret === 'string' && secret.length > 0) return secret;
      }
    } else if (keyId && options.resolveKey) {
      const secret = await options.resolveKey(keyId);
      if (typeof secret === 'string' && secret.length > 0) return secret;
    }
    if (registered === null) {
      const variable = PROVIDER_ENV_VARS[providerId.trim().toLowerCase()];
      if (variable) {
        const v = options.env[variable];
        if (typeof v === 'string' && v.length > 0) return v;
      }
    }
    return null;
  }

  return {
    async test(input) {
      const checkedAt = new Date(now()).toISOString();
      const providerId = input.providerId;
      // R-U02b: a registered record's stored base URL wins over the
      // catalogue/port map, and is contacted only here — on this explicit
      // test. custom/known go through the outbound probe (or the injected
      // seam in tests); local goes through the loopback probe.
      const registered = options.registeredEndpoint?.(providerId) ?? null;
      // A base URL already ending in `/v1` takes `/models`; otherwise the
      // OpenAI-compatible `/v1/models` suffix is appended.
      const registeredBase = registered !== null ? registered.baseUrl.replace(/\/$/, '') : null;
      const endpoint: ResolvedEndpoint | null = registered !== null
        ? {
            base: registeredBase as string,
            path: /(^|\/)v1$/.test(registeredBase as string) ? '/models' : '/v1/models',
            kind: registered.kind === 'local' ? 'gateway' : 'provider',
          }
        : resolveTestEndpoint(providerId, {
            ports: options.ports,
            gatewayBaseUrl: options.gatewayBaseUrl ?? null,
            discoveredEndpoints: options.discoveredEndpoints,
          });
      if (!endpoint) {
        return {
          ok: false,
          latencyMs: null,
          detail: `Unknown provider "${providerId}". No connection was attempted.`,
          checkedAt,
        };
      }
      const secret = await resolveSecret(providerId, input.keyId, registered);
      const headers: Record<string, string> = secret ? { authorization: `Bearer ${secret}` } : {};
      const url = `${endpoint.base.replace(/\/$/, '')}${endpoint.path}`;
      const started = now();
      let res: HttpProbeResult | { status: 0; body: null; detail: string } | null;
      if (registered !== null) {
        res = registered.kind === 'local'
          ? await loopbackProbe.getJson(url, { timeoutMs: TEST_TIMEOUT_MS, headers })
          : await outbound.getJson(url, { timeoutMs: TEST_TIMEOUT_MS, headers, kind: registered.kind });
      } else {
        // Local endpoints go through the loopback probe (127.0.0.1 only);
        // hosted providers use the injected probe (production: fetch seam).
        const probe: HttpProbe = endpoint.kind === 'provider' && options.httpProbe ? options.httpProbe : isLoopbackProbeUrl(endpoint.base) ? loopbackProbe : (options.httpProbe ?? loopbackProbe);
        res = await probe.getJson(url, { timeoutMs: TEST_TIMEOUT_MS, headers });
      }
      const elapsed = Math.max(0, Math.round(now() - started));
      const result = (r: ConnectionTestResult): ConnectionTestResult => (endpoint.viaGateway === true ? { ...r, detail: `Via the gateway (${providerId} has no endpoint of its own): ${r.detail}` } : r);
      if (res !== null && res.status === 0 && 'detail' in res) {
        // Outbound policy refusal (design §5): the detail names the
        // address class only — never a key or response content.
        const detail = (res as { detail: string }).detail;
        return result({ ok: false, latencyMs: null, detail, checkedAt });
      }
      if (!res) {
        return result({ ok: false, latencyMs: null, detail: 'Could not reach the endpoint (connection refused or timed out).', checkedAt });
      }
      if (res.status === 401 || res.status === 403) {
        return result({ ok: false, latencyMs: elapsed, detail: 'The endpoint rejected the key (HTTP 401/403). Check the key and try again.', checkedAt });
      }
      if (res.status < 200 || res.status >= 300) {
        return result({ ok: false, latencyMs: elapsed, detail: `The endpoint answered HTTP ${res.status}.`, checkedAt });
      }
      const count = endpoint.kind === 'ollama'
        ? (parseOllamaModels(res.body)?.length ?? null)
        : parseOpenAiModelIds(res.body)?.length ?? null;
      if (count === null) {
        return result({ ok: false, latencyMs: elapsed, detail: 'The endpoint answered, but no model list could be read from the response.', checkedAt });
      }
      return result({
        ok: true,
        latencyMs: elapsed,
        detail: `Connected to ${providerId}; ${count} model${count === 1 ? '' : 's'} listed.`,
        checkedAt,
      });
    },
  };
}

/** Mask a provider display label for a test detail string (never the key). */
export function providerLabel(providerId: string): string {
  const known = KNOWN_ENV_KEYS.find((k) => k.provider === providerId.trim().toLowerCase());
  return known ? known.provider : providerId;
}
