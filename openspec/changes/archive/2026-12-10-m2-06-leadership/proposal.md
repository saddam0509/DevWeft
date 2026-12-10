## Why

M1 ships task leases and restart reconciliation, but no per-project architect leader: nothing fences
architect decisions to one holder, resumes a successor from stored state, or records a vacancy when no
architect is eligible (DW-007, DW-010; ADR-017, ADR-021). M2-06 implements the living
`architect-leadership` spec over the store's existing fencing-token lease pattern.

## What changes

- Per-project leadership config and a one-row-per-project fenced leadership lease (store migration 6).
- A `leadership` module that acquires, renews, transfers, and vacates the lease using `eligible()`
  from `models`, with anti-flap hold, expiry, restart reconciliation, and `leadership.*` events.
- Controller wiring: startup passes through leadership reconciliation and `tick()` reconciles; the
  scheduler still leases ready work with no leader and records no architectural decision for queued
  reviews while vacant. M2-04 provides merit ranking in a parallel worktree; automatic succession
  consumes a successor-order seam until that lands.

## Traceability

- PRD: DW-007, DW-010.
- ADR-017 (store, fencing, CAS), ADR-021 (eligibility), ADR-038 (integration-first), ADR-039 (queue).
- Living specs: `architect-leadership`, plus `controller-recovery` and `store` lease clauses.
- EXECUTION.md scenarios 2 and 4. GitHub issue #37.

## Out of scope and approval

Agent launches, catalogue/account evidence production, ranking internals, and serve wiring belong to
their own changes. No new dependency, credential, network call, or config change; no owner approval
beyond the granted M2 opening.
