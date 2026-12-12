## ADDED Requirements

### Requirement: Watchdog regressions are gated in CI

The deterministic unittest suite for `scripts/ops/devweft_watchdog.py` SHALL run
as a named CI gate on every pull request and push to the integration branch, so
a quota, lease, or failover regression cannot land unnoticed (DW-024, DW-022;
ADR-040; IMPL-AUDIT-04 FINDINGS F5(a)).

#### Scenario: A failing watchdog test blocks the change

- **WHEN** a change to the watchdog or its tests breaks a unittest case
- **THEN** the `watchdog` CI job SHALL fail
- **AND** the change SHALL NOT be considered green until the suite passes

#### Scenario: The gate adds no cost or nondeterminism

- **WHEN** the watchdog gate runs
- **THEN** it SHALL remain deterministic and zero-token: no AI calls, no network
  services, and no paid services
