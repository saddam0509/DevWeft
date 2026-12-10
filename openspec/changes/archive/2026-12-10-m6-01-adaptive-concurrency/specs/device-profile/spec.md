## ADDED Requirements

### Requirement: Scheduler adapts live worker concurrency to the device
On every scheduler tick the controller SHALL recompute the worker recommendation from live free RAM, CPU count and load average, within `maxWorkers`, and SHALL lease new tasks only while running attempts are below it. Shrinking SHALL never stop a running worker. Each change SHALL be recorded with its reasons. (DW-016; DW-021; ADR-023)

#### Scenario: Free memory allows more workers
- **WHEN** the recommendation rises from 1 to 3 and five tasks are ready
- **THEN** the next tick leases up to two more tasks, so three attempts run

#### Scenario: Memory pressure stops new leases without killing workers
- **WHEN** three attempts run and free RAM drops so the recommendation is 1
- **THEN** no new task is leased, the three running workers continue, and a concurrency-change event names free RAM

#### Scenario: High CPU load holds the count
- **WHEN** the one-minute load average per CPU is at or above 0.9
- **THEN** the recommendation does not exceed the number of running attempts, with a reason naming CPU load
