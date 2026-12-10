// Priced-candidate resolution (M2-02, #33): pure resolver from typed
// evidence (catalogue entry, live listing, reviewed overlay, gateway route
// members) to Candidate values for the M1-08 eligibility filter. Fixtures
// only: no catalogue persistence, no live gateway, no network, no inference
// of local/free access beyond what the evidence states (ADR-021, ADR-038).

import { eligible, priceClass } from './index.ts';
import type {
  Account,
  Candidate,
  EligibilityContext,
  EligibilityResult,
  ModelEntry,
  Overlay,
} from './index.ts';

/** Bundled catalogue evidence for one provider/model (models.dev layer). */
export interface CatalogueEvidence {
  provider: string;
  model: string;
  entry: ModelEntry;
  /** Canonical upstream provider id, when the catalogue states it. */
  canonicalProvider?: string;
}

/** Live-listing evidence for one provider/model. */
export interface LiveListingEvidence {
  provider: string;
  model: string;
  listed: boolean;
}

/** Reviewed-overlay evidence for one provider/model. */
export interface OverlayEvidence {
  provider: string;
  model: string;
  overlay: Overlay;
  /** Canonical upstream provider id, when the reviewed overlay states it. */
  canonicalProvider?: string;
}

/** One upstream member a gateway route can select. */
export interface GatewayMemberEvidence {
  provider: string;
  model: string;
  /** Explicit canonical provider for this member; absence blocks the route. */
  canonicalProvider?: string;
  account?: Account | undefined;
}

/** Typed evidence the resolver joins; every layer is optional. */
export interface ResolveEvidence {
  catalogue?: ReadonlyArray<CatalogueEvidence>;
  liveListing?: ReadonlyArray<LiveListingEvidence>;
  overlay?: ReadonlyArray<OverlayEvidence>;
}

export interface ResolveRequest {
  provider: string;
  model: string;
  account?: Account | undefined;
}

export type CanonicalProviderSource = 'overlay' | 'catalogue' | 'gateway-member' | 'requested';

/** A Candidate plus the resolution audit trail. */
export interface ResolvedCandidate extends Candidate {
  canonicalProvider: string;
  canonicalProviderSource: CanonicalProviderSource;
  priceClass: 'free' | 'paid' | 'unknown';
  sources: { catalogue: boolean; liveListing: boolean; overlay: boolean };
}

const keyOf = (provider: string, model: string): string => `${provider}/${model}`;

function firstByKey<T extends { provider: string; model: string }>(
  rows: ReadonlyArray<T> | undefined,
  key: string,
): T | undefined {
  return rows?.find((row) => keyOf(row.provider, row.model) === key);
}

/**
 * Resolve one requested provider/model from typed evidence. Absence is
 * visible, never inferred: no catalogue entry means an empty entry, no
 * listing means `listed: false`, no overlay means unverified access, and
 * price follows `priceClass(entry, overlay?.access)` exactly.
 */
export function resolveCandidate(
  request: ResolveRequest,
  evidence: ResolveEvidence,
  options?: { canonicalProvider?: string; canonicalProviderSource?: CanonicalProviderSource },
): ResolvedCandidate {
  const key = keyOf(request.provider, request.model);
  const catalogueRow = firstByKey(evidence.catalogue, key);
  const listingRow = firstByKey(evidence.liveListing, key);
  const overlayRow = firstByKey(evidence.overlay, key);

  let canonicalProvider = request.provider;
  let canonicalProviderSource: CanonicalProviderSource = 'requested';
  if (catalogueRow?.canonicalProvider) {
    canonicalProvider = catalogueRow.canonicalProvider;
    canonicalProviderSource = 'catalogue';
  }
  if (overlayRow?.canonicalProvider) {
    canonicalProvider = overlayRow.canonicalProvider;
    canonicalProviderSource = 'overlay';
  }
  if (options?.canonicalProvider) {
    canonicalProvider = options.canonicalProvider;
    canonicalProviderSource = options.canonicalProviderSource ?? 'gateway-member';
  }

  const overlay = overlayRow?.overlay;
  const entry = catalogueRow?.entry ?? {};
  return {
    provider: request.provider,
    model: request.model,
    entry,
    listed: listingRow?.listed ?? false,
    overlay,
    account: request.account,
    canonicalProvider,
    canonicalProviderSource,
    priceClass: priceClass(entry, overlay?.access),
    sources: {
      catalogue: catalogueRow !== undefined,
      liveListing: listingRow !== undefined,
      overlay: overlayRow !== undefined,
    },
  };
}

/** Resolve each request in order against the same evidence set. */
export function resolveCandidates(
  requests: ReadonlyArray<ResolveRequest>,
  evidence: ResolveEvidence,
): ResolvedCandidate[] {
  return requests.map((request) => resolveCandidate(request, evidence));
}

export type GatewayRouteReason = 'gateway-topology-unknown' | 'gateway-route-empty' | 'gateway-member-canonical-provider-missing';

export interface GatewayRouteRequest {
  alias: string;
  members?: ReadonlyArray<GatewayMemberEvidence> | undefined;
}

export interface ResolvedGatewayMember {
  candidate: ResolvedCandidate;
  result: EligibilityResult;
}

export interface GatewayRouteResult {
  alias: string;
  eligible: boolean;
  reasons: GatewayRouteReason[];
  members: ResolvedGatewayMember[];
}

/**
 * Resolve a gateway route: eligible only when the supplied topology is
 * non-empty, every member carries an explicit canonical provider, and every
 * member passes `eligible()` under the current policy. Member reasons stay
 * on the member results; route-level reasons cover topology only.
 */
export function resolveGatewayRoute(
  request: GatewayRouteRequest,
  evidence: ResolveEvidence,
  ctx: EligibilityContext,
): GatewayRouteResult {
  if (request.members === undefined) {
    return { alias: request.alias, eligible: false, reasons: ['gateway-topology-unknown'], members: [] };
  }
  if (request.members.length === 0) {
    return { alias: request.alias, eligible: false, reasons: ['gateway-route-empty'], members: [] };
  }
  const reasons: GatewayRouteReason[] = [];
  if (request.members.some((member) => member.canonicalProvider === undefined || member.canonicalProvider === '')) {
    reasons.push('gateway-member-canonical-provider-missing');
  }
  const members = request.members.map((member) => {
    const candidate = resolveCandidate(
      { provider: member.provider, model: member.model, account: member.account },
      evidence,
      member.canonicalProvider
        ? { canonicalProvider: member.canonicalProvider, canonicalProviderSource: 'gateway-member' }
        : undefined,
    );
    return { candidate, result: eligible(candidate, ctx) };
  });
  const membersEligible = members.every((member) => member.result.eligible);
  return {
    alias: request.alias,
    eligible: reasons.length === 0 && membersEligible,
    reasons,
    members,
  };
}

/**
 * Recovery over resolved candidates: eligible candidates whose canonical
 * provider differs from the failed canonical provider, so aliases and other
 * accounts of the same provider are never selected as replacements.
 */
export function resolvedRecoveryCandidates(
  failedCanonicalProvider: string,
  candidates: ReadonlyArray<ResolvedCandidate>,
  ctx: EligibilityContext,
): ResolvedCandidate[] {
  return candidates.filter(
    (candidate) => candidate.canonicalProvider !== failedCanonicalProvider && eligible(candidate, ctx).eligible,
  );
}
