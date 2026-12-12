# Spec Delta

## ADDED Requirements

### Requirement: Leadership events never stall the scheduler tick

Leadership reconciliation (acquire, transfer, renew, vacancy) SHALL complete without delaying,
skipping or aborting the scheduling phases of the same tick: a vacancy, a contested transfer, or
an expired leadership lease SHALL NOT prevent lease-expiry sweeps, draft promotion, retry
exhaustion or leasing of runnable tasks in that tick. (DW-009, DW-010; ADR-017, ADR-021)

#### Scenario: Vacancy tick still leases ready work

- **WHEN** leadership becomes vacant in a tick where a `ready` task is runnable
- **THEN** the scheduler still leases the task that tick and records `leadership.vacant` once for the vacancy

#### Scenario: Transfer tick still sweeps and leases

- **WHEN** leadership transfers because the former leader became ineligible and an expired lease awaits sweep
- **THEN** both the transfer (new fencing token) and the expiry sweep + leasing complete in the same tick

#### Scenario: Reviews wait, work does not

- **WHEN** no leader is eligible and work is `awaiting-review` while other tasks are `ready`
- **THEN** reviews stay queued with no architectural decision recorded, and the ready tasks still lease and may complete into the review queue
