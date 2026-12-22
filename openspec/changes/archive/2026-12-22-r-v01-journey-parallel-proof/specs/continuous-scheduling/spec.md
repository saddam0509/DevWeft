## ADDED Requirements

### Requirement: Parallel workers are proven from scheduler events

The stand-in journey SHALL prove that two workers ran at the same time from the controller's events (each first attempt launched before either first attempt exited), not from files shared between workers, because sandboxed workers have private temporary and home folders. (DW-007; ADR-039)

#### Scenario: Two tasks run in parallel under the sandbox

- **WHEN** two ready tasks are dispatched with `maxWorkers: 2` and sandboxed stand-in agents
- **THEN** both commit, and the later first `attempt-launched` precedes the earlier first `attempt-exited`

#### Scenario: Sequential runs are not mistaken for parallel

- **WHEN** the same journey runs with `maxWorkers: 1`
- **THEN** the parallel assertion fails
