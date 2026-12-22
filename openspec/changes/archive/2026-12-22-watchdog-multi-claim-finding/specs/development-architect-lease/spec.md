## ADDED Requirements

### Requirement: A worker holding several claims is reported

The watchdog SHALL report, once per session and task set, any non-architect session that holds more than one in-progress non-REVIEW task, naming the tasks; it SHALL NOT release, claim or finish tasks itself (ADR-039).

#### Scenario: Two claims by one worker

- **WHEN** a worker session holds two in-progress IMPL tasks
- **THEN** the lease holder receives one `multi-claim` notice naming both tasks, and it is not repeated while the set is unchanged

#### Scenario: Architect review claims are exempt

- **WHEN** the lease holder holds several REVIEW tasks
- **THEN** no `multi-claim` notice is raised
