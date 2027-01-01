// /v1/router/* management handlers (free-model-router 6.1; ADR-045, ADR-018).
// Reads are read scope and never carry a key value, key id or the router
// token. Changes are local scope (the route table); attaching a key or
// account, giving consent and rotating the token also need a human principal.
import { requireHumanPrincipal } from '../accounts/index.ts';
import { consentDigestFor, openaiEnvSnippet, opencodeProviderSnippet, opendesignSnippet, ROUTER_SOURCES, utcDay, type OAuthResult, type OpenRouterOAuth, type RouterService, type SourceView } from '../router/index.ts';
import type { RouterSourcePatch, RouterSourceRow, RouterUsageRow } from '../store/index.ts';
import type { Principal } from './types.ts';

export interface RouterEndpointState {
  running: boolean;
  /** Why the router is not running; null when it is. */
  reason: string | null;
  baseUrl: string;
  port: number;
  token(): string | null;
  rotateToken(): string | null;
}

export interface RouterApiDeps {
  service: RouterService;
  store: {
    listRouterSources(): RouterSourceRow[];
    upsertRouterSource(id: string, patch: RouterSourcePatch): RouterSourceRow;
    listRouterUsage(day: string): RouterUsageRow[];
    getVaultKey(id: string): { provider: string } | null;
  };
  endpoint(): RouterEndpointState;
  snapshotDate: string;
  now: () => number;
  /** OpenRouter PKCE sign-in (6.3); absent ⇒ start answers 501. */
  oauth?: OpenRouterOAuth;
  /** Why a key cannot be saved right now (vault locked or unavailable), or null. */
  vaultBlocked?: () => string | null;
  /** Called after a source change (8.4: worker candidates follow usable sources). */
  onSourcesChanged?: () => void;
}

export interface RouterApiRequest {
  method: string;
  /** Path segments after `/v1/router/`, already URI-decoded. */
  segments: string[];
  body: Record<string, unknown> | null;
  principal: Principal | undefined;
  /** `http://localhost:<controller port>/v1/router/oauth/callback`, set by the API server. */
  callbackUrl?: string;
}

export interface RouterApiResponse { status: number; body: unknown }
export interface RouterApiSeam {
  handle(req: RouterApiRequest): Promise<RouterApiResponse>;
  /** Browser redirect back from OpenRouter; admitted by the one-time state only. */
  oauthCallback(state: string, code: string): Promise<OAuthResult>;
}

const bad = (message: string): RouterApiResponse => ({ status: 400, body: { error: { code: 'bad-request', message } } });
const notFound = (message: string): RouterApiResponse => ({ status: 404, body: { error: { code: 'not-found', message } } });

function isHuman(principal: Principal | undefined): boolean {
  try {
    requireHumanPrincipal(principal);
    return true;
  } catch {
    return false;
  }
}

const forbidden = (what: string): RouterApiResponse => ({ status: 403, body: { error: { code: 'human-required', message: `${what} needs a person at this computer (CLI, TUI or web app), not a remote or automated session.` } } });

export function maskRouterToken(token: string): string {
  return token.length <= 16 ? '••••' : `••••${token.slice(-4)}`;
}

function sourceJson(v: SourceView): Record<string, unknown> {
  const s = v.source;
  return {
    id: s.id, label: s.label, tier: s.tier, auth: s.auth,
    enabled: v.enabled, connected: v.connected, status: v.status,
    consentNeeded: v.consentNeeded, consented: v.consented, consentReasons: v.consentReasons,
    terms: s.terms, warning: s.warning ?? null,
    limitsNote: s.limits.note, verifiedOn: s.limits.verifiedOn,
    limits: { rpd: s.limits.rpd ?? null, tpd: s.limits.tpd ?? null },
    usageToday: v.usageToday, priority: v.priority, coolingUntil: v.coolingUntil, lockReason: v.lockReason,
    modelCount: v.modelCount, signupUrl: s.signupUrl, keyUrl: s.keyUrl, docsUrl: s.docsUrl,
  };
}

/** Client configs with a placeholder: the real token is never embedded in a snippet. */
function clientSnippets(baseUrl: string): Array<{ id: string; label: string; code: string }> {
  const ep = { baseUrl, token: '<router-token>' };
  return [
    { id: 'opencode', label: 'OpenCode (opencode.json)', code: opencodeProviderSnippet(ep) },
    { id: 'env-posix', label: 'Any OpenAI client (macOS, Linux)', code: openaiEnvSnippet(ep, 'posix') },
    { id: 'env-powershell', label: 'Any OpenAI client (Windows PowerShell)', code: openaiEnvSnippet(ep, 'powershell') },
    { id: 'opendesign', label: 'OpenDesign', code: opendesignSnippet(ep) },
  ];
}

export function createRouterApi(deps: RouterApiDeps): RouterApiSeam {
  const known = new Set(ROUTER_SOURCES.map((s) => s.id));

  async function sources(): Promise<RouterApiResponse> {
    const views = await deps.service.describeSources();
    const manual = views.some((v) => v.priority !== null);
    return { status: 200, body: { mode: manual ? 'manual' : 'auto', sources: views.map(sourceJson), snapshotDate: deps.snapshotDate } };
  }

  async function models(): Promise<RouterApiResponse> {
    if (!deps.endpoint().running) return { status: 503, body: { error: { code: 'service-unavailable', message: 'The free router is not running.' } } };
    const { data } = await deps.service.listModels();
    const models = data.map((m) => {
      const slash = m.id.indexOf('/');
      const provider = slash < 0 ? 'devweft' : m.id.slice(0, slash);
      const model = slash < 0 ? m.id : m.id.slice(slash + 1);
      return { provider, model };
    });
    return { status: 200, body: { models } };
  }

  function patchSource(id: string, body: Record<string, unknown>, principal: Principal | undefined): RouterApiResponse {
    const patch: RouterSourcePatch = {};
    if ('enabled' in body) {
      if (typeof body.enabled !== 'boolean') return bad('enabled must be true or false');
      patch.enabled = body.enabled;
    }
    if ('priority' in body) {
      const p = body.priority;
      if (p !== null && (typeof p !== 'number' || !Number.isInteger(p) || p < 0 || p > 999)) return bad('priority must be a whole number from 0 to 999, or null');
      patch.priority = p;
    }
    for (const field of ['keyId', 'accountId'] as const) {
      if (!(field in body)) continue;
      if (!isHuman(principal)) return forbidden('Connecting a key or account');
      const value = body[field];
      if (value !== null && (typeof value !== 'string' || value.trim() === '' || value.length > 200)) return bad(`${field} must be a non-empty string or null`);
      if (field === 'accountId' && typeof value === 'string' && !/^[A-Za-z0-9_-]{1,64}$/.test(value)) return bad('accountId may use only letters, digits, - and _');
      if (field === 'keyId' && typeof value === 'string') {
        const key = deps.store.getVaultKey(value);
        if (key === null) return bad(`No key "${value}" in the vault. Add it first.`);
        // A key saved for another provider can never work here (owner linked the OpenRouter key to every source, 2026-12-25).
        if (key.provider !== id) return bad(`That key was saved for ${key.provider}. Add a ${id} key instead.`);
      }
      // Cloudflare's account id is 32 hex characters; anything else (often the API token) must not be stored as plain text.
      if (field === 'accountId' && id === 'cloudflare' && typeof value === 'string' && !/^[0-9a-f]{32}$/i.test(value)) return bad('Cloudflare account id is the 32-character id on your dashboard, not the API token.');
      patch[field] = value as string | null;
    }
    if ('consent' in body) {
      if (typeof body.consent !== 'boolean') return bad('consent must be true or false');
      if (!isHuman(principal)) return forbidden('Accepting terms');
      const source = ROUTER_SOURCES.find((s) => s.id === id);
      patch.consentedAt = body.consent ? deps.now() : null;
      patch.consentDigest = body.consent && source !== undefined ? consentDigestFor(source) : null;
    }
    if (Object.keys(patch).length === 0) return bad('Nothing to change: send enabled, priority, consent, keyId or accountId');
    deps.store.upsertRouterSource(id, patch);
    // A new key or account may fix an auth lock; let the next request try again.
    if ('keyId' in patch || 'accountId' in patch) deps.service.health.unlock(id);
    deps.onSourcesChanged?.();
    return { status: 200, body: { ok: true } };
  }

  function setOrder(body: Record<string, unknown>): RouterApiResponse {
    if (body.mode === 'auto') {
      for (const row of deps.store.listRouterSources()) if (row.priority !== null) deps.store.upsertRouterSource(row.id, { priority: null });
      return { status: 200, body: { ok: true, mode: 'auto' } };
    }
    if (body.mode !== 'manual') return bad('mode must be "auto" or "manual"');
    const order = body.order;
    if (!Array.isArray(order) || order.length === 0 || order.some((id) => typeof id !== 'string' || !known.has(id))) return bad('order must list known source ids');
    if (new Set(order).size !== order.length) return bad('order lists a source twice');
    // Listed sources take 0..n-1; sources left out go after them in catalogue order.
    const rest = ROUTER_SOURCES.map((s) => s.id).filter((id) => !order.includes(id));
    [...(order as string[]), ...rest].forEach((id, i) => deps.store.upsertRouterSource(id, { priority: i }));
    return { status: 200, body: { ok: true, mode: 'manual' } };
  }

  function endpoint(principal: Principal | undefined, reveal: boolean): RouterApiResponse {
    const ep = deps.endpoint();
    const token = ep.running ? ep.token() : null;
    const body: Record<string, unknown> = {
      running: ep.running, reason: ep.reason, baseUrl: ep.baseUrl, port: ep.port,
      tokenMasked: token === null ? null : maskRouterToken(token),
      snippets: clientSnippets(ep.baseUrl),
    };
    if (reveal) {
      if (!isHuman(principal)) return forbidden('Showing the router token');
      body.token = token;
    }
    return { status: 200, body };
  }

  return {
    async oauthCallback(state, code) {
      if (deps.oauth === undefined) return { ok: false, reason: 'OpenRouter sign-in is not available in this build.' };
      return deps.oauth.complete(state, code);
    },

    async handle({ method, segments, body, principal, callbackUrl }): Promise<RouterApiResponse> {
      const [head, id, extra] = segments;
      if (extra !== undefined) return notFound('Unknown router path');
      const needId = (): RouterApiResponse | null => (id !== undefined && known.has(id) ? null : notFound(`Unknown source "${id ?? ''}"`));
      if (head === 'sources' && id === undefined && method === 'GET') return sources();
      if (head === 'sources' && method === 'GET') {
        const missing = needId();
        if (missing) return missing;
        const view = (await deps.service.describeSources()).find((v) => v.source.id === id);
        return view ? { status: 200, body: sourceJson(view) } : notFound(`Unknown source "${id}"`);
      }
      if (head === 'sources' && method === 'PUT') return needId() ?? patchSource(id as string, body ?? {}, principal);
      if (head === 'order' && id === undefined && method === 'PUT') return setOrder(body ?? {});
      if (head === 'test' && method === 'POST') return needId() ?? { status: 200, body: await deps.service.testSource(id as string) };
      if (head === 'explain' && id === undefined && method === 'GET') return { status: 200, body: await deps.service.explain() };
      if (head === 'usage' && id === undefined && method === 'GET') {
        const day = utcDay(deps.now());
        return { status: 200, body: { day, usage: deps.store.listRouterUsage(day) } };
      }
      if (head === 'oauth' && id === 'start' && method === 'POST') {
        if (!isHuman(principal)) return forbidden('Signing in to OpenRouter');
        if (deps.oauth === undefined || callbackUrl === undefined) return { status: 501, body: { error: { code: 'not-implemented', message: 'OpenRouter sign-in is not available here. Paste a key instead.' } } };
        // Check before sending the person to OpenRouter: a locked vault would lose the key.
        const blocked = deps.vaultBlocked?.() ?? null;
        if (blocked !== null) return { status: 409, body: { error: { code: 'vault-locked', message: blocked } } };
        return { status: 200, body: deps.oauth.start(callbackUrl) };
      }
      if (head === 'endpoint' && id === undefined && method === 'GET') return endpoint(principal, false);
      if (head === 'endpoint' && id === 'token' && method === 'GET') return endpoint(principal, true);
      if (head === 'endpoint' && id === 'rotate' && method === 'POST') {
        if (!isHuman(principal)) return forbidden('Rotating the router token');
        const fresh = deps.endpoint().rotateToken();
        return fresh === null ? { status: 409, body: { error: { code: 'router-off', message: 'The router is not running.' } } } : endpoint(principal, true);
      }
      if (head === 'models' && id === undefined && method === 'GET') return models();
      return notFound('Unknown router path');
    },
  };
}
