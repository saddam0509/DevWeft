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

- **WHEN** a pull request or a push to `dev` triggers CI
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

### Requirement: Worker gate before architect review
A deterministic worker gate SHALL run typecheck, lint, boundaries, OpenSpec validation, changed-file tests, allowed-files, docs UI-string, route-registration, secret, report and browser-smoke checks, print one PASS or FAIL line per check, and exit non-zero on any failure (DW-022, ADR-039).

#### Scenario: Unregistered route is caught
- **WHEN** a worker adds a handler path that the API route table does not contain
- **THEN** the route check fails and names the path

#### Scenario: Invented UI text is caught
- **WHEN** a changed docs page names button text that no source file contains
- **THEN** the docs check fails and names the text and the page

#### Scenario: All checks pass
- **WHEN** every check passes
- **THEN** the gate exits 0 and prints one PASS line per check

### Requirement: Worker gate runs in CI and on worker reports
CI SHALL run the worker gate on every push to `dev`, without allowed-files checks, and the watchdog SHALL run it once per new worker report and message the lease holder with the summary only (ADR-039, DW-017).

#### Scenario: Watchdog summary
- **WHEN** a worker writes its report
- **THEN** the watchdog runs the gate once and sends one message with the PASS/FAIL lines, without approving anything
