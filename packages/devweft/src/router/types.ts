// Free-model router shared contracts (OpenSpec change free-model-router; ADR-045).
// Owned by the lead architect: workers import these types and never edit this file.

/** How a source authenticates. `upstream-key` = a local gateway's own key (OmniRoute, FreeLLMAPI, DSH). */
export type AuthKind = 'none' | 'bearer-key' | 'account-and-token' | 'oauth-pkce' | 'upstream-key';

/** builtin = hosted free provider; upstream = a gateway the person runs; low-trust = opt-in only; local = model server on this machine. */
export type SourceTier = 'builtin' | 'upstream' | 'low-trust' | 'local';

export type DataUse = 'no-training' | 'may-train' | 'logged' | 'unknown';

export type Restriction = 'adult-only' | 'no-eea-uk-ch' | 'non-commercial' | 'evaluation-only';

export interface SourceLimits {
  rpm?: number;
  rpd?: number;
  tpm?: number;
  tpd?: number;
  /** Plain-words summary shown to the person, e.g. "50 requests a day; 1,000 after a $10 top-up". */
  note: string;
  /** ISO date the limits were checked against the provider's own page; null = unverified. */
  verifiedOn: string | null;
}

export interface RouterSource {
  id: string;
  label: string;
  tier: SourceTier;
  auth: AuthKind;
  /** Base URL without a trailing slash; may contain `{account_id}` (Cloudflare). */
  baseUrl: string;
  /** Path appended to baseUrl for chat, usually `/chat/completions`. */
  chatPath: string;
  /** Path appended to baseUrl to list models; null when only `staticModels` apply. */
  modelsPath: string | null;
  signupUrl: string | null;
  keyUrl: string | null;
  limits: SourceLimits;
  dataUse: DataUse;
  restrictions: Restriction[];
  /** True only for kilo and local servers (owner decision 2026-12-24). */
  defaultEnabled: boolean;
  /** Free model ids when the list endpoint cannot tell free from paid. */
  staticModels?: string[];
  /** Plain-words terms the person accepts when consent is needed; its digest is stored with the consent. */
  terms: string;
  /** Extra warning shown before enabling (DSH, low-trust sources). */
  warning?: string;
  docsUrl: string;
}

export interface RouterModel {
  source: string;
  id: string;
  context: number | null;
  /** true = tool calls supported, false = not, null = unknown. */
  tools: boolean | null;
  free: true;
}

export type Outcome =
  | 'ok'
  | 'rate-limited'
  | 'quota-exhausted'
  | 'auth'
  | 'region'
  | 'model-unavailable'
  | 'bad-request'
  | 'server'
  | 'network';

export interface RateLimitInfo {
  /** Requests (or tokens) left in the current window, when the upstream says. */
  remaining?: number;
  limit?: number;
  /** Epoch ms when the window resets. */
  resetAt?: number;
  /** Wait this long before retrying (from `retry-after`). */
  retryAfterMs?: number;
  /** Upstream says do not retry this window (Kilo `x-should-retry: false`). */
  noRetry?: boolean;
}

export interface Candidate {
  source: string;
  model: string;
}

export interface CandidateHealth {
  /** 0..1 EWMA of recent successes; starts at 0.7. */
  successRate: number;
  latencyMs: number | null;
  coolingUntil: number | null;
  /** Lock reason (`auth`, `region`) until the person reconnects; null when not locked. */
  locked: string | null;
}

export interface ModelSignals {
  /** 0..1, higher is better; null = unknown. */
  accuracy: number | null;
  popularity: number | null;
}

export interface RequestNeed {
  tools: boolean;
  minContext: number;
}

export interface RankInput {
  candidates: RouterModel[];
  /** Source ids, highest priority first; null = automatic order. */
  manualOrder: string[] | null;
  health: (c: Candidate) => CandidateHealth;
  /** Remaining quota share 0..1 for a source; null = unknown. */
  headroom: (source: string) => number | null;
  signals: (model: string) => ModelSignals;
  need: RequestNeed;
  now: number;
  /** Catalogue order of source ids, used to break ties deterministically. */
  catalogueOrder: string[];
  /** Local servers: in automatic order they come after every cloud source (the offline fallback). */
  localSources?: ReadonlySet<string>;
}

export interface RankPart {
  availability: number;
  headroom: number;
  accuracy: number;
  popularity: number;
  fit: number;
  speed: number;
}

export interface RankedCandidate extends Candidate {
  score: number;
  parts: RankPart;
  /** True when placed by the person's manual order. */
  manual: boolean;
}

export interface RankResult {
  ordered: RankedCandidate[];
  /** Candidates left out, with the reason (`no-tools`, `cooling`, `locked`, `context`). */
  excluded: Array<Candidate & { reason: string }>;
}

/** Automatic-order weights (design.md "Automatic order"). Unknown parts count as 0.5. */
export const RANK_WEIGHTS: Readonly<RankPart> = {
  availability: 0.3,
  headroom: 0.2,
  accuracy: 0.2,
  popularity: 0.1,
  fit: 0.1,
  speed: 0.1,
};

export interface ConsentRecord {
  sourceId: string;
  acceptedAt: string;
  /** termsDigest(source) at acceptance; a different digest means consent must be asked again. */
  termsDigest: string;
}
