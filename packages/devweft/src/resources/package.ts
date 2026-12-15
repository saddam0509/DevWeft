// Free-resource catalogue refresh + read views (ADR-017 single writer,
// ADR-031 config gate, ADR-035 no telemetry; DW-005/023; FR-06). Mirrors the
// provider-catalogue pattern (catalogue/catalogue.ts): opt-in only behind a
// validated config key, controller-mediated (the caller owns the store
// handle — CLI never opens it), proposed updates with change warnings,
// never a silent replacement or migration. The fetch port is injected;
// tests never touch the network.
import type { Store, StoredResourceRecord } from '../store/index.ts';
import { validateResourceRecord, deriveTrustState } from './index.ts';
import type { ResourceRecord } from './index.ts';
import { SEED_RESOURCES } from './seeds.ts';

/** Config key gating resource refresh (ADR-031; mirrors `catalogueRefresh`). */
export const RESOURCE_REFRESH_CONFIG_KEY = 'resourceCatalogueRefresh';

function toStored(r: ResourceRecord): StoredResourceRecord {
  return {
    resource_id: r.resource_id,
    category: r.category,
    provider: r.provider,
    plan: r.plan,
    license_or_terms: r.license_or_terms,
    cost_class: r.cost_class,
    currency: r.currency ?? null,
    known_limits: r.known_limits ?? null,
    usage_status: r.usage_status ?? null,
    requires_card: r.requires_card ?? null,
    regions: r.regions ?? null,
    commercial_use: r.commercial_use ?? null,
    data_policy: r.data_policy ?? null,
    expires_at: r.expires_at ?? null,
    last_verified_at: r.last_verified_at,
    source_urls: r.source_urls,
    trust_state: r.trust_state,
    alternatives: r.alternatives ?? null,
    approval_scope: r.approval_scope ?? null,
  };
}

function toRecord(s: StoredResourceRecord): ResourceRecord {
  const rec: ResourceRecord = {
    resource_id: s.resource_id,
    category: s.category,
    provider: s.provider,
    plan: s.plan,
    license_or_terms: s.license_or_terms,
    cost_class: s.cost_class as ResourceRecord['cost_class'],
    last_verified_at: s.last_verified_at,
    source_urls: s.source_urls,
    trust_state: s.trust_state as ResourceRecord['trust_state'],
  };
  if (s.currency !== null) rec.currency = s.currency;
  if (s.known_limits !== null) rec.known_limits = s.known_limits;
  if (s.usage_status !== null) rec.usage_status = s.usage_status;
  if (s.requires_card !== null) rec.requires_card = s.requires_card;
  if (s.regions !== null) rec.regions = s.regions;
  if (s.commercial_use !== null) rec.commercial_use = s.commercial_use;
  if (s.data_policy !== null) rec.data_policy = s.data_policy;
  if (s.expires_at !== null) rec.expires_at = s.expires_at;
  if (s.alternatives !== null) rec.alternatives = s.alternatives;
  if (s.approval_scope !== null) rec.approval_scope = s.approval_scope;
  return rec;
}

/** Read-only catalogue view: stored records, no credentials (D3). */
export function listResourceCatalogue(store: Store): ResourceRecord[] {
  return store.listResourceRecords().map(toRecord);
}

export interface ResourceCatalogueStatus {
  status: 'ok' | 'catalogue_missing';
  records: number;
}

/** Catalogue health for CLI/API (mirrors `catalogueStatus`). */
export function resourceCatalogueStatus(store: Store): ResourceCatalogueStatus {
  const records = store.listResourceRecords().length;
  return records === 0
    ? { status: 'catalogue_missing', records: 0 }
    : { status: 'ok', records };
}

/** Injected record fetch behind the refresh port; never called in tests by default. */
export type ResourceFetch = () => Promise<readonly ResourceRecord[]>;

export interface RefreshResourcesOptions {
  /** Explicit opt-in (validated config). Anything but `true` refuses without fetching. */
  enabled: boolean;
  fetchRecords: ResourceFetch;
  now?: () => number;
}

export type RefreshResourcesResult =
  | { refreshed: true; warnings: string[]; proposed: ResourceRecord[] }
  | { refreshed: false; reason: 'refresh-not-enabled' | 'refresh_failure'; detail?: string };

const COMPARE_FIELDS = ['plan', 'license_or_terms', 'cost_class', 'known_limits', 'usage_status', 'requires_card', 'source_urls', 'expires_at'] as const;

/**
 * Opt-in resource refresh (FR-06): off by default — when not enabled the
 * fetch port is never called. When enabled, fetched records are validated
 * and compared against the stored set; material changes become warnings
 * with old/new evidence and stay PROPOSED (never silently adopted, never a
 * migration). Any fetch/validation failure preserves the previous set.
 */
export async function refreshResourceCatalogue(store: Store, options: RefreshResourcesOptions): Promise<RefreshResourcesResult> {
  if (options.enabled !== true) {
    return { refreshed: false, reason: 'refresh-not-enabled' };
  }
  const now = (options.now ?? Date.now)();
  try {
    const fetched = await options.fetchRecords();
    for (const rec of fetched) {
      validateResourceRecord(rec);
      rec.trust_state = deriveTrustState(rec, now);
    }
    const currentById = new Map(store.listResourceRecords().map((r) => [r.resource_id, r]));
    const warnings: string[] = [];
    const proposed: ResourceRecord[] = [];
    for (const rec of fetched) {
      const current = currentById.get(rec.resource_id);
      if (!current) {
        proposed.push(rec);
        warnings.push(`${rec.resource_id}: new record proposed (not adopted)`);
        continue;
      }
      const changed: string[] = [];
      for (const field of COMPARE_FIELDS) {
        const before = (current as unknown as Record<string, unknown>)[field] ?? null;
        const after = (rec as unknown as Record<string, unknown>)[field] ?? null;
        if (JSON.stringify(before) !== JSON.stringify(after)) changed.push(field);
      }
      if (changed.length > 0) {
        proposed.push(rec);
        for (const field of changed) {
          warnings.push(
            `${rec.resource_id}.${field}: ${(current as unknown as Record<string, unknown>)[field] ?? '∅'} -> ${(rec as unknown as Record<string, unknown>)[field] ?? '∅'}`,
          );
        }
      }
    }
    for (const id of currentById.keys()) {
      if (!fetched.some((r) => r.resource_id === id)) {
        warnings.push(`${id}: absent from refreshed set (kept; not removed silently)`);
      }
    }
    return { refreshed: true, warnings, proposed };
  } catch (err) {
    return { refreshed: false, reason: 'refresh_failure', detail: err instanceof Error ? err.message : String(err) };
  }
}

/** Adopt a previously proposed set explicitly (reviewed-plan step, FR-06). */
export function adoptProposedResources(store: Store, proposed: readonly ResourceRecord[]): void {
  for (const rec of proposed) validateResourceRecord(rec);
  store.replaceResourceRecords(proposed.map(toStored));
}

/**
 * R-P04d first-run seeding (architect-decided, DW-005/023; FR-01/02): when
 * the catalogue is empty, seed `SEED_RESOURCES` through the validated
 * store path. Idempotent: a non-empty catalogue is never touched, so
 * user-edited records are never overwritten and later startups change
 * nothing. Fail-closed: every record is validated (structure + secrets)
 * before any write; an invalid seed refuses the batch, writes nothing,
 * and rethrows for the caller to log — the catalogue stays empty (and
 * read views keep reporting `catalogue_missing`) instead of half-seeded.
 * Foreground/offline: no network, no refresh opt-in involved (FR-06 is
 * about *updating* facts; first-run seeding only ships the reviewed set).
 * Returns the seeded ids (input order); `[]` when already non-empty.
 */
export function seedResourceCatalogueIfEmpty(
  store: Store,
  seeds: readonly ResourceRecord[] = SEED_RESOURCES,
): string[] {
  for (const rec of seeds) validateResourceRecord(rec);
  return store.seedResourceRecordsIfEmpty(seeds.map(toStored));
}
