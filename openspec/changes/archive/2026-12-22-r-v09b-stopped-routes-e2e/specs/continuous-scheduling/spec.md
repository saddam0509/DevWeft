## ADDED Requirements

### Requirement: Work continues with every architect paused

When every architect tier is limit-paused, the scheduler SHALL still launch ready tasks on eligible worker routes, and `architect status` SHALL report no active architect and name the pause.

#### Scenario: All architects unavailable

- **WHEN** each architect account is limit-paused and a worker route is eligible
- **THEN** ready tasks launch on the worker route and reach awaiting-review

### Requirement: Stopped free routes never fall back to paid

Under free-only spend, when every free route is limit-paused, ready tasks SHALL stay ready with no attempt launched, and the events SHALL record the limit pause and a quota wait.

#### Scenario: Only a paid route remains

- **WHEN** the free route is limit-paused and a priced route is reachable
- **THEN** no attempt launches and the task stays ready
