## MODIFIED Requirements

### Requirement: Concurrency recommendation never exceeds the configured caps

The recommended worker count SHALL NOT exceed the configured maximum, SHALL be lowered when free RAM is low, and SHALL carry reasons naming each constraint applied. The RAM bound SHALL be `running + floor((free − reserve) / workerMemoryMb)`, minimum 1, with a 2048 MB reserve. (DW-016, DW-021, ADR-023, ADR-031)

#### Scenario: Ample RAM recommends the capped maximum

- **WHEN** caps allow at most 4 workers and the fixture reports 16384 MB free RAM
- **THEN** the recommendation is 4 workers with a reason naming the cap as the binding constraint

#### Scenario: Low RAM lowers the worker count below the cap

- **WHEN** caps allow at most 4 workers, nothing runs and the fixture reports 4096 MB free RAM
- **THEN** the recommendation is 2 workers with a reason naming free RAM as the binding constraint

#### Scenario: Running workers are not counted twice

- **WHEN** caps allow at most 2 workers, 1 attempt runs and the fixture reports 6100 MB free RAM
- **THEN** the recommendation is 2 workers, so a second attempt may start

#### Scenario: A configured budget changes the RAM bound

- **WHEN** caps allow at most 4 workers, nothing runs, `workerMemoryMb` is 2048 and the fixture reports 6144 MB free RAM
- **THEN** the recommendation is 2 workers and the reason names 2048 MB per worker

#### Scenario: Cap of one is never exceeded

- **WHEN** caps allow at most 1 worker and the fixture reports 32768 MB free RAM
- **THEN** the recommendation is 1 worker, never more

## ADDED Requirements

### Requirement: Per-worker memory budget is user configuration

`workerMemoryMb` SHALL default to 1024 MB, SHALL have a minimum of 256 and SHALL be user-only, because a lower value raises parallelism. (DW-021, ADR-031)

#### Scenario: A repository file cannot lower the per-worker budget

- **WHEN** a repository configuration file sets `workerMemoryMb`
- **THEN** the value is refused as user-only and the user value stays in effect
