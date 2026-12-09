# Proposal

## Why

DW-007 lets the user pick one or more architects (or let DevWeft pick) without requiring any particular provider. DW-008 assigns work by merit within the eligible set. DW-010 requires safe leadership handover when the architect's quota runs out. The existing specs cover `eligible()` and "work continues without an architect", but not how architects are chosen, how a deputy takes over, or how merit ranks candidates. EXECUTION.md scenario 2 depends on this.

## What Changes

- **architect-leadership:**
  - Each project has a leadership configuration: user-named architect candidates in order, or automatic selection. A deputy is optional.
  - Exactly one leader holds a fenced leadership lease, using the same fencing mechanism as task leases.
  - Handover happens when the leader becomes ineligible: limit pause, signed out, or denied. The lease passes to the next eligible candidate, and a `leadership.transferred` event records the reason.
  - The new leader resumes from stored state only (plans, reviews in queue). It does not inherit unrecorded decisions.
  - With no eligible leader, the existing "work continues without an architect" rule applies. No new architectural decisions are made.
  - When a candidate becomes eligible again, it may lead again at the next handover point. Leadership does not flap: a minimum hold time applies.
- **merit-ranking:**
  - Rank eligible candidates for a role using declared, inspectable inputs:
    - the task's required capabilities;
    - catalogue data (context, reasoning, tool calls);
    - recorded outcomes per role (review pass rate);
    - user preference order;
    - current account headroom.
  - Ranking never makes an ineligible candidate eligible. Ties are broken deterministically. The ranking is explainable (`explain` shows each input's contribution).
  - In free-only, single-model mode the ranking reduces to that one model, run sequentially.

## Capabilities

### New Capabilities

- `architect-leadership`: leadership configuration, leadership lease, handover, no-leader behaviour, anti-flap.
- `merit-ranking`: ranking inputs, determinism, explanation, interaction with eligibility.

### Modified Capabilities

- (none). The `task-lifecycle` rule "Work continues without an architect" is referenced, not changed.

## Shared contracts

Owned here:

- `rank(candidates, ctx) -> [{ candidate, score, contributions: { input: number } }]`. `candidates` must already have passed `eligible()`. The order is stable for equal input.
- The leadership lease `{ projectId, holder: candidateId, token, expiresAt }`, under the same fencing rules as task leases.
- Event kinds `leadership.acquired`, `leadership.transferred` and `leadership.vacant`.

Consumed:

- `eligible()`, the candidate shape and `ctx` (capability `provider-eligibility`).
- Account limit readings (capability `provider-accounts`).
- Fencing and reconciliation (capability `controller-recovery`).
- The task-lifecycle rules.

## Impact

- Future `Leadership` and `Ranking` modules, and a `leadership` table. No dependency.
- M0: documentation only.

## Traceability

- PRD: DW-007, DW-008, DW-010.
- ADRs: ADR-021, ADR-017, ADR-015.
- GitHub issue: #9.
- EXECUTION.md scenarios: 2 (quota exhaustion transfers leadership; both unavailable, ready tasks still finish), 4 (free-only single model).

## Out of scope

Multi-architect consensus or voting. Model benchmarking. Paid fallback, which is never added.

## Owner approval required

None.

## Acceptance criteria

1. Handover scenarios:
   - the leader hits a limit and the deputy takes over with a new token, after which the stale leader's writes are refused;
   - no deputy is eligible: the work-continues rule applies and the vacancy is recorded;
   - the old leader recovers: anti-flap applies.
2. Ranking scenarios: deterministic order, explained contributions, an ineligible high-merit candidate excluded, free-only single model.
3. The new leader uses only stored state; there is no scenario where it relies on unrecorded context.
4. The contracts appear verbatim in design.md.
5. `openspec validate architect-leadership --strict` passes.
