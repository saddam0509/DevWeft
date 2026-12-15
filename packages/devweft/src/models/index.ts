// Model eligibility port (ADR-021): pure, deterministic `eligible()` and
// `recoveryCandidates()`. No I/O, no network, no model calls — every input is
// supplied by the caller, so the same inputs always give the same result.
// Ported from docs/research/evidence/eligibility_gate.mjs (Point 1 gate, 23/23).

// Model overlay for M1-14: reviewed local overlay file loader and candidate
// mapping.  See packages/devweft/src/models/overlay.ts.

import { REVIEWED_OVERLAY_SCHEMA, appendOverlayEntry, checkOwnerOnlyFile, loadReviewedOverlay, overlayCandidates, validateOverlayEntry } from './overlay.ts';
import type { AppendOverlayResult, OverlayConfirmation, OwnerOnlyCheck, OwnerOnlyFileOptions, ReviewedOverlayEntry, ReviewedOverlayResult } from './overlay.ts';

/**
 * Why a candidate is not eligible. Closed set, declared in canonical order:
 * `eligible()` always returns reasons in this order, reporting every
 * applicable reason in one call.
 */
export type Reason =
  | 'access-unverified'
  | 'not-listed'
  | 'spend-paid'
  | 'spend-unknown'
  | 'price-unknown-unapproved'
  | 'no-tool-calls'
  | 'context-too-small'
  | 'no-reasoning'
  | 'training-consent-missing'
  | 'signed-out'
  // R-U02b (ADR-021 extension): a registered provider record disabled by a
  // human withholds its candidates; position is pinned by the delta spec.
  | 'provider-disabled'
  | 'limit-paused'
  | 'denied'
  | 'not-allowed';

/** Overlay access classes authorised for eligibility. Anything else is unverified. */
export const AUTHORISED_ACCESS: ReadonlySet<string> = new Set([
  'local',
  'api-key',
  'free-tier',
  'subscription-cli',
]);

/**
 * The models.dev entry fields `eligible()` reads. Other fields (modalities,
 * merit hints, release dates, …) are ignored here: budget amounts, cost
 * ceilings and merit ranking are enforced outside `eligible()`.
 */
export interface ModelEntry {
  cost?: { input?: number; output?: number } | undefined;
  limit?: { context?: number } | undefined;
  tool_call?: boolean;
  reasoning?: boolean;
  [key: string]: unknown;
}

/** DevWeft overlay entry for a provider/model. Absent until reviewed. */
export interface Overlay {
  access: string;
  /** True when the provider trains on prompts; undefined means not stated. */
  trainsOnPrompts?: boolean | undefined;
}

/** Account state joined into the candidate at call time. */
export interface Account {
  id?: string;
  signedIn: boolean;
  /** Millisecond epoch when a limit pause ends; from `limit_pauses`. */
  pausedUntil?: number;
}

/** One model under consideration for a role in a project. */
export interface Candidate {
  provider: string;
  model: string;
  entry: ModelEntry;
  listed: boolean;
  overlay?: Overlay | undefined;
  account?: Account | undefined;
  /**
   * R-U02b: true when the provider's registered record is disabled,
   * joined by the candidate builder at call time (like `pausedUntil`).
   * Absent means enabled — `eligible()` stays pure and the default keeps
   * every pre-registry candidate's evaluation unchanged.
   */
  providerDisabled?: boolean;
}

/** Spend policy: mode plus the `provider/model` keys approved for unknown price. No amounts. */
export interface SpendPolicy {
  spend: 'free-only' | 'budget';
  approvedUnknown: ReadonlySet<string>;
}

/** Per-project settings the filter reads. */
export interface ProjectContext {
  trainingConsent: boolean;
  allow?: string[] | undefined;
  deny?: string[] | undefined;
}

/** Everything `eligible()` needs besides the candidate. `now` is milliseconds since epoch. */
export interface EligibilityContext {
  role: 'architect' | 'worker' | 'reviewer';
  minContext: number;
  requireReasoning?: boolean | undefined;
  now: number;
  policy: SpendPolicy;
  project: ProjectContext;
}

export interface EligibilityResult {
  eligible: boolean;
  reasons: Reason[];
}

/**
 * Price class of an entry. `local` access is free even with no price data;
 * missing or partial cost is `unknown`, never `free`; both costs zero is
 * `free`; any positive stated cost is `paid`.
 */
export function priceClass(entry: ModelEntry | undefined, access: string | undefined): 'free' | 'paid' | 'unknown' {
  if (access === 'local') return 'free';
  const cost = entry?.cost;
  if (cost === undefined || typeof cost.input !== 'number' || typeof cost.output !== 'number') return 'unknown';
  return cost.input === 0 && cost.output === 0 ? 'free' : 'paid';
}

/**
 * Decide whether `candidate` may run `ctx.role` in this project.
 * Returns every applicable reason the candidate is ineligible, in canonical
 * order; `eligible` is true exactly when `reasons` is empty.
 */
export function eligible(candidate: Candidate, ctx: EligibilityContext): EligibilityResult {
  const reasons: Reason[] = [];
  const key = `${candidate.provider}/${candidate.model}`;
  const entry = candidate.entry;
  const access = candidate.overlay?.access;

  if (!AUTHORISED_ACCESS.has(access ?? '')) reasons.push('access-unverified');
  if (!candidate.listed) reasons.push('not-listed');

  const price = priceClass(entry, access);
  if (ctx.policy.spend === 'free-only') {
    if (price === 'paid') reasons.push('spend-paid');
    else if (price === 'unknown') reasons.push('spend-unknown');
  } else if (price === 'unknown' && !ctx.policy.approvedUnknown.has(key)) {
    reasons.push('price-unknown-unapproved');
  }

  if (ctx.role === 'worker' && entry?.tool_call !== true) reasons.push('no-tool-calls');
  if ((entry?.limit?.context ?? 0) < ctx.minContext) reasons.push('context-too-small');
  if (ctx.requireReasoning === true && entry?.reasoning !== true) reasons.push('no-reasoning');

  // Free tiers whose training use is not stated count as may-train.
  const mayTrain = candidate.overlay?.trainsOnPrompts ?? access === 'free-tier';
  if (mayTrain && !ctx.project.trainingConsent) reasons.push('training-consent-missing');

  // An absent account is not a sign-out: account reasons fire only when an
  // account is present (e.g. a purely local candidate may carry none).
  if (candidate.account !== undefined && !candidate.account.signedIn) reasons.push('signed-out');
  if (candidate.providerDisabled === true) reasons.push('provider-disabled');
  if (candidate.account?.pausedUntil !== undefined && candidate.account.pausedUntil > ctx.now) {
    reasons.push('limit-paused');
  }

  const denied = ctx.project.deny?.includes(key) ?? false;
  if (denied) reasons.push('denied');
  // Deny wins: a denied key is never also reported as not-allowed.
  else if ((ctx.project.allow?.length ?? 0) > 0 && !ctx.project.allow?.includes(key)) {
    reasons.push('not-allowed');
  }

  return { eligible: reasons.length === 0, reasons };
}

/**
 * Recovery after a failure on `failed.provider`: exactly the eligible
 * candidates on a different provider. Never another account of the same
 * provider, even one that is signed in and otherwise eligible.
 */
export function recoveryCandidates(
  failed: { provider: string },
  candidates: readonly Candidate[],
  ctx: EligibilityContext,
): Candidate[] {
  return candidates.filter((c) => c.provider !== failed.provider && eligible(c, ctx).eligible);
}

/** Reviewed local overlay entry (M1-14).  See packages/devweft/src/models/overlay.ts. */
export type { AppendOverlayResult, OverlayConfirmation, OwnerOnlyCheck, OwnerOnlyFileOptions, ReviewedOverlayEntry, ReviewedOverlayResult };
export { REVIEWED_OVERLAY_SCHEMA, appendOverlayEntry, checkOwnerOnlyFile, loadReviewedOverlay, overlayCandidates, validateOverlayEntry };

/**
 * Priced-candidate resolution (M2-02): pure resolver from typed evidence
 * (catalogue entry, live listing, reviewed overlay, gateway route members)
 * to Candidate values with canonical provider ids. See resolve.ts.
 */
export type {
  CanonicalProviderSource,
  CatalogueEvidence,
  GatewayMemberEvidence,
  GatewayRouteReason,
  GatewayRouteRequest,
  GatewayRouteResult,
  LiveListingEvidence,
  OverlayEvidence,
  ResolvedCandidate,
  ResolvedGatewayMember,
  ResolveEvidence,
  ResolveRequest,
} from './resolve.ts';
export { resolveCandidate, resolveCandidates, resolveGatewayRoute, resolvedRecoveryCandidates } from './resolve.ts';

