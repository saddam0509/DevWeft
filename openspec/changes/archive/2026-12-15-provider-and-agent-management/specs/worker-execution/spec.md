# worker-execution Specification

## ADDED Requirements

### Requirement: Custom CLI agents start only through the leased sandbox path

A `custom-cli` agent SHALL start only via the existing `ExecutionBackend` for a current lease, with its argv template as an argv array (never a shell string, `shell: false`), the executable at an absolute owner-owned, not group/world-writable path (no PATH lookup), the sandbox environment allowlist with no vault/token variables, and a level no weaker than the configured floor; no other start path SHALL exist. (UF-08; DW-009; ADR-038, ADR-022)

#### Scenario: Leased custom agent starts with its argv template

- **WHEN** the controller leases a task to a custom-cli agent record and calls `ExecutionBackend.start`
- **THEN** the process starts inside the per-task checkout at the recorded sandbox level with the stored argv and the allowlisted environment only

#### Scenario: Template with shell syntax is refused at save

- **WHEN** an agent create carries a command string with shell operators instead of an argv array
- **THEN** validation refuses it naming the field, and no record is stored

#### Scenario: Relative or writable executable is refused at save

- **WHEN** an agent create names a relative binary or an absolute path that is group/world-writable
- **THEN** validation refuses it naming the field, and no record is stored

#### Scenario: Weaker-than-floor level is refused

- **WHEN** an agent create records a sandbox level below the configured floor
- **THEN** validation refuses it naming the floor, and no record is stored

### Requirement: Disabled agents are never leased or started

A disabled agent record SHALL receive no new lease and `ExecutionBackend.start` SHALL refuse it with an `attempt-refused` event (`reason: agent-disabled`); disabling SHALL NOT kill a process already running. (UF-08; DW-009, DW-010; ADR-038)

#### Scenario: Disabled agent is refused at start

- **WHEN** a start is attempted for a leased task whose agent record is disabled
- **THEN** no process starts, one `attempt-refused` event names `agent-disabled`, and the task stays schedulable elsewhere

#### Scenario: Disable leaves a running worker alone

- **WHEN** an agent is disabled while its worker process is running
- **THEN** the process continues to its normal exit and only new leases are withheld
