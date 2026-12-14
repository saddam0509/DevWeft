// Architect leadership (DW-007, DW-010; ADR-017, ADR-021): per-project
// leadership configuration, exactly one fenced leader per project, handover
// when the leader becomes ineligible, stored-state-only resumption, vacancy
// recording, anti-flap hold, leadership events, and lease expiry/restart
// reconciliation. Eligibility comes from `eligible()` in `models`; fencing and
// persistence come from the `store` port. Automatic succession consumes an
// injected successor-order seam (M2-04 ranking replaces it in M2-08 wiring);
// ranking never runs on an ineligible candidate. No model calls, no network.
import { eligible, type Candidate, type EligibilityContext, type Reason } from '../models/index.ts';
import type {
  LeadershipConfig,
  StoredReview,
  Store,
  TaskRow,
} from '../store/index.ts';

export { DEFAULT_LEADERSHIP_MIN_HOLD_MS, DEFAULT_LEADERSHIP_TTL_MS } from '../store/index.ts';

/** Everything `reconcileLeadership` needs besides the store and project. */
export interface LeadershipDeps {
  /** Injectable clock returning epoch milliseconds. Default `Date.now`. */
  now?: (() => number) | undefined;
  /** Architect candidates under consideration (any of the configured/known set). */
  candidates: readonly Candidate[];
  /** Per-project eligibility overrides (role/context/policy/project). */
  eligibilityFor?: ((projectId: string) => Partial<EligibilityContext>) | undefined;
  /** Default leadership lease TTL when the project configures none. Default 60000 ms. */
  leaseTtlMs?: number | undefined;
  /** Default anti-flap hold when the project configures none. Default 300000 ms. */
  minHoldMs?: number | undefined;
  /**
   * Automatic-mode successor order over the already-eligible set (M2-04 ranking
   * in M2-08 wiring). Default: input order. Never receives an ineligible candidate.
   */
  successorOrder?: ((eligibleCandidates: Candidate[]) => Candidate[]) | undefined;
}

export type LeadershipAction = 'acquired' | 'kept' | 'transferred' | 'vacant';

/** Outcome of one `reconcileLeadership` pass. */
export interface LeadershipOutcome {
  action: LeadershipAction;
  holder: string | null;
  token: number | null;
  reason?: string[];
}

/** The stored plans/review queue a new leader resumes from — store rows only. */
export interface StoredQueueSnapshot {
  tasks: TaskRow[];
  queuedReviews: StoredReview[];
}

/** A leadership option failed validation. */
export class LeadershipError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LeadershipError';
  }
}

const DEFAULT_LEASE_TTL_MS = 60_000;
const DEFAULT_MIN_HOLD_MS = 300_000;

function ownerFor(candidate: Candidate): string {
  return candidate.account?.id
    ? `${candidate.provider}/${candidate.model}/${candidate.account.id}`
    : `${candidate.provider}/${candidate.model}`;
}

function configOf(store: Store, projectId: string, deps: LeadershipDeps): LeadershipConfig {
  const stored = store.getLeadershipConfig(projectId);
  if (stored) return stored;
  return {
    projectId,
    candidateIds: null,
    minHoldMs: deps.minHoldMs ?? DEFAULT_MIN_HOLD_MS,
    leaseTtlMs: deps.leaseTtlMs ?? DEFAULT_LEASE_TTL_MS,
    updatedAt: 0,
  };
}

function eligibilityContext(
  projectId: string,
  deps: LeadershipDeps,
  nowMs: number,
): EligibilityContext {
  const over = deps.eligibilityFor?.(projectId) ?? {};
  return {
    role: over.role ?? 'architect',
    minContext: over.minContext ?? 0,
    requireReasoning: over.requireReasoning,
    now: over.now ?? nowMs,
    policy: over.policy ?? { spend: 'free-only', approvedUnknown: new Set<string>() },
    project: over.project ?? { trainingConsent: false },
  };
}

interface EvaluatedCandidate {
  candidate: Candidate;
  id: string;
  eligible: boolean;
  reasons: Reason[];
}

/**
 * Evaluate every candidate with `eligible()` and order the eligible ones by
 * succession: the configured named order (skipping ineligible candidates), or
 * the injected successor-order seam in automatic mode. Returns the ordered
 * eligible list plus per-candidate ineligibility reasons by owner id.
 */
function evaluateCandidates(
  candidates: readonly Candidate[],
  config: LeadershipConfig,
  ctx: EligibilityContext,
): { orderedEligible: EvaluatedCandidate[]; reasonsById: Map<string, Reason[]> } {
  const evaluated: EvaluatedCandidate[] = candidates.map((candidate) => {
    const result = eligible(candidate, ctx);
    return { candidate, id: ownerFor(candidate), eligible: result.eligible, reasons: result.reasons };
  });
  const reasonsById = new Map(evaluated.map((e) => [e.id, e.reasons]));
  const eligibleOnly = evaluated.filter((e) => e.eligible);
  if (config.candidateIds !== null) {
    const indexOf = (id: string): number => {
      const idx = config.candidateIds?.indexOf(id) ?? -1;
      return idx === -1 ? Number.MAX_SAFE_INTEGER : idx;
    };
    const named = eligibleOnly
      .filter((e) => (config.candidateIds?.includes(e.id) ?? false))
      .sort((a, b) => indexOf(a.id) - indexOf(b.id));
    const unlisted = eligibleOnly.filter((e) => !(config.candidateIds?.includes(e.id) ?? false));
    return { orderedEligible: [...named, ...unlisted], reasonsById };
  }
  return { orderedEligible: eligibleOnly, reasonsById };
}

/** Apply an automatic successor order to already-eligible candidates only. */
function automaticOrder(
  orderedEligible: EvaluatedCandidate[],
  deps: LeadershipDeps,
): EvaluatedCandidate[] {
  if (!deps.successorOrder) return orderedEligible;
  const byId = new Map(orderedEligible.map((e) => [e.id, e]));
  const ranked = deps.successorOrder(orderedEligible.map((e) => e.candidate));
  const out: EvaluatedCandidate[] = [];
  for (const candidate of ranked) {
    const entry = byId.get(ownerFor(candidate));
    if (entry && !out.includes(entry)) out.push(entry);
  }
  for (const entry of orderedEligible) {
    if (!out.includes(entry)) out.push(entry);
  }
  return out;
}

function successor(
  evaluated: EvaluatedCandidate[],
  config: LeadershipConfig,
  deps: LeadershipDeps,
): EvaluatedCandidate | null {
  const ordered =
    config.candidateIds !== null ? evaluated : automaticOrder(evaluated, deps);
  return ordered[0] ?? null;
}

/**
 * Reconcile one project's leadership lease: acquire (first ever), renew in
 * place (live eligible holder), keep, transfer (holder ineligible, lease
 * expired, or anti-flap successor after the hold), or vacate (no eligible
 * candidate) — each transition in one store transaction with its
 * `leadership.*` event. A vacancy is recorded once per vacancy; repeated
 * passes while vacant change nothing.
 *
 * R-N13 F8: a live eligible holder renews in place here (same token, no
 * history row) so the scheduler tick — which runs every second, far more
 * often than the lease TTL — keeps the lease alive instead of letting it
 * expire and transferring it to the same holder with `lease-expired`
 * churn (epochs 6→12 in R-K20 evidence).
 */
export function reconcileLeadership(store: Store, projectId: string, deps: LeadershipDeps): LeadershipOutcome {
  if (!projectId?.trim()) throw new LeadershipError('projectId is required');
  const now = deps.now ?? Date.now;
  const ts = now();
  const config = configOf(store, projectId, deps);
  const ctx = eligibilityContext(projectId, deps, ts);
  const { orderedEligible, reasonsById } = evaluateCandidates(deps.candidates, config, ctx);
  const next = successor(orderedEligible, config, deps);
  const lease = store.currentLeadershipLease(projectId);
  const ttlMs = config.leaseTtlMs;

  const recordVacancy = (formerHolder: string | null, formerToken: number | null): LeadershipOutcome => {
    const transitioned = store.recordLeadershipVacancy(projectId);
    if (!transitioned) {
      return { action: 'vacant', holder: null, token: lease ? lease.token : null };
    }
    const reasons: Record<string, string[]> = {};
    for (const [id, reasonsForId] of reasonsById) reasons[id] = [...reasonsForId];
    store.appendEvent({
      projectId,
      kind: 'leadership.vacant',
      actor: 'scheduler',
      payload: { formerHolder, formerToken, reasons },
    });
    return { action: 'vacant', holder: null, token: lease ? lease.token : null };
  };

  // No live lease: acquire, transfer after expiry, or record/keep the vacancy.
  if (!lease || lease.holder === null || lease.expiry <= ts) {
    if (!next) {
      if (!lease) {
        // First-ever reconcile with nobody eligible: record the vacancy once.
        return recordVacancy(null, null);
      }
      if (lease.holder !== null) {
        // Expired holder and no successor: the vacancy transition.
        return recordVacancy(lease.holder, lease.token);
      }
      return { action: 'vacant', holder: null, token: lease.token };
    }
    const acquired = store.acquireLeadershipLease({ projectId, holder: next.id, ttlMs });
    if (!acquired) {
      const current = store.currentLeadershipLease(projectId);
      return { action: 'kept', holder: current?.holder ?? null, token: current?.token ?? null };
    }
    if (lease && lease.holder !== null) {
      store.appendEvent({
        projectId,
        kind: 'leadership.transferred',
        actor: 'scheduler',
        payload: {
          fromHolder: lease.holder,
          toHolder: next.id,
          fromToken: lease.token,
          toToken: acquired.token,
          reason: 'lease-expired',
        },
      });
      return { action: 'transferred', holder: next.id, token: acquired.token, reason: ['lease-expired'] };
    }
    store.appendEvent({
      projectId,
      kind: 'leadership.acquired',
      actor: 'scheduler',
      payload: { holder: next.id, token: acquired.token, reason: 'acquired' },
    });
    return { action: 'acquired', holder: next.id, token: acquired.token };
  }

  // Live lease held.
  const holder = lease.holder;
  const holderReasons = reasonsById.get(holder);
  const holderEligible = holderReasons === undefined ? false : holderReasons.length === 0;

  if (!holderEligible) {
    // Ineligible leader: hand over immediately (the hold never traps).
    if (!next) {
      return recordVacancy(holder, lease.token);
    }
    const transferred = store.transferLeadershipLease({
      projectId, fromHolder: holder, fromToken: lease.token, toHolder: next.id, ttlMs,
    });
    if (!transferred) {
      const current = store.currentLeadershipLease(projectId);
      return { action: 'kept', holder: current?.holder ?? null, token: current?.token ?? null };
    }
    const reason = holderReasons && holderReasons.length > 0 ? [...holderReasons] : ['ineligible'];
    store.appendEvent({
      projectId,
      kind: 'leadership.transferred',
      actor: 'scheduler',
      payload: {
        fromHolder: holder,
        toHolder: next.id,
        fromToken: lease.token,
        toToken: transferred.token,
        reason,
      },
    });
    return { action: 'transferred', holder: next.id, token: transferred.token, reason };
  }

  // Live eligible holder renews in place (F8): same fencing token, no
  // history row. The tick cadence runs far more often than the TTL, so
  // renew only once less than half the TTL remains — ticks in between are
  // `kept` with no store write (≈2 renewals per TTL, not one per tick).
  // A live holder therefore never reaches the expired branch above.
  if (lease.expiry - ts < ttlMs / 2) {
    const renewed = store.renewLeadershipLease(projectId, holder, lease.token, ttlMs);
    if (!renewed) {
      const current = store.currentLeadershipLease(projectId);
      return { action: 'kept', holder: current?.holder ?? holder, token: current?.token ?? lease.token };
    }
  }

  // Eligible holder: anti-flap — an earlier successor displaces only after the hold.
  if (next && next.id !== holder) {
    const holdExpired = ts - lease.acquiredAt >= config.minHoldMs;
    if (holdExpired) {
      const transferred = store.transferLeadershipLease({
        projectId, fromHolder: holder, fromToken: lease.token, toHolder: next.id, ttlMs,
      });
      if (transferred) {
        store.appendEvent({
          projectId,
          kind: 'leadership.transferred',
          actor: 'scheduler',
          payload: {
            fromHolder: holder,
            toHolder: next.id,
            fromToken: lease.token,
            toToken: transferred.token,
            reason: 'succession',
          },
        });
        return { action: 'transferred', holder: next.id, token: transferred.token, reason: ['succession'] };
      }
    }
  }
  return { action: 'kept', holder, token: lease.token };
}

/**
 * Renew the leadership lease with the current token (the holder's heartbeat);
 * `null` when refused. The token never changes on renewal.
 */
export function renewLeadership(
  store: Store,
  projectId: string,
  holder: string,
  token: number,
  deps: LeadershipDeps,
) {
  const config = configOf(store, projectId, deps);
  return store.renewLeadershipLease(projectId, holder, token, config.leaseTtlMs);
}

/**
 * Voluntarily release leadership with the current token; records
 * `leadership.vacant` once. `false` when the (holder, token) is not current.
 */
export function releaseLeadership(
  store: Store,
  projectId: string,
  holder: string,
  token: number,
  deps: LeadershipDeps,
): boolean {
  void deps;
  const released = store.releaseLeadershipLease(projectId, holder, token);
  if (!released) return false;
  const lease = store.currentLeadershipLease(projectId);
  store.appendEvent({
    projectId,
    kind: 'leadership.vacant',
    actor: holder,
    payload: { formerHolder: holder, formerToken: token, token: lease?.token ?? token, reasons: {} },
  });
  return true;
}

/**
 * Leadership fence guard (controller-recovery "Stale-writer refusal" applied to
 * the leadership lease): throws `StaleTokenError`, counts the refusal and
 * records a `stale-writer` event when the token is not current.
 */
export function assertLeadershipFenced(store: Store, projectId: string, holder: string, token: number): void {
  store.assertLeadershipFenced(projectId, holder, token);
}

/**
 * The stored state a new leader resumes from: the project's tasks and queued
 * (unverdicted) reviews, read from the store alone. Anything only in a former
 * leader's context does not exist here (DW-010).
 */
export function storedQueueSnapshot(store: Store, projectId: string): StoredQueueSnapshot {
  const tasks = store.listTasks(projectId);
  const queuedReviews = store
    .listReviews(projectId)
    .filter((review) => review.verdict === null);
  return { tasks, queuedReviews };
}
