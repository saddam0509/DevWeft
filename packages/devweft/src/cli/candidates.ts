// Candidate pipeline (M2-08a task 1.3; ADR-021, DW-005, DW-008, DW-023):
// serve-side composition that builds scheduler candidates from stored
// evidence — catalogue snapshot, overlay rows, account state and live
// listing — through `resolveCandidate`, gateway aliases through
// `resolveGatewayRoute`, ordered by merit `rank()`. Absent evidence stays
// absent, never inferred. Only `devweft serve` calls this (ADR-017 single
// writer); `withCandidates` stays for tests.

import type { Store } from '../store/index.ts';
import type { Config } from '../config/index.ts';
import type { Gateway } from '../gateway/index.ts';
import type { ListingResult, ListingSource } from '../listing/index.ts';
import { accountStateFor } from '../accounts/index.ts';
import { eligible, resolveCandidate, resolveGatewayRoute } from '../models/index.ts';
import type { ReviewedOverlayEntry } from '../models/index.ts';
import type {
  Account,
  Candidate,
  CatalogueEvidence,
  EligibilityContext,
  GatewayMemberEvidence,
  LiveListingEvidence,
  ModelEntry,
  Overlay,
  OverlayEvidence,
  ResolveEvidence,
  ResolvedCandidate,
} from '../models/index.ts';
import { rank } from '../ranking/index.ts';
import type { RankContext } from '../ranking/index.ts';

export const GATEWAY_PROVIDER_NAME = 'omniroute';
export const LISTING_FAILED_EVENT = 'listing-failed';

/** R-U02b: one `candidates-disabled` event per build when any candidate's provider is registry-disabled. */
export const BUILD_DISABLED_EVENT = 'candidates-disabled';
/** R-U02b: one `provider-attestation-stale` event per build when a reviewed-overlay attestation is dropped for an origin mismatch. */
export const PROVIDER_ATTESTATION_STALE_EVENT = 'provider-attestation-stale';

/** Current origin (`scheme://host[:port]`) of a registered base URL, or null when unparseable. */
function originOf(baseUrl: string | null): string | null {
  if (baseUrl === null) return null;
  try {
    return new URL(baseUrl).origin;
  } catch {
    return null;
  }
}

export type ListingEvidenceSource = 'runner' | 'gateway' | 'overlay' | 'custom';

export interface BuiltCandidate extends Candidate {
  /**
   * Provenance of the listing evidence that marked this candidate listed:
   * the runner's own list (`runner`), the gateway route (`gateway`), or a
   * reviewed overlay entry for the exact provider/model (`overlay`).
   */
  listingSource?: ListingEvidenceSource;
  /** Gateway route verdict recorded for alias candidates (M2-05 port + M2-02 checks). */
  gatewayRoute?: {
    alias: string;
    eligible: boolean;
    reasons: string[];
    members: Array<{ provider: string; model: string; eligible: boolean; reasons: string[] }>;
  };
  /** Resolver audit trail (canonical provider, price class, evidence present). */
  resolution?: Pick<ResolvedCandidate, 'canonicalProvider' | 'canonicalProviderSource' | 'priceClass' | 'sources'>;
}

export interface CandidateBuildEvent {
  kind: string;
  source: 'runner' | 'gateway';
  error: string;
  provider?: string;
}

export interface BuildCandidatesResult {
  candidates: BuiltCandidate[];
  ranked: BuiltCandidate[];
  events: CandidateBuildEvent[];
}

export interface BuildCandidatesOptions {
  /** Eligibility context for gateway route checks. Defaults: worker, free-only, no consent. */
  ctx?: EligibilityContext;
  /** Ranking context; defaults derive from `ctx` (empty preference order, neutral rates). */
  rankCtx?: RankContext;
  /** Injectable clock (epoch ms). Default `Date.now`. */
  now?: () => number;
  /** Gateway provider name for alias detection. Default `omniroute`. */
  gatewayProviderName?: string;
  /**
   * Startup-loaded reviewed-overlay-file entries (M8-05, #79; R-N13 F2,
   * ADR-041 decision 3): owner-reviewed evidence that wins per field over
   * stored evidence — entry cost/limit/tool_call, overlay access/training —
   * and also counts as listing evidence for rebuilt candidates. Absent or
   * refused file ⇒ undefined/empty ⇒ no file evidence. The caller passes only
   * loader-validated entries; stored evidence fills only fields the file does
   * not state, and nothing is inferred beyond what the owner wrote.
   */
  reviewOverlayEntries?: ReadonlyArray<ReviewedOverlayEntry> | undefined;
}

function parseRunnerKey(key: string): { provider: string; model: string } | undefined {
  const slash = key.indexOf('/');
  if (slash <= 0 || slash === key.length - 1) return undefined;
  return { provider: key.slice(0, slash), model: key.slice(slash + 1) };
}

const keyOf = (provider: string, model: string): string => `${provider}/${model}`;

/** Which listing evidence applies to one provider/model, and its source. */
interface ListingDecision {
  listed: boolean;
  source?: ListingEvidenceSource;
}

/**
 * Build scheduler candidates for every `allowedRunners` entry from stored
 * evidence. Non-gateway entries go through `resolveCandidate`; gateway
 * aliases (provider `omniroute`) go through `resolveGatewayRoute` and take
 * `listed` from the route's eligibility. The result is ordered by `rank()`
 * under the caller's context; ineligible candidates keep their reasons.
 */
export async function buildCandidates(
  store: Store,
  config: Config,
  listing: ListingSource,
  gateway?: Gateway,
  options?: BuildCandidatesOptions,
): Promise<BuildCandidatesResult> {
  const now = options?.now ?? Date.now;
  const gatewayProvider = options?.gatewayProviderName ?? GATEWAY_PROVIDER_NAME;
  const runners = (config.get('allowedRunners') as string[]).slice();
  const events: CandidateBuildEvent[] = [];

  // Catalogue evidence from the stored snapshot.
  const catalogue: CatalogueEvidence[] = store.listCatalogueSnapshot().map((row) => ({
    provider: row.provider,
    model: row.model,
    entry: row.entry as ModelEntry,
  }));
  const catalogueByKey = new Map(catalogue.map((r) => [keyOf(r.provider, r.model), r] as const));

  // Overlay evidence from stored rows: exact model row beats provider-wide.
  const overlayByKey = new Map<string, OverlayEvidence>();
  const overlayByProvider = new Map<string, Overlay>();
  for (const row of store.listOverlayRows()) {
    const overlay: Overlay = {
      access: row.access,
      ...(row.trainsOnPrompts !== undefined ? { trainsOnPrompts: row.trainsOnPrompts } : {}),
    };
    if (row.model === null) overlayByProvider.set(row.provider, overlay);
    else overlayByKey.set(keyOf(row.provider, row.model), { provider: row.provider, model: row.model, overlay });
  }
  const overlayEvidenceFor = (provider: string, model: string): OverlayEvidence | undefined =>
    overlayByKey.get(keyOf(provider, model)) ?? (overlayByProvider.has(provider)
      ? { provider, model, overlay: overlayByProvider.get(provider) as Overlay }
      : undefined);

  // Reviewed-overlay-file evidence (M8-05, #79; R-N13 F2, ADR-041 decision 3):
  // entries already validated by the owner-only loader. The file is the source
  // of truth: per field it states (entry cost/limit/tool_call, overlay
  // access/training) the file value wins over stored layers; stored evidence
  // fills only unstated fields, and listing carries source `overlay`. An entry
  // without cost leaves the price unknown (fail-closed).
  // R-U02b registry joins (design §2/§5): a disabled provider's candidates
  // are withheld (`providerDisabled`); a reviewed-overlay attestation joins
  // only while the provider's CURRENT origin still equals the origin it was
  // attested at. Re-review item 1: that origin is recorded PER ENTRY
  // (`entry.attestedOrigin`, stamped by serve at write time) — a single
  // per-provider stamp let attesting model B at a new origin resurrect
  // model A's stale 0/0 at that origin. The provider-row `attestedOrigin`
  // remains the fallback for entries written before per-entry stamping
  // (independently of key binding — borrowing `keyOrigin` here was a
  // free-only bypass: after a `baseUrl` change unbinds the key, `keyOrigin`
  // is null and a null origin must NEVER match). A provider with no
  // registered row joins attestations unchanged (pre-registry behaviour);
  // a registered row with neither stamp drops the attestation and reports
  // it stale once per build.
  const registryById = new Map(store.listProviders().map((p) => [p.id, p] as const));
  let attestationStaleEmitted = false;
  const attestationMatches = (entry: ReviewedOverlayEntry): boolean => {
    const row = registryById.get(entry.provider);
    if (!row) return true;
    const currentOrigin = originOf(row.baseUrl);
    if (entry.attestedOrigin !== undefined) {
      return currentOrigin === entry.attestedOrigin;
    }
    if (row.attestedOrigin === null) return false;
    return currentOrigin === row.attestedOrigin;
  };
  const attestationDroppedFor = (provider: string): void => {
    if (attestationStaleEmitted) return;
    attestationStaleEmitted = true;
    events.push({ kind: PROVIDER_ATTESTATION_STALE_EVENT, source: 'runner', error: `attestation for provider ${provider} no longer matches its current origin`, provider });
  };

  const reviewByKey = new Map<string, ReviewedOverlayEntry>();
  for (const entry of options?.reviewOverlayEntries ?? []) {
    if (!attestationMatches(entry)) {
      attestationDroppedFor(entry.provider);
      continue;
    }
    reviewByKey.set(keyOf(entry.provider, entry.model), entry);
  }
  const disabledProviders = new Set(
    store.listProviders({ enabled: false }).map((p) => p.id),
  );
  // R-U02b owner-declared custom models (design §5): unpriced listing
  // evidence with source `custom`. A declared model is LISTED (visible)
  // but carries no cost — price class `unknown` — so under free-only it
  // stays ineligible (`spend-unknown`) until owner-attested. Runner/
  // gateway/overlay listing evidence still wins where it exists.
  const customModelKeys = new Set(
    store.listProviders().flatMap((p) => store.listCustomModels(p.id).map((m) => keyOf(p.id, m.model))),
  );
  const disabledJoin = (provider: string): { providerDisabled?: true } =>
    disabledProviders.has(provider) ? { providerDisabled: true } : {};
  let disabledEventSeen = false;
  const noteDisabled = (provider: string): void => {
    if (disabledEventSeen || !disabledProviders.has(provider)) return;
    disabledEventSeen = true;
    events.push({ kind: BUILD_DISABLED_EVENT, source: 'runner', error: `provider ${provider} is disabled; its candidates are withheld`, provider });
  };
  const reviewEvidenceFor = (provider: string, model: string): ModelEntry | undefined => {
    const review = reviewByKey.get(keyOf(provider, model));
    if (!review) return undefined;
    const entry: ModelEntry = {};
    if (review.cost !== undefined) entry.cost = { ...review.cost };
    if (review.limit !== undefined) entry.limit = { ...review.limit };
    entry.tool_call = review.toolCall;
    return entry;
  };
  const reviewOverlayFor = (provider: string, model: string): Overlay | undefined => {
    const review = reviewByKey.get(keyOf(provider, model));
    if (!review) return undefined;
    return {
      access: review.access,
      ...(review.trainsOnPrompts !== undefined ? { trainsOnPrompts: review.trainsOnPrompts } : {}),
    };
  };

  // Live listing: a failed source lists nothing and emits an event.
  let listedModels = new Set<string>();
  let listingSource: 'runner' | 'gateway' = 'runner';
  try {
    const listed: ListingResult = await listing();
    if ('error' in listed) {
      events.push({ kind: LISTING_FAILED_EVENT, source: 'runner', error: listed.error });
    } else {
      listedModels = new Set(listed.models);
      listingSource = listed.source;
    }
  } catch (err) {
    events.push({
      kind: LISTING_FAILED_EVENT,
      source: 'runner',
      error: err instanceof Error ? err.message : String(err),
    });
  }

  const listingDecisionFor = (provider: string, model: string): ListingDecision => {
    const key = keyOf(provider, model);
    if (listedModels.has(key)) return { listed: true, source: listingSource };
    // A reviewed overlay entry for the exact provider/model also counts as
    // listing evidence (design decision 3; source `overlay`) — whether it
    // reached the controller as a stored overlay row or as startup-loaded
    // reviewed-file evidence (M8-05).
    if (overlayByKey.has(key) || reviewByKey.has(key)) return { listed: true, source: 'overlay' };
    if (customModelKeys.has(key)) return { listed: true, source: 'custom' };
    return { listed: false };
  };

  const ctx: EligibilityContext = options?.ctx ?? {
    role: 'worker',
    minContext: 0,
    now: now(),
    policy: {
      spend: config.get('spendPolicy') === 'budget' ? 'budget' : 'free-only',
      approvedUnknown: new Set<string>(),
    },
    project: { trainingConsent: false },
  };

  // Evidence sets handed to the resolver (catalogue + live listing + overlay).
  // R-N13 F2 (ADR-041 decision 3): the reviewed file is the source of truth.
  // Per field the file entry states (cost, limit.context, tool_call, overlay
  // access/trainsOnPrompts), the file value wins over stored catalogue/overlay
  // evidence, so an owner file edit takes effect without a manual store edit;
  // stored evidence fills only fields the file does not state. Gateway members
  // take the same join, exactly like direct candidates.
  const evidenceFor = (provider: string, model: string): ResolveEvidence => {
    const decision = listingDecisionFor(provider, model);
    const liveListing: LiveListingEvidence[] = decision.listed ? [{ provider, model, listed: true }] : [];
    const review = reviewByKey.get(keyOf(provider, model));
    const storedOverlay = overlayEvidenceFor(provider, model);
    const reviewOverlay = reviewOverlayFor(provider, model);
    let overlayRow: OverlayEvidence | undefined;
    if (reviewOverlay !== undefined) {
      const stored = storedOverlay?.overlay;
      overlayRow = {
        provider,
        model,
        overlay: {
          access: reviewOverlay.access,
          ...(reviewOverlay.trainsOnPrompts !== undefined
            ? { trainsOnPrompts: reviewOverlay.trainsOnPrompts }
            : stored?.trainsOnPrompts !== undefined
              ? { trainsOnPrompts: stored.trainsOnPrompts }
              : {}),
        },
      };
    } else {
      overlayRow = storedOverlay;
    }
    const storedRow = catalogueByKey.get(keyOf(provider, model));
    const reviewEntry = reviewEvidenceFor(provider, model);
    let catalogueRow: CatalogueEvidence | undefined;
    if (storedRow && reviewEntry) {
      const merged: ModelEntry = { ...storedRow.entry };
      if (reviewEntry.cost !== undefined) merged.cost = reviewEntry.cost;
      if (reviewEntry.limit?.context !== undefined) {
        merged.limit = { ...merged.limit, context: reviewEntry.limit.context };
      }
      if (reviewEntry.tool_call !== undefined) merged.tool_call = reviewEntry.tool_call;
      catalogueRow = { provider, model, entry: merged };
    } else {
      catalogueRow = storedRow ?? (reviewEntry ? { provider, model, entry: reviewEntry } : undefined);
    }
    void review;
    return {
      ...(catalogueRow ? { catalogue: [catalogueRow] } : {}),
      liveListing,
      ...(overlayRow ? { overlay: [overlayRow] } : {}),
    };
  };

  const accountForProvider = (provider: string): Account | undefined => {
    const account = store.listAccounts(provider).find((a) => a.provider === provider);
    if (!account) return undefined;
    return accountStateFor(store, account.id) ?? undefined;
  };

  const candidates: BuiltCandidate[] = [];

  for (const key of runners) {
    const parsed = parseRunnerKey(key);
    if (!parsed) continue;
    const { provider, model } = parsed;

    if (provider === gatewayProvider && gateway) {
      let members: ReadonlyArray<GatewayMemberEvidence> | undefined;
      try {
        const route = await gateway.resolveRoute(model);
        members = route.members;
      } catch {
        members = undefined;
      }
      // R-U02b: a registry-disabled member never routes (withheld before
      // the route resolves, exactly like a directly disabled provider).
      const routeMembers = members === undefined
        ? undefined
        : members.filter((member) => {
            if (disabledProviders.has(member.provider)) {
              noteDisabled(member.provider);
              return false;
            }
            return true;
          });
      // Member evidence joins the stored catalogue/overlay with the
      // member's account state, exactly as a direct candidate would.
      const memberEvidence = (routeMembers ?? []).flatMap((member) => {
        const evidence = evidenceFor(member.provider, member.model);
        const memberAccount = accountForProvider(member.provider);
        return [{ member, evidence, account: memberAccount }];
      });
      const combined: ResolveEvidence = {
        catalogue: memberEvidence.flatMap((m) => m.evidence.catalogue ?? []),
        liveListing: memberEvidence.flatMap((m) => m.evidence.liveListing ?? []),
        overlay: memberEvidence.flatMap((m) => m.evidence.overlay ?? []),
      };
      const result = resolveGatewayRoute({ alias: model, members: routeMembers }, combined, ctx);
      noteDisabled(provider);
      // R-U02b: overlay evidence only rescues the candidate when the gateway
      // could not evaluate any members (routeMembers is undefined), not when the
      // gateway returned members and judged them ineligible.  When the gateway
      // has members, its verdict stands.
      const overlayRescue = !result.eligible && routeMembers === undefined;
      const overlayEntry = reviewByKey.get(`${provider}/${model}`);
      const listed = result.eligible || overlayRescue && !!(overlayEntry && overlayEntry.toolCall);
      const listingSource = overlayRescue && !result.eligible ? 'overlay' : (result.eligible ? 'gateway' as const : undefined);
      const aliasCandidate: BuiltCandidate = {
        provider,
        model,
        entry: {},
        listed,
        ...disabledJoin(provider),
        ...(listingSource ? { listingSource } : {}),
        gatewayRoute: {
          alias: result.alias,
          eligible: result.eligible,
          reasons: [...result.reasons],
          members: result.members.map((m) => ({
            provider: m.candidate.provider,
            model: m.candidate.model,
            eligible: m.result.eligible,
            reasons: [...m.result.reasons],
          })),
        },
      };
      if (result.eligible || listed) {
        // When overlay rescue is active and we have an overlay entry, use its
        // data directly for entry and overlay (avoiding the empty-member-list
        // bug where [].every() is true and Math.max() gives -Infinity).
        if (overlayRescue && overlayEntry) {
          const revEntry = overlayEntry;
          const entry: ModelEntry = {};
          if (revEntry.cost !== undefined) entry.cost = { ...revEntry.cost };
          if (revEntry.limit?.context !== undefined) entry.limit = { context: revEntry.limit.context };
          if (revEntry.toolCall === true) entry.tool_call = true;
          aliasCandidate.entry = entry;
          aliasCandidate.overlay = {
            access: revEntry.access,
            ...(revEntry.trainsOnPrompts !== undefined ? { trainsOnPrompts: revEntry.trainsOnPrompts } : {}),
          };
        } else {
          // Worst case over members (architect correction 1): an eligible
          // alias must be able to pass `eligible()` itself, so it carries the
          // members' maximum cost, minimum context, all-member capabilities
          // and the all-member overlay. Absent evidence stays absent: a
          // member without a full cost omits cost, and no overlay on every
          // member means no overlay on the alias.
          const memberCandidates = result.members.map((m) => m.candidate);
          const allHaveFullCost = memberCandidates.every(
            (c) => typeof c.entry?.cost?.input === 'number' && typeof c.entry?.cost?.output === 'number',
          );
          const entry: ModelEntry = {};
          if (allHaveFullCost) {
            entry.cost = {
              input: Math.max(...memberCandidates.map((c) => c.entry.cost?.input as number)),
              output: Math.max(...memberCandidates.map((c) => c.entry.cost?.output as number)),
            };
          }
          if (memberCandidates.every((c) => c.entry?.tool_call === true)) entry.tool_call = true;
          if (memberCandidates.every((c) => c.entry?.reasoning === true)) entry.reasoning = true;
          const contexts = memberCandidates.map((c) => c.entry?.limit?.context).filter((n): n is number => typeof n === 'number');
          if (contexts.length > 0) entry.limit = { context: Math.min(...contexts) };
          aliasCandidate.entry = entry;

          if (memberCandidates.every((c) => c.overlay !== undefined)) {
            const first = memberCandidates[0]?.overlay as Overlay;
            const trainsValues = memberCandidates.map((c) => c.overlay?.trainsOnPrompts);
            aliasCandidate.overlay = {
              access: first.access,
              ...(trainsValues.some((v) => v === true)
                ? { trainsOnPrompts: true }
                : trainsValues.some((v) => v === undefined)
                  ? {}
                  : { trainsOnPrompts: false }),
            };
          }
        }
      } else {
        const overlayRow = overlayEvidenceFor(provider, model);
        if (overlayRow) aliasCandidate.overlay = overlayRow.overlay;
      }
      candidates.push(aliasCandidate);
      continue;
    }

    const storedAccount = accountForProvider(provider);
    // Overlay secretEnv: synthetic account so buildWorkerEnv finds the secret vars.
    const review = reviewByKey.get(keyOf(provider, model));
    const account: Account | undefined = storedAccount ?? (
      review?.secretEnv !== undefined && Object.keys(review.secretEnv).length > 0
        ? { id: `overlay:${provider}/${model}`, signedIn: true } as Account
        : undefined
    );
    const resolved: ResolvedCandidate = resolveCandidate(
      { provider, model, ...(account ? { account } : {}) },
      evidenceFor(provider, model),
    );
    const decision = listingDecisionFor(provider, model);
    noteDisabled(resolved.provider);
    const candidate: BuiltCandidate = {
      provider: resolved.provider,
      model: resolved.model,
      entry: resolved.entry,
      listed: resolved.listed,
      ...disabledJoin(resolved.provider),
      ...(resolved.overlay ? { overlay: resolved.overlay } : {}),
      ...(resolved.account ? { account: resolved.account } : {}),
      ...(decision.listed ? { listingSource: decision.source } : {}),
      resolution: {
        canonicalProvider: resolved.canonicalProvider,
        canonicalProviderSource: resolved.canonicalProviderSource,
        priceClass: resolved.priceClass,
        sources: resolved.sources,
      },
    };
    candidates.push(candidate);
  }

  const rankCtx: RankContext = options?.rankCtx ?? {
    ...ctx,
    requiredCapabilities: [],
    preferenceOrder: [],
    passRates: {},
    headroom: {},
  };
  // Correction 2: the ranked order is the order `rank()` returns.
  // Correction 3: keep ineligible candidates after the ranked eligible
  // ones (input order) so their reasons reach the scheduler event when
  // serve hands the controller this list.
  const rankedEligible = rank(candidates, rankCtx).map((r) => r.candidate as BuiltCandidate);
  const rankedSet = new Set(rankedEligible);
  const ineligible = candidates.filter((c) => !rankedSet.has(c));
  const ranked: BuiltCandidate[] = [...rankedEligible, ...ineligible];

  return { candidates, ranked, events };
}

/**
 * Per-runner verdicts for the Models view (web-ux-pass-1 U13): `eligible()`
 * over the scheduler's own candidates, so the gateway overlay rescue above
 * is applied once and only here.
 */
export function candidateVerdicts(
  candidates: readonly Candidate[],
  spendPolicy: unknown,
  now: number = Date.now(),
): Array<{ provider: string; model: string; eligible: boolean; reasons: string[]; toolCall: boolean }> {
  const ctx: EligibilityContext = {
    role: 'worker',
    minContext: 0,
    now,
    policy: { spend: spendPolicy === 'budget' ? 'budget' : 'free-only', approvedUnknown: new Set<string>() },
    project: { trainingConsent: false },
  };
  return candidates.map((candidate) => {
    const verdict = eligible(candidate, ctx);
    return {
      provider: candidate.provider,
      model: candidate.model,
      eligible: verdict.eligible,
      reasons: [...verdict.reasons],
      toolCall: candidate.entry.tool_call === true,
    };
  });
}
