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

### Requirement: Workflow security audit is a named CI gate

CI SHALL include a job named `workflow-audit` that runs a pinned zizmor
version over `.github/workflows/` and fails on any finding of medium or higher
severity. The job SHALL use only a read-only token and add no third-party
action (DW-022, DW-024; ADR-028 owner approval OA-49).

#### Scenario: A risky workflow change fails CI

- **WHEN** a change adds an `actions/checkout` step without `persist-credentials: false`
- **THEN** the `workflow-audit` job SHALL report a medium finding
- **AND** the job SHALL fail

#### Scenario: Clean workflows pass

- **WHEN** the workflows have no medium or higher findings
- **THEN** the `workflow-audit` job SHALL pass

### Requirement: Workflows do not keep credentials or caches they do not need

Every `actions/checkout` step SHALL set `persist-credentials: false`, and the
tag-driven release workflow SHALL build without restoring a dependency cache.

#### Scenario: Release artefacts are built from a clean install

- **WHEN** the release workflow runs for a tag
- **THEN** dependencies SHALL be installed with `npm ci` without a restored cache
