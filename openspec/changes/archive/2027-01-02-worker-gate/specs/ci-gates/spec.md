## ADDED Requirements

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
