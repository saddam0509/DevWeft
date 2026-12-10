// Optional-install transparency port (DW-001, DW-023; ADR-017, ADR-018,
// ADR-026, ADR-028, ADR-029): terms shown before any optional external
// install, acceptance recorded as a store event with the version, declining
// changes nothing, and a new version needs fresh acceptance. The module
// never opens a store itself — the running controller (`devweft serve`) is
// the single writer (ADR-017); callers hand it their `Store`, and the
// recorded principal is the admitted `Principal` from the api port

import type { Principal } from '../api/index.ts';
import type { Store } from '../store/index.ts';

// (ADR-018), never a caller-supplied string. Lightpanda stays an external
// binary (ADR-026): offered for download with its licence shown, never
// bundled. Other modules import only this file (ADR-029).

/** A value object the consent prompts must show before any optional install. */
export interface OptionalItem {
  /** Stable item id (browser engine, scanner, model runtime, model, plugin, skill). */
  item: string;
  version: string;
  /** SPDX licence id (or expression) shown to the user. */
  licence: string;
  termsUrl: string;
  /** Download size in bytes when known; omitted when the source gives none. */
  sizeBytes?: number;
  /** Where the item comes from (release page, catalogue, intake path). */
  source: string;
  /** True for an external unmodified binary offered for download (Lightpanda). */
  externalBinary?: boolean;
}

/** The offer a consent prompt renders: terms before any download starts. */
export interface TermsOffer {
  item: string;
  version: string;
  licence: string;
  termsUrl: string;
  sizeBytes?: number;
  /** Human-readable size when `sizeBytes` is known; `undefined` otherwise. */
  size?: string;
  source: string;
  externalBinary: boolean;
  /** Optional installs are never bundled components (ADR-026). */
  bundled: false;
}

/** The terms-acceptance record stored as an event (living spec, verbatim shape). */
export interface TermsAcceptanceRecord {
  item: string;
  version: string;
  licence: string;
  termsUrl: string;
  acceptedAt: number;
  principal: { kind: Principal['kind']; id: string };
}

/** Declining decision: nothing downloaded, nothing installed, nothing recorded. */
export interface DeclineDecision {
  decision: typeof DECLINE_DECISION;
  item: string;
  version: string;
}

export const DECLINE_DECISION = 'declined' as const;

/** Event kind for a recorded terms acceptance (no migration; events table). */
export const TERMS_ACCEPTED_KIND = 'terms-accepted';

/** Validation and recording failures for the transparency port. */
export class TransparencyError extends Error {
  readonly code: string;
  constructor(message: string, code = 'transparency-error') {
    super(message);
    this.name = 'TransparencyError';
    this.code = code;
  }
}

function requireField(value: string, field: string): string {
  const trimmed = (value ?? '').trim();
  if (trimmed === '') throw new TransparencyError(`${field} is required`);
  return trimmed;
}

function requireTermsUrl(url: string): string {
  const trimmed = requireField(url, 'termsUrl');
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new TransparencyError(`termsUrl must be an http(s) URL, got "${trimmed}"`);
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new TransparencyError(`termsUrl must be an http(s) URL, got "${trimmed}"`);
  }
  return trimmed;
}

function validateItem(item: OptionalItem): { item: string; version: string; licence: string; termsUrl: string; source: string } {
  return {
    item: requireField(item.item, 'item'),
    version: requireField(item.version, 'version'),
    licence: requireField(item.licence, 'licence'),
    termsUrl: requireTermsUrl(item.termsUrl),
    source: requireField(item.source, 'source'),
  };
}

/** Format a byte size for display (`"12.3 MB"`); throws on a negative/non-finite size. */
export function formatSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) {
    throw new TransparencyError(`sizeBytes must be a non-negative finite number, got ${bytes}`);
  }
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB', 'TB'] as const;
  let value = bytes / 1024;
  let unit = units[0] as string;
  for (const u of units) {
    unit = u;
    if (value < 1024) break;
    value /= 1024;
  }
  return `${value.toFixed(1)} ${unit}`;
}

/**
 * The terms shown before an optional install: name, version, size, source,
 * licence and terms link. Pure — no I/O, no network, no recording. Consent
 * prompts (`browser-manager`, `local-models`, `plugin-intake`, `skill-intake`)
 * render this offer before any download starts.
 */
export function termsOffer(input: OptionalItem): TermsOffer {
  const v = validateItem(input);
  const offer: TermsOffer = {
    item: v.item,
    version: v.version,
    licence: v.licence,
    termsUrl: v.termsUrl,
    source: v.source,
    externalBinary: input.externalBinary === true,
    bundled: false,
  };
  if (input.sizeBytes !== undefined) {
    offer.sizeBytes = input.sizeBytes;
    offer.size = formatSize(input.sizeBytes);
  }
  return offer;
}

/**
 * Record the user's acceptance as a `terms-accepted` store event holding the
 * item, version, licence, terms URL, acceptance time and admitted principal.
 * The install starts only with this record present (`hasAcceptance`).
 * Returns the event id. Validation fails closed before anything is written.
 */
export function recordAcceptance(
  store: Store,
  input: OptionalItem,
  principal: Principal,
  now: () => number = Date.now,
): number {
  const v = validateItem(input);
  if (!principal || typeof principal.id !== 'string' || principal.id.trim() === '') {
    throw new TransparencyError('an admitted principal is required to record acceptance');
  }
  if (principal.kind !== 'cli' && principal.kind !== 'ui' && principal.kind !== 'remote') {
    throw new TransparencyError(`principal kind must be cli, ui or remote, got "${String(principal.kind)}"`);
  }
  const record: TermsAcceptanceRecord = {
    item: v.item,
    version: v.version,
    licence: v.licence,
    termsUrl: v.termsUrl,
    acceptedAt: now(),
    principal: { kind: principal.kind, id: principal.id },
  };
  return store.appendEvent({
    kind: TERMS_ACCEPTED_KIND,
    actor: `${principal.kind}:${principal.id}`,
    payload: record,
  });
}

/**
 * True only when an acceptance event exists for exactly this item and
 * version — a new version needs fresh acceptance.
 */
export function hasAcceptance(store: Store, item: string, version: string): boolean {
  const wantedItem = (item ?? '').trim();
  const wantedVersion = (version ?? '').trim();
  if (wantedItem === '' || wantedVersion === '') return false;
  return store.listEvents().some((e) => {
    if (e.kind !== TERMS_ACCEPTED_KIND) return false;
    const payload = e.payload as Partial<TermsAcceptanceRecord> | null;
    return payload?.item === wantedItem && payload?.version === wantedVersion;
  });
}

/** Declining the terms changes nothing: no download, no install, no record. */
export function decline(input: OptionalItem): DeclineDecision {
  const v = validateItem(input);
  return { decision: DECLINE_DECISION, item: v.item, version: v.version };
}
