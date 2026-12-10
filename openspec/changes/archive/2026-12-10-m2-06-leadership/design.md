# Design: M2-06 architect leadership lease

## Context

Consumes, without redefining: `eligible()` and the `Candidate` shape (`provider-eligibility`), the
task-lease fencing pattern and append-only events (`store`, ADR-017), the stale-writer rule
(`controller-recovery`), and the "work continues without an architect" rule (`task-lifecycle`).
M2-04 merit ranking lands in a parallel worktree, so automatic succession takes an injected
successor-order seam; M2-08 wires production ranking later. D2 keeps named-order succession inside
this change so `architect-leadership` is implementable now. Migrations are reserved per task
(DEVELOPMENT-PLAN.md): M2-06 is version 6, applied after 1–5 on any branch.

## Decisions

### D1. One row per project; token monotonic per project

`leadership_leases(project_id PK, holder, token, expiry, acquired_at, renewed_at, updated_at)` —
exactly one row per project, so "exactly one leader" is a schema fact, not a convention. The token
starts at 1 and strictly increases on every acquisition or transfer; it is never reused, even after
release or vacancy (the row persists with `holder NULL`). Acquisition and transfer are
compare-and-set on the current `(holder, token)` inside one `BEGIN IMMEDIATE` transaction, mirroring
task leases. Renewal extends `expiry` with the current token, token unchanged.

### D2. Config stored per project; automatic order is an injected seam

`leadership_configs(project_id PK, candidate_ids_json, min_hold_ms, lease_ttl_ms, updated_at)`.
`candidate_ids_json` is `null` for automatic selection, else the ordered named list (empty list is
refused). `setLeadershipConfig` upserts and validates: non-empty project id, no duplicate or blank
ids, positive `minHoldMs`/`leaseTtlMs` when present. Candidate ids are the `ownerFor` strings
(`provider/model[/account]`), so config, lease holder, and events share one identity vocabulary.

Named succession: the configured order, skipping ineligible candidates. Automatic succession: the
injected `successorOrder` seam (default: eligible candidates eligible()-filtered in input order),
which M2-08 replaces with M2-04's `rank()` over the eligible set. `eligible()` always runs first;
ranking never runs on an ineligible candidate.

### D3. Single reconcile path: acquire, transfer, vacate, reclaim

`reconcileLeadership(store, projectId, deps)` is the only state-changing entry point besides
`renewLeadership` and `releaseLeadership`:

1. Read config (default: automatic, defaults below) and the current lease row.
2. Evaluate every candidate with `eligible()` (role `architect`); collect per-candidate reasons.
3. No live lease (none, expired, or holder NULL):
   - eligible successor exists → acquire with token `max+1`; `leadership.acquired` (first ever) or
     `leadership.transferred` with reason `lease-expired` (an expired holder existed);
   - none eligible → if a holder existed, clear it and record `leadership.vacant` once with reasons;
     if already vacant, no-op (no duplicate event).
4. Live lease, holder still eligible → keep (renewal is the holder's heartbeat, not reconcile's).
   - **Anti-flap:** a different candidate earlier in succession order never displaces an eligible
     holder before `minHoldMs` since `acquired_at`; after the hold, at a reconcile pass, leadership
     passes to the earlier candidate with reason `succession`.
5. Live lease, holder ineligible → transfer immediately (hold never traps): next eligible in
   succession order with a new token, `leadership.transferred` carrying the holder's ineligibility
   reasons as the reason; none eligible → clear holder (token retained), `leadership.vacant` once.

Every transition is one transaction: CAS update + event append + refusal counting cannot interleave.
`assertLeadershipFenced` mirrors `assertFenced`: a stale/expired/released token throws
`StaleTokenError`, counts the refusal, and appends `stale-writer`, changing no other state.

### D4. Store accessors live in the store; policy lives in `leadership`

Store (this change, migration 6): `get/setLeadershipConfig`, `currentLeadershipLease` (newest row),
`acquireLeadershipLease`, `transferLeadershipLease`, `renewLeadershipLease`,
`releaseLeadershipLease`, `vacateLeadershipLease`, `assertLeadershipFenced`, plus
`listLeadershipLeases()` and `listLeadershipConfigs()` scans for restart reconciliation — the same
shape as `listExpiredLeases`/`listOpenAttempts`. The `leadership` module owns candidate evaluation,
succession order, anti-flap, and event payloads; it never touches SQL.

### D5. Controller wiring: reconcile on restart and tick; vacancy never blocks work

`createController` accepts `leadership?: LeadershipOptions` (`now`, `leaseTtlMs`, `minHoldMs`,
`successorOrder`, `eligibilityFor`). On construction it runs one leadership reconcile per configured
project (restart behaviour). `tick()` reconciles leadership for every configured project before
leasing: ready tasks keep leasing to eligible workers while vacant, and queued reviews stay queued —
`recordReview` refuses while the project is vacant (no leader, no new architectural decision),
leaving the task `awaiting-review`. `reconcileStartup` also reconciles leadership after attempt
reconciliation when controller leadership options are present.

### D6. Defaults and settled open questions

- **`minHoldMs` default: 300_000 (5 minutes).** Minutes, not seconds, per the archived design's
  steer; per-project Config overrides. Settled here (not deferred) because D5's tests need a value.
- **Ranking weights / minimum sample:** not this change (M2-04). The seam consumes an order only.
- **DW-007 "multiple architects":** read as sequentially replaceable leaders (named succession),
  per the archived design; unchanged.
- **Renewal interval:** the holder renews with its token at its own cadence; `leaseTtlMs` default
  60_000 ms matches task leases. The interval value itself stays Config for M2-08; only the default
  is fixed here, so expiry behaviour is specified without inventing a heartbeat scheduler.

## Risks

- Migration 6 on a base at version 3: parallel M2-01 (v4) / M2-03 (v5) branches merge first; v6 then
  applies cleanly. Existing tests hard-asserting schema v3 are updated to 6 as a forced consequence.
- Automatic order via seam could diverge from M2-04 ranking intent → M2-08 swaps the seam; the
  contract (eligible-only, deterministic) already matches `merit-ranking`.
- `recordReview` refusal while vacant could surprise → it is the living spec's "no new architectural
  decisions"; the refusal is recorded honestly, never silently dropped.
