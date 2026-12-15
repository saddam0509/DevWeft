// Free resource catalogue (DW-005/012/023/024; ADR-021/031/035; brief §7
// FR-01..FR-06, QA-11/QA-12): reviewed, non-secret evidence about project
// resources beyond model inference — hosting, databases, storage, CI,
// design tools, source control, optional APIs. Pure logic only: no store,
// no network, no credentials. Persistence lives behind the Store port
// (store/resources) and refresh is controller-mediated (resources/package).
import { SEED_RESOURCES } from './seeds.ts';

export type CostClass =
  | 'local/open-source'
  | 'free tier'
  | 'trial/credits'
  | 'already-owned subscription'
  | 'metered/paid'
  | 'unknown'
  | 'unavailable';

export const COST_CLASSES: readonly CostClass[] = [
  'local/open-source',
  'free tier',
  'trial/credits',
  'already-owned subscription',
  'metered/paid',
  'unknown',
  'unavailable',
];

export type TrustState = 'trusted' | 'stale' | 'untrusted';

/** Non-secret record fields (brief §7). Credentials stay in account/keychain services (D3). */
export interface ResourceRecord {
  resource_id: string;
  category: string;
  provider: string;
  plan: string;
  license_or_terms: string;
  cost_class: CostClass;
  currency?: string;
  known_limits?: string;
  /** Quota posture: 'available' | 'exhausted' | ... (free-form, compared conservatively). */
  usage_status?: string;
  requires_card?: boolean;
  regions?: string[];
  commercial_use?: boolean;
  data_policy?: string;
  /** Epoch-ms trial expiry; absent for non-trial resources. */
  expires_at?: number;
  /** Epoch-ms last review; 0/absent means never verified. */
  last_verified_at: number;
  source_urls: string[];
  trust_state: TrustState;
  alternatives?: string[];
  /** Recorded approval for a named scoped action; absent means no approval. */
  approval_scope?: string;
}

/**
 * Review horizon for staleness (D8): evidence older than this is stale.
 * Implementation constant (ADR-031 config may tune it later); tests pin it.
 */
export const REVIEW_HORIZON_MS = 180 * 86_400_000;

/** Fields whose names mark secret material; records must never carry them (D3). */
export const SECRET_FIELD_RE = /(api[_-]?key|secret|token|password|passwd|credential|private[_-]?key|access[_-]?key|auth[_-]?token|bearer)/i;
/** Value shapes that must never be persisted in a record (D3). */
export const SECRET_VALUE_RE = /(password\s*=|Bearer\s+\S{8,}|sk-[A-Za-z0-9]|ghp_[A-Za-z0-9]|AKIA[0-9A-Z]{12,})/;

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** Field names on `record` that look secret-bearing (empty when clean). */
export function findSecretLikeFields(record: unknown): string[] {
  if (!isPlainObject(record)) return [];
  const hits: string[] = [];
  for (const key of Object.keys(record)) {
    if (SECRET_FIELD_RE.test(key)) hits.push(key);
  }
  return hits;
}

function findSecretLikeValues(record: Record<string, unknown>): string[] {
  const hits: string[] = [];
  for (const [key, value] of Object.entries(record)) {
    const visit = (v: unknown): void => {
      if (typeof v === 'string' && SECRET_VALUE_RE.test(v)) hits.push(key);
      else if (Array.isArray(v)) v.forEach(visit);
    };
    visit(value);
  }
  return hits;
}

/**
 * Validate a record for persistence. Throws on structural/secret problems.
 * Evidence gaps are NOT throws: empty `source_urls` or missing
 * `last_verified_at` validate but derive `untrusted` (see deriveTrustState);
 * the spec scenario is "not trusted", not "cannot be saved".
 */
export function validateResourceRecord(record: unknown): void {
  if (!isPlainObject(record)) throw new Error('Record must be an object');
  const secretFields = findSecretLikeFields(record);
  if (secretFields.length > 0) {
    throw new Error(`secret field refused in resource record: ${secretFields.join(', ')}`);
  }
  const secretValues = findSecretLikeValues(record);
  if (secretValues.length > 0) {
    throw new Error(`secret value refused in resource record field: ${secretValues.join(', ')}`);
  }
  const r = record as Partial<ResourceRecord>;
  for (const field of ['resource_id', 'category', 'provider', 'plan', 'license_or_terms'] as const) {
    if (typeof r[field] !== 'string' || (r[field] as string).trim() === '') {
      throw new Error(`${field} must be a non-empty string`);
    }
  }
  if (!COST_CLASSES.includes(r.cost_class as CostClass)) {
    throw new Error(`Invalid cost_class: ${String(r.cost_class)}`);
  }
  if (typeof r.last_verified_at !== 'number' || r.last_verified_at < 0 || !Number.isFinite(r.last_verified_at)) {
    throw new Error('last_verified_at must be a non-negative epoch-ms number (0 = never verified)');
  }
  if (r.expires_at !== undefined && (typeof r.expires_at !== 'number' || r.expires_at < 0)) {
    throw new Error('expires_at must be a non-negative epoch-ms number when present');
  }
  if (!Array.isArray(r.source_urls) || r.source_urls.some((u) => typeof u !== 'string' || u.trim() === '')) {
    throw new Error('source_urls must be an array of non-empty strings (empty derives untrusted)');
  }
  const validTrust: readonly TrustState[] = ['trusted', 'stale', 'untrusted'];
  if (!validTrust.includes(r.trust_state as TrustState)) {
    throw new Error(`Invalid trust_state: ${String(r.trust_state)}`);
  }
}

/** Return a copy with secret-like fields/values removed (callers should still refuse). */
export function redactSecrets<T extends object>(record: T): T {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(record as Record<string, unknown>)) {
    if (SECRET_FIELD_RE.test(key)) continue;
    if (typeof value === 'string' && SECRET_VALUE_RE.test(value)) {
      out[key] = '[redacted secret-like value]';
    } else if (Array.isArray(value)) {
      out[key] = value.map((v) => (typeof v === 'string' && SECRET_VALUE_RE.test(v) ? '[redacted secret-like value]' : v));
    } else {
      out[key] = value;
    }
  }
  return out as T;
}

/** Age of the evidence in ms, or null when never verified. */
export function resourceAgeMs(record: ResourceRecord, now: number): number | null {
  if (!record.last_verified_at || record.last_verified_at <= 0) return null;
  return Math.max(0, now - record.last_verified_at);
}

/**
 * Derived trust (D8, conservative): no sources or never verified ⇒
 * `untrusted`; verified but older than the review horizon ⇒ `stale`;
 * expired trial ⇒ `untrusted` (never eligible for free-only automation).
 */
export function deriveTrustState(record: ResourceRecord, now: number): TrustState {
  if (record.source_urls.length === 0 || !record.last_verified_at) return 'untrusted';
  if (record.cost_class === 'trial/credits' && record.expires_at !== undefined && record.expires_at <= now) {
    return 'untrusted';
  }
  const age = resourceAgeMs(record, now);
  if (age === null || age > REVIEW_HORIZON_MS) return 'stale';
  return 'trusted';
}

/** A trial or an unknown price is NEVER permanently free (FR-01, ADR-021). */
export function isPermanentlyFree(record: ResourceRecord): boolean {
  return record.cost_class === 'local/open-source' || record.cost_class === 'free tier';
}

/** Human expiry note for a trial record; null for non-trials. */
export function trialExpiryLabel(record: ResourceRecord, now: number): string | null {
  if (record.cost_class !== 'trial/credits') return null;
  if (record.expires_at === undefined) return 'trial/credits — expiry not evidenced; verify at implementation';
  const when = new Date(record.expires_at).toISOString();
  return record.expires_at <= now
    ? `trial expired ${when} — not eligible for free-only automation`
    : `trial expires ${when} — not permanently free`;
}

// --- Estimates (D4, FR-03): forecasts with assumptions/confidence, never billing ---

export type EstimateConfidence = 'high' | 'medium' | 'low' | 'unknown';

export interface CostEstimate {
  kind: 'forecast';
  amount?: number;
  currency: string;
  period: 'monthly' | 'one-off';
  assumptions: string[];
  confidence: EstimateConfidence;
  quota_status: string;
  label: string;
}

export interface EstimateInput {
  monthlyAmount?: number;
  oneOffAmount?: number;
}

/**
 * Forecast estimate for a record. Unknown price ⇒ no numeric amount is ever
 * invented (FR-03). The label always says forecast/estimate.
 */
export function estimateResourceCost(record: ResourceRecord, input: EstimateInput = {}): CostEstimate {
  const currency = record.currency ?? 'USD';
  const quotaStatus = record.usage_status ?? 'unknown';
  if (record.cost_class === 'unknown') {
    return {
      kind: 'forecast',
      currency,
      period: input.oneOffAmount !== undefined ? 'one-off' : 'monthly',
      assumptions: ['price not evidenced — gap to verify before any commitment'],
      confidence: 'unknown',
      quota_status: quotaStatus,
      label: 'forecast estimate: unknown price — verify at implementation',
    };
  }
  const period: CostEstimate['period'] = input.oneOffAmount !== undefined ? 'one-off' : 'monthly';
  const amount = (period === 'one-off' ? input.oneOffAmount : input.monthlyAmount) ?? 0;
  const trialNote = record.cost_class === 'trial/credits' ? ' (trial — expiry applies)' : '';
  return {
    kind: 'forecast',
    amount,
    currency,
    period,
    assumptions: [
      `based on the ${record.cost_class} plan as evidenced ${record.last_verified_at ? new Date(record.last_verified_at).toISOString() : 'never (verify)'}`,
      'within the evidenced free limits; overage is not modelled',
    ],
    confidence: deriveTrustState(record, Date.now()) === 'trusted' ? 'medium' : 'low',
    quota_status: quotaStatus,
    label: `forecast estimate${trialNote} — not actual billing`,
  };
}

/** True when the estimate is honestly labelled as a forecast (never billing). */
export function isForecastLabel(est: CostEstimate): boolean {
  return est.kind === 'forecast' && /forecast|estimate/i.test(est.label) && !/actual billing/i.test(est.label.replace(/not actual billing/i, ''));
}

// --- Preflight (D5, FR-04/QA-11/QA-12) ---

export type PreflightBlockReason =
  | 'terms-uncertain'
  | 'approval-missing'
  | 'quota-exhausted'
  | 'paid-fallback-possible'
  | 'evidence-stale'
  | 'trial-expired';

export type PreflightAction = 'provision' | 'use' | 'local-preview';

export interface PreflightInput {
  action: PreflightAction;
  now: number;
  /** Approval scope being exercised; must equal the record's approval_scope. */
  approvalScope?: string;
  /** Whether exceeding the free limit could bill (metered overage). */
  paidFallbackPossible?: boolean;
  /** Free-only posture (config spendPolicy). Defaults to true. */
  freeOnly?: boolean;
}

export interface PreflightResult {
  allowed: boolean;
  reason?: PreflightBlockReason;
  evidence: string[];
  alternatives: string[];
}

/** Manual/local alternatives for a need; always at least one (FR-05). */
export function alternativesFor(record: ResourceRecord): string[] {
  const listed = (record.alternatives ?? []).filter((a) => a.trim() !== '');
  const always = `${record.category}: local/manual alternative (run locally, no hosted plan needed)`;
  return listed.length > 0 ? [...new Set([...listed, always])] : [always];
}

/**
 * Preflight gate (D5): may DevWeft initiate this provisioning/usage now?
 * Local preview/plan never needs approval (QA-12). Exhaustion pauses only
 * the affected resource — never account cycling (FR-05).
 */
export function preflight(record: ResourceRecord, input: PreflightInput): PreflightResult {
  const alternatives = alternativesFor(record);
  const freeOnly = input.freeOnly ?? true;
  const evidence: string[] = [`cost_class=${record.cost_class}`, `trust=${deriveTrustState(record, input.now)}`];
  if (input.action === 'local-preview') {
    return { allowed: true, evidence: [...evidence, 'local preview needs no approval'], alternatives };
  }
  if (record.cost_class === 'unknown' || record.cost_class === 'unavailable' || deriveTrustState(record, input.now) === 'untrusted' && record.source_urls.length === 0) {
    return { allowed: false, reason: 'terms-uncertain', evidence: [...evidence, 'cost/terms are unevidenced'], alternatives };
  }
  if (record.cost_class === 'trial/credits' && record.expires_at !== undefined && record.expires_at <= input.now) {
    return { allowed: false, reason: 'trial-expired', evidence: [...evidence, 'trial expiry has passed'], alternatives };
  }
  if (deriveTrustState(record, input.now) === 'stale') {
    return { allowed: false, reason: 'evidence-stale', evidence: [...evidence, 'evidence is beyond the review horizon'], alternatives };
  }
  if (record.usage_status === 'exhausted') {
    return { allowed: false, reason: 'quota-exhausted', evidence: [...evidence, 'quota exhausted'], alternatives };
  }
  if (freeOnly && input.paidFallbackPossible === true) {
    return { allowed: false, reason: 'paid-fallback-possible', evidence: [...evidence, 'exceeding the limit could bill under free-only'], alternatives };
  }
  const approvalScope = input.approvalScope ?? record.approval_scope;
  if (!approvalScope || approvalScope !== record.approval_scope) {
    return { allowed: false, reason: 'approval-missing', evidence: [...evidence, 'no recorded approval for this scoped action'], alternatives };
  }
  return { allowed: true, evidence: [...evidence, `approval_scope=${approvalScope}`], alternatives };
}

/** Work paused by exhaustion: only work depending on this resource (FR-05). */
export function pauseScopeFor(record: ResourceRecord): string[] {
  return record.usage_status === 'exhausted' ? [record.resource_id] : [];
}

export { SEED_RESOURCES };

// Refresh + read views (package.ts): re-exported so other modules import
// only this index (ADR-029 boundary).
export {
  RESOURCE_REFRESH_CONFIG_KEY,
  listResourceCatalogue,
  resourceCatalogueStatus,
  refreshResourceCatalogue,
  adoptProposedResources,
  seedResourceCatalogueIfEmpty,
} from './package.ts';
export type {
  ResourceCatalogueStatus,
  ResourceFetch,
  RefreshResourcesOptions,
  RefreshResourcesResult,
} from './package.ts';
