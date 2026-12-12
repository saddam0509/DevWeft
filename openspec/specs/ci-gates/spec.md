# ci-gates Specification

## Purpose
CI jobs in `.github/workflows/ci.yml` that gate deterministic, zero-token test
suites so regressions cannot land unnoticed (DW-022, DW-024; IMPL-AUDIT-04).

## Requirements

### Requirement: Deterministic watchdog suite is a named CI gate

CI SHALL include a dedicated lightweight job named `watchdog` that runs the
deterministic zero-token watchdog unittest suite
(`python3 -m unittest scripts.ops.test_devweft_watchdog`) on `ubuntu-latest`
without Node/npm, network access beyond the checkout, AI calls, secrets, or
paid services (DW-013, DW-022, DW-023, DW-024; ADR-040).

#### Scenario: Watchdog suite passes in CI

- **WHEN** a pull request or a push to `docs/foundation` triggers CI
- **THEN** the `watchdog` job SHALL run the unittest suite
- **AND** the job SHALL fail if any test fails

#### Scenario: Suite stays deterministic and token-free

- **WHEN** the `watchdog` job runs
- **THEN** it SHALL NOT require Node, npm, secrets, network services, or paid calls
- **AND** it SHALL complete using only the checked-out repository and the standard library

#### Scenario: Workflow hygiene is preserved

- **WHEN** the workflow is reviewed
- **THEN** every `uses:` step SHALL be a SHA-pinned official action
- **AND** the workflow SHALL NOT use `pull_request_target` or read any `secrets.`
