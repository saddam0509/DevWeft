## ADDED Requirements

### Requirement: Live attempts keep their task lease
While an attempt's worker process is live and not stalled, the dispatcher SHALL renew that task's lease, with the attempt's fencing token and the lease's lifetime, before each scheduler expiry sweep. A worker that has exited or been stopped as stalled SHALL NOT be renewed, so expiry and retry behave as before. (DW-014; R-C01)

#### Scenario: Live attempt renews its lease
- **WHEN** a worker keeps producing output for twice the lease lifetime
- **THEN** the task stays `running` under its first lease, no `lease-expiry` transition is recorded, and no second worker is launched
