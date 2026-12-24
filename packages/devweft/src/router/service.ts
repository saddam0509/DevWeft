// Free-model router service (free-model-router 5.1; ADR-045). Wires the pure
// modules to the store, the vault and fetch. One request: build candidates
// (enabled, connected, consented, within today's limits, not cooling, free,
// fits the need), order them, try each until one answers. Failover happens
// only before the first answer byte (sse.ts buffers until then).
import type { RouterSourceRow, RouterUsageRow } from '../store/index.ts';
import { classifyUpstream } from './classify.ts';
import { consentNeeded, consentReasons, consentValid, termsDigest } from './consent.ts';
import { createHealthTracker, type HealthTracker } from './health.ts';
import { normaliseModels } from './models.ts';
import { orderCandidates } from './rank.ts';
import { parseRateLimit } from './ratelimit.ts';
import { relayStream } from './sse.ts';
import { ROUTER_SOURCES } from './sources.ts';
import { headroomShare, utcDay, withinLimits } from './usage.ts';
import type { Candidate, ModelSignals, Outcome, RankResult, RouterModel, RouterSource } from './types.ts';

export const ROUTE_AUTO = 'devweft/auto';
export const ROUTE_CODING = 'devweft/coding';
const MODEL_TTL_MS = 10 * 60_000;
const ERROR_BODY_CAP = 64 * 1024;
const MODELS_BODY_CAP = 4 * 1024 * 1024;
const ANSWER_BODY_CAP = 16 * 1024 * 1024;
const BODY_TIMEOUT_MS = 5 * 60_000;

export interface RouterStorePort {
  listRouterSources(): RouterSourceRow[];
  addRouterUsage(source: string, day: string, tokens: number): RouterUsageRow;
  listRouterUsage(day: string): RouterUsageRow[];
}

export interface RouterServiceDeps {
  store: RouterStorePort;
  /** Vault read by key id; null when the key is gone. Never logged. */
  getSecret: (keyId: string) => string | null;
  fetch: typeof fetch;
  now: () => number;
  version: string;
  sources?: readonly RouterSource[];
  signals?: (model: string) => ModelSignals;
  /** Upstream answer-headers timeout. */
  timeoutMs?: number;
  /** Same for local servers: a cold CPU model load, or a non-streamed answer, sends headers late. */
  localTimeoutMs?: number;
}

/** Response writer the HTTP layer provides; `start` is called exactly once. */
export interface RouteSink {
  start(status: number, headers: Record<string, string>): void;
  write(chunk: string): void;
  end(): void;
}

export interface TriedCandidate extends Candidate {
  outcome: Outcome | 'stream-failed';
}

export interface RouteSummary {
  status: number;
  route: Candidate | null;
  tried: TriedCandidate[];
}

export type SourceStatus = 'ready' | 'off' | 'needs-key' | 'needs-consent' | 'cooling' | 'locked' | 'unreachable';

export interface SourceView {
  source: RouterSource;
  enabled: boolean;
  connected: boolean;
  status: SourceStatus;
  consentNeeded: boolean;
  consented: boolean;
  consentReasons: string[];
  priority: number | null;
  usageToday: { requests: number; tokens: number };
  coolingUntil: number | null;
  lockReason: string | null;
  modelCount: number | null;
}

export interface RouterService {
  /** `noTraining`: only sources that never train on prompts (a worker whose project has no training consent). */
  route(body: Record<string, unknown>, sink: RouteSink, signal?: AbortSignal, options?: { noTraining?: boolean }): Promise<RouteSummary>;
  /** OpenAI `/v1/models` body for the usable candidates plus the two route aliases. */
  listModels(): Promise<{ object: 'list'; data: Array<{ id: string; object: 'model'; owned_by: string }> }>;
  describeSources(): Promise<SourceView[]>;
  explain(need?: { tools: boolean; minContext: number }): Promise<RankResult>;
  /** Re-fetch one source's models now; returns the model count or the classified failure. */
  testSource(id: string): Promise<{ ok: boolean; latencyMs: number; modelCount: number; outcome: Outcome }>;
  health: HealthTracker;
}

interface ModelCache {
  models: RouterModel[];
  fetchedAt: number;
  failed: Outcome | null;
}

export function createRouterService(deps: RouterServiceDeps): RouterService {
  const sources = deps.sources ?? ROUTER_SOURCES;
  const health = createHealthTracker({ now: deps.now });
  const cache = new Map<string, ModelCache>();
  const lastRemaining = new Map<string, number>();
  const signals = deps.signals ?? ((): ModelSignals => ({ accuracy: null, popularity: null }));
  const timeoutMs = deps.timeoutMs ?? 30_000;
  const localTimeoutMs = deps.localTimeoutMs ?? 300_000;

  function rows(): Map<string, RouterSourceRow> {
    return new Map(deps.store.listRouterSources().map((r) => [r.id, r]));
  }

  function secretFor(row: RouterSourceRow | undefined): string | null {
    if (row?.keyId === null || row?.keyId === undefined) return null;
    return deps.getSecret(row.keyId);
  }

  function isConnected(src: RouterSource, row: RouterSourceRow | undefined): boolean {
    if (src.auth === 'none') return true;
    if (secretFor(row) === null) return false;
    return src.auth !== 'account-and-token' || (row?.accountId ?? null) !== null;
  }

  function baseUrl(src: RouterSource, row: RouterSourceRow | undefined): string {
    // Only catalogue URLs are ever called; the account id is encoded into its one slot.
    return src.baseUrl.replace('{account_id}', encodeURIComponent(row?.accountId ?? ''));
  }

  function headers(src: RouterSource, row: RouterSourceRow | undefined): Record<string, string> {
    const h: Record<string, string> = {
      'content-type': 'application/json',
      'user-agent': `DevWeft/${deps.version}`,
      'x-title': 'DevWeft',
    };
    const key = secretFor(row);
    if (key !== null) h['authorization'] = `Bearer ${key}`;
    return h;
  }

  function consentOk(src: RouterSource, row: RouterSourceRow | undefined): boolean {
    const record = row?.consentDigest ? { sourceId: src.id, acceptedAt: String(row.consentedAt ?? ''), termsDigest: row.consentDigest } : null;
    return consentValid(record, src);
  }

  function usageToday(): Map<string, RouterUsageRow> {
    return new Map(deps.store.listRouterUsage(utcDay(deps.now())).map((u) => [u.source, u]));
  }

  async function models(src: RouterSource, row: RouterSourceRow | undefined, force = false): Promise<ModelCache> {
    const hit = cache.get(src.id);
    if (!force && hit !== undefined && deps.now() - hit.fetchedAt < MODEL_TTL_MS) return hit;
    if (src.modelsPath === null) {
      const entry = { models: normaliseModels(src, null), fetchedAt: deps.now(), failed: null };
      cache.set(src.id, entry);
      return entry;
    }
    let entry: ModelCache;
    try {
      const res = await deps.fetch(baseUrl(src, row) + src.modelsPath, { headers: headers(src, row), signal: AbortSignal.timeout(10_000) });
      if (res.ok) {
        entry = { models: normaliseModels(src, JSON.parse(await readLimited(res, MODELS_BODY_CAP)) as unknown), fetchedAt: deps.now(), failed: null };
      } else {
        const outcome = classifyUpstream(res.status, await readCapped(res));
        if (outcome === 'auth' || outcome === 'region') health.record({ source: src.id, model: '*' }, outcome, null);
        entry = { models: hit?.models ?? [], fetchedAt: deps.now(), failed: outcome };
      }
    } catch {
      entry = { models: hit?.models ?? [], fetchedAt: deps.now(), failed: 'network' };
    }
    health.clearDropped(src.id);
    cache.set(src.id, entry);
    return entry;
  }

  function manualOrder(byId: Map<string, RouterSourceRow>): string[] | null {
    const listed = [...byId.values()].filter((r) => r.priority !== null).sort((a, b) => (a.priority ?? 0) - (b.priority ?? 0) || a.id.localeCompare(b.id));
    return listed.length === 0 ? null : listed.map((r) => r.id);
  }

  async function candidates(): Promise<{ models: RouterModel[]; byId: Map<string, RouterSourceRow> }> {
    const byId = rows();
    const usage = usageToday();
    const out: RouterModel[] = [];
    for (const src of sources) {
      const row = byId.get(src.id);
      if (!(row?.enabled ?? src.defaultEnabled)) continue;
      if (!isConnected(src, row) || !consentOk(src, row)) continue;
      const u = usage.get(src.id);
      if (!withinLimits({ requests: u?.requests ?? 0, tokens: u?.tokens ?? 0 }, src.limits)) continue;
      const list = await models(src, row);
      for (const m of list.models) if (!health.isDropped({ source: src.id, model: m.id })) out.push(m);
    }
    return { models: out, byId };
  }

  function headroom(src: RouterSource, usage: Map<string, RouterUsageRow>): number | null {
    const u = usage.get(src.id);
    const fromUsage = headroomShare({ requests: u?.requests ?? 0, tokens: u?.tokens ?? 0 }, src.limits);
    const reported = lastRemaining.get(src.id);
    return reported !== undefined ? Math.min(reported, fromUsage ?? 1) : fromUsage;
  }

  async function order(need: { tools: boolean; minContext: number }): Promise<{ result: RankResult; byId: Map<string, RouterSourceRow> }> {
    const { models: list, byId } = await candidates();
    const usage = usageToday();
    const bySource = new Map(sources.map((s) => [s.id, s]));
    const result = orderCandidates({
      candidates: list,
      manualOrder: manualOrder(byId),
      health: (c) => {
        const h = health.get(c);
        // A source lock is recorded on the source's '*' row by the model-list probe.
        return { ...h, locked: h.locked ?? health.get({ source: c.source, model: '*' }).locked };
      },
      headroom: (s) => { const src = bySource.get(s); return src === undefined ? null : headroom(src, usage); },
      signals,
      need,
      now: deps.now(),
      catalogueOrder: sources.map((s) => s.id),
      localSources: new Set(sources.filter((s) => s.tier === 'local').map((s) => s.id)),
    });
    return { result, byId };
  }

  async function tryCandidate(
    c: Candidate, src: RouterSource, row: RouterSourceRow | undefined, body: Record<string, unknown>, sink: RouteSink, signal?: AbortSignal,
  ): Promise<{ outcome: Outcome | 'stream-failed'; delivered: boolean; upstreamError?: { status: number; text: string } }> {
    const started = deps.now();
    const stream = body['stream'] === true;
    let res: Response;
    // timeoutMs bounds the wait for answer headers only; a long answer keeps flowing.
    const upstream = new AbortController();
    let timer = setTimeout(() => upstream.abort(), src.tier === 'local' ? localTimeoutMs : timeoutMs);
    try {
      res = await deps.fetch(baseUrl(src, row) + src.chatPath, {
        method: 'POST',
        headers: headers(src, row),
        body: JSON.stringify({ ...body, model: c.model }),
        signal: signal ? AbortSignal.any([signal, upstream.signal]) : upstream.signal,
      });
    } catch {
      clearTimeout(timer);
      health.record(c, 'network', null);
      return { outcome: 'network', delivered: false };
    }
    clearTimeout(timer);
    const rl = parseRateLimit(res.headers, deps.now());
    if (rl.remaining !== undefined && rl.limit !== undefined && rl.limit > 0) lastRemaining.set(src.id, Math.max(0, rl.remaining / rl.limit));
    if (!res.ok) {
      const text = await readCapped(res);
      const outcome = classifyUpstream(res.status, text, rl);
      health.record(c, outcome, null, rl);
      return { outcome, delivered: false, upstreamError: { status: res.status, text } };
    }
    const routeHeaders = { 'x-devweft-route': `${c.source}/${c.model}` };
    if (!stream || res.body === null) {
      let text: string;
      timer = setTimeout(() => upstream.abort(), BODY_TIMEOUT_MS);
      try {
        text = await readLimited(res, ANSWER_BODY_CAP, true);
      } catch {
        health.record(c, 'network', null);
        return { outcome: 'network', delivered: false };
      } finally {
        clearTimeout(timer);
      }
      health.record(c, 'ok', deps.now() - started, rl);
      deps.store.addRouterUsage(src.id, utcDay(deps.now()), totalTokens(text));
      sink.start(200, { 'content-type': 'application/json', ...routeHeaders });
      sink.write(text);
      sink.end();
      return { outcome: 'ok', delivered: true };
    }
    let opened = false;
    const relay = await relayStream(res.body, (chunk) => {
      if (!opened) {
        opened = true;
        sink.start(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', ...routeHeaders });
      }
      sink.write(chunk);
    }, signal ? { signal } : undefined);
    if (!opened) {
      // Nothing reached the client: safe to fail over.
      health.record(c, 'server', null);
      return { outcome: 'stream-failed', delivered: false };
    }
    sink.end();
    const tokens = (relay.usage?.promptTokens ?? 0) + (relay.usage?.completionTokens ?? 0);
    health.record(c, relay.completed ? 'ok' : 'network', relay.completed ? deps.now() - started : null);
    deps.store.addRouterUsage(src.id, utcDay(deps.now()), tokens);
    return { outcome: relay.completed ? 'ok' : 'stream-failed', delivered: true };
  }

  return {
    health,

    async route(body, sink, signal, options) {
      const need = requestNeed(body);
      const { result, byId } = await order(need);
      const bySource = new Map(sources.map((s) => [s.id, s]));
      const ordered: Candidate[] = result.ordered.map((r) => ({ source: r.source, model: r.model }));
      const pinned = pinnedCandidate(body['model'], bySource);
      if (pinned !== null) {
        const i = ordered.findIndex((c) => c.source === pinned.source && c.model === pinned.model);
        if (i > 0) ordered.unshift(...ordered.splice(i, 1));
      }
      if (options?.noTraining === true) {
        const keep = ordered.filter((c) => bySource.get(c.source)?.dataUse === 'no-training');
        ordered.splice(0, ordered.length, ...keep);
      }
      const tried: TriedCandidate[] = [];
      for (const c of ordered) {
        if (signal?.aborted) break;
        const src = bySource.get(c.source);
        if (src === undefined) continue;
        const attempt = await tryCandidate(c, src, byId.get(c.source), body, sink, signal);
        tried.push({ ...c, outcome: attempt.outcome });
        if (attempt.delivered) return { status: 200, route: c, tried };
        if (attempt.outcome === 'bad-request' && attempt.upstreamError !== undefined) {
          // The request itself is wrong: another source would refuse it too.
          sink.start(attempt.upstreamError.status, { 'content-type': 'application/json', 'x-devweft-route': `${c.source}/${c.model}` });
          sink.write(JSON.stringify({ error: { message: upstreamMessage(attempt.upstreamError.text), type: 'upstream_error' } }));
          sink.end();
          return { status: attempt.upstreamError.status, route: c, tried };
        }
      }
      if (signal?.aborted) return { status: 499, route: null, tried };
      const message = tried.length === 0
        ? options?.noTraining === true
          ? 'No source that never trains on prompts is available. Connect one (for example a local model server), or allow training for this project.'
          : 'No free model is available: connect a source or accept its terms in DevWeft (Connections › Free router).'
        : 'Every free source failed for this request.';
      sink.start(503, { 'content-type': 'application/json' });
      sink.write(JSON.stringify({ error: { message, type: 'router_exhausted', tried } }));
      sink.end();
      return { status: 503, route: null, tried };
    },

    async listModels() {
      const { models: list } = await candidates();
      const data = [ROUTE_AUTO, ROUTE_CODING].map((id) => ({ id, object: 'model' as const, owned_by: 'devweft' }));
      for (const m of list) data.push({ id: `${m.source}/${m.id}`, object: 'model', owned_by: m.source });
      return { object: 'list', data };
    },

    async describeSources() {
      const byId = rows();
      const usage = usageToday();
      const out: SourceView[] = [];
      for (const src of sources) {
        const row = byId.get(src.id);
        const enabled = row?.enabled ?? src.defaultEnabled;
        const connected = isConnected(src, row);
        const needed = consentNeeded(src);
        const consented = consentOk(src, row);
        const lockReason = health.get({ source: src.id, model: '*' }).locked;
        const hit = cache.get(src.id) ?? null;
        const coolingUntils = (hit?.models ?? []).map((m) => health.get({ source: src.id, model: m.id }).coolingUntil);
        const allCooling = coolingUntils.length > 0 && coolingUntils.every((t) => t !== null && t > deps.now());
        const coolingUntil = allCooling ? Math.min(...(coolingUntils as number[])) : null;
        let status: SourceStatus = 'ready';
        if (!enabled) status = 'off';
        else if (!connected) status = 'needs-key';
        else if (needed && !consented) status = 'needs-consent';
        else if (lockReason !== null) status = 'locked';
        else if (hit?.failed === 'network') status = 'unreachable';
        else if (allCooling) status = 'cooling';
        const u = usage.get(src.id);
        out.push({
          source: src, enabled, connected, status, consentNeeded: needed, consented, consentReasons: consentReasons(src),
          priority: row?.priority ?? null, usageToday: { requests: u?.requests ?? 0, tokens: u?.tokens ?? 0 },
          coolingUntil, lockReason, modelCount: hit === null || hit.failed !== null ? null : hit.models.length,
        });
      }
      return out;
    },

    async explain(need = { tools: false, minContext: 0 }) {
      return (await order(need)).result;
    },

    async testSource(id) {
      const src = sources.find((s) => s.id === id);
      if (src === undefined) throw new Error(`unknown router source "${id}"`);
      const row = rows().get(id);
      const started = deps.now();
      health.unlock(id);
      const entry = await models(src, row, true);
      return { ok: entry.failed === null, latencyMs: deps.now() - started, modelCount: entry.models.length, outcome: entry.failed ?? 'ok' };
    },
  };
}

/** Digest a person accepts for a source (stored by the consent route). */
export function consentDigestFor(src: RouterSource): string {
  return termsDigest(src);
}

export function requestNeed(body: Record<string, unknown>): { tools: boolean; minContext: number } {
  const tools = Array.isArray(body['tools']) && body['tools'].length > 0;
  // shortcut: ~3 characters per token over the JSON messages; replace with a tokenizer only if routing misfits show up.
  const minContext = Math.ceil(JSON.stringify(body['messages'] ?? []).length / 3);
  return { tools, minContext };
}

function pinnedCandidate(model: unknown, bySource: Map<string, RouterSource>): Candidate | null {
  if (typeof model !== 'string' || model === ROUTE_AUTO || model === ROUTE_CODING) return null;
  const slash = model.indexOf('/');
  if (slash <= 0) return null;
  const source = model.slice(0, slash);
  return bySource.has(source) ? { source, model: model.slice(slash + 1) } : null;
}

function totalTokens(text: string): number {
  try {
    const usage = (JSON.parse(text) as { usage?: { total_tokens?: unknown } }).usage;
    return typeof usage?.total_tokens === 'number' ? usage.total_tokens : 0;
  } catch {
    return 0;
  }
}

/** Only the upstream `error.message`, capped: never a raw upstream body. */
function upstreamMessage(text: string): string {
  try {
    const parsed = JSON.parse(text) as { error?: { message?: unknown } | string; message?: unknown };
    const raw = typeof parsed.error === 'string' ? parsed.error : (parsed.error?.message ?? parsed.message);
    if (typeof raw === 'string' && raw.trim() !== '') return raw.slice(0, 500);
  } catch { /* not JSON */ }
  return 'The model provider refused this request.';
}

/** Read at most `cap` bytes; past it either truncate (errors) or throw (answers). */
async function readLimited(res: Response, cap: number, strict = false): Promise<string> {
  if (res.body === null) return '';
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > cap) {
      await reader.cancel().catch(() => {});
      if (strict) throw new Error('upstream body too large');
      chunks.push(value.subarray(0, value.byteLength - (size - cap)));
      break;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString('utf8');
}

async function readCapped(res: Response): Promise<string> {
  try {
    return await readLimited(res, ERROR_BODY_CAP);
  } catch {
    return '';
  }
}
