# CI gates delta

## ADDED Requirements

### Requirement: Real-OS store recovery suites in CI

CI SHALL run the store backup, recovery, portability and controller-lock suites
on Windows and macOS in the existing multi-OS job, and SHALL run the sandbox
and store recovery suites in an Ubuntu job that installs bubblewrap. A failure
in either job SHALL fail CI. (ADR-023, ADR-028; DW-002)

#### Scenario: Windows and macOS run the store suites

- **WHEN** the multi-OS job runs on `windows-latest` or `macos-latest`
- **THEN** the backup, recovery, CLI recovery and recovery-route tests run on
  that real OS

#### Scenario: Bubblewrap job proves real isolation

- **WHEN** the isolation job runs on Ubuntu
- **THEN** bubblewrap is installed first and the sandbox suite passes with real
  isolation, alongside the store backup and recovery tests and the drill

### Requirement: Store performance gate

CI SHALL run a store performance measurement and A/B it against recorded
budgets. While no budget is recorded, the gate SHALL print the measured values
and exit clean. A metric over its recorded budget SHALL fail the gate. (ADR-028;
DW-002)

#### Scenario: No budget means report only

- **WHEN** the gate runs with an empty budget
- **THEN** it prints the measured open, insert, check and snapshot times and
  exits 0

#### Scenario: A recorded budget is enforced

- **WHEN** a metric exceeds its recorded budget
- **THEN** the gate exits non-zero and names that metric
