// Providers hub model (M10-03, DW-003/DW-006; ADR-041): pure row
// building over discovery + reviewed overlay. Health and needs-key are
// honest unknowns from discovery (never guessed); overlay rows badge
// the provider they review. No I/O — the container fetches, the view
// renders, tests pin the merge.

import type { DiscoveryReport, OverlayEntryView } from './setup-model.ts';

export type ProviderKind = 'gateway' | 'local-server';

export interface ProviderRow {
  id: string;
  name: string;
  kind: ProviderKind;
  url: string | null;
  /** Reachable = answered HTTP at all; false/true come from discovery only. */
  reachable: boolean;
  /** True when discovery saw 401/403 (gateway) — a key is needed. */
  needsKey: boolean;
  /** Model count the endpoint itself states; null when it cannot be told. */
  modelCount: number | null;
  /** Model ids exposed (aliases/combos); empty when auth-required or unknown. */
  models: string[];
  /** True when a reviewed overlay entry covers this provider. */
  reviewed: boolean;
  /** Overlay access classes covering this provider, deduped in row order. */
  overlayAccess: string[];
}

/**
 * Hub rows from a discovery report: gateways first (in report order),
 * then local servers. `reviewed`/`overlayAccess` are filled by
 * `mergeOverlayBadges`.
 */
export function providersFromDiscovery(report: DiscoveryReport): ProviderRow[] {
  const gateways: ProviderRow[] = report.gateways.map((g) => ({
    id: g.id,
    name: g.name,
    kind: 'gateway',
    url: g.url,
    reachable: g.reachable,
    needsKey: g.authRequired === true,
    modelCount: g.models.length === 0 && g.authRequired === true ? null : g.models.length,
    models: [...g.models],
    reviewed: false,
    overlayAccess: [],
  }));
  const locals: ProviderRow[] = report.localServers.map((s) => ({
    id: s.id,
    name: s.id === 'ollama' ? 'Ollama (local)' : s.id === 'lmstudio' ? 'LM Studio (local)' : s.id,
    kind: 'local-server',
    url: s.url,
    reachable: s.reachable,
    needsKey: s.authRequired === true,
    modelCount: s.models.length === 0 && s.reachable === false ? null : s.models.length,
    models: s.models.map((m) => m.id),
    reviewed: false,
    overlayAccess: [],
  }));
  return [...gateways, ...locals];
}

/**
 * Badge rows with reviewed-overlay coverage. An overlay row covers a
 * provider when its `provider` id equals the row id (the overlay
 * loader keys entries by provider/model; a null model covers the
 * whole provider). Overlay providers with no discovery row are kept
 * as reviewed-only rows so nothing silently disappears.
 */
export function mergeOverlayBadges(
  rows: readonly ProviderRow[],
  overlay: readonly OverlayEntryView[],
): ProviderRow[] {
  const byProvider = new Map<string, OverlayEntryView[]>();
  for (const entry of overlay) {
    const list = byProvider.get(entry.provider) ?? [];
    list.push(entry);
    byProvider.set(entry.provider, list);
  }
  const merged = rows.map((row) => {
    const entries = byProvider.get(row.id);
    if (!entries || entries.length === 0) return row;
    byProvider.delete(row.id);
    const access: string[] = [];
    for (const e of entries) if (!access.includes(e.access)) access.push(e.access);
    return { ...row, reviewed: true, overlayAccess: access };
  });
  for (const [provider, entries] of byProvider) {
    const access: string[] = [];
    for (const e of entries) if (!access.includes(e.access)) access.push(e.access);
    merged.push({
      id: provider,
      name: provider,
      kind: 'gateway',
      url: null,
      reachable: false,
      needsKey: false,
      modelCount: null,
      models: [...new Set(entries.map((e) => e.model).filter((m): m is string => m !== null))],
      reviewed: true,
      overlayAccess: access,
    });
  }
  return merged;
}

/** Health badge copy for a row (icon + label in the view; never colour alone). */
export function healthLabel(row: ProviderRow): string {
  if (row.needsKey) return 'Needs a key';
  if (row.reachable) return row.modelCount === null ? 'Reachable' : `Reachable · ${row.modelCount} model${row.modelCount === 1 ? '' : 's'}`;
  return 'Not reachable';
}

/**
 * Honest quota line (R-H01 / OP-8): the discovery/overlay contract
 * reports no quota percent today, so the row states "quota —
 * unknown" plainly instead of implying health or a figure.
 */
export const PROVIDER_QUOTA_UNKNOWN_LABEL = 'quota — unknown';

/** Contextual empty-state copy for the hub (project-free: providers are machine-wide). */
export const PROVIDERS_EMPTY_MESSAGE = 'No providers detected on this machine yet.';
export const PROVIDERS_EMPTY_HINT = 'devweft setup detect --refresh';
