## MODIFIED Requirements

### Requirement: Spawned worker model is verified before work proceeds

After spawning a worker, the watchdog SHALL verify within a bounded wait that the session runs `omniroute/coding-free-fallback`, using the exact model label shown for the session; an unobservable model after the wait SHALL NOT pass. A spawn-phase mismatch SHALL be retried automatically once; a repeat escalates (ADR-039, ADR-040).

#### Scenario: Correct model verified

- **WHEN** a spawned worker session shows the `omniroute/coding-free-fallback` label
- **THEN** the launch stands and the worker proceeds

#### Scenario: Wrong model fails closed

- **WHEN** a spawned worker session shows any other model label, or no label within the bounded wait
- **THEN** the watchdog kills and archives that session and logs `dispatch-model-mismatch` with the observed model before any retry

#### Scenario: First spawn mismatch retries once

- **WHEN** the first model mismatch of a dispatch entry happens at spawn
- **THEN** the entry returns to the queue and relaunches through the normal launch gates, and the architect is told once that it is retrying

#### Scenario: Mismatch notifies the architect once and spends recovery

- **WHEN** a second model mismatch on the same entry is handled
- **THEN** the entry is escalated with no relaunch, the lease holder is notified once, and every mismatch counts toward the task recovery limit
