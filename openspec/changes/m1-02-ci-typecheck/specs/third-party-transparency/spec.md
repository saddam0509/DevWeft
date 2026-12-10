## MODIFIED Requirements

### Requirement: CI refuses a disallowed or undetectable licence

The CI licence check SHALL refuse a new dependency whose licence is not on the ADR-028 allowlist (MIT, Apache-2.0, BSD, ISC, MPL-2.0) or whose licence cannot be detected. (DW-001; ADR-028)

#### Scenario: A disallowed licence fails the check

- **WHEN** a fixture manifest adds a dependency licensed GPL-3.0-only
- **THEN** the check fails and names the dependency and its licence

#### Scenario: An undetectable licence fails the check

- **WHEN** a fixture manifest adds a dependency with no detectable licence
- **THEN** the check fails naming that dependency

#### Scenario: An allowed licence passes the check

- **WHEN** a fixture manifest adds a dependency licensed MIT
- **THEN** the check passes for that dependency

#### Scenario: CI runs the licence gate on every pull request

- **WHEN** a pull request adds an exact-pinned devDependency and CI runs
- **THEN** the licence check runs as a required gate and the new dependency's licence is recorded in the change design
