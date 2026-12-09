# worker-execution Specification

## MODIFIED Requirements

### Requirement: Sandbox-unavailable releases the lease and offers L0
The system SHALL, when the requested sandbox level cannot start so no worker process starts, release the lease (`leased→ready`), record an event naming the unavailable level and reason, and offer L0 with its "reduced isolation" label; the task SHALL NOT be marked completed. `SandboxBackend` reports it as handle exit reason `sandbox-unavailable` with the reason in its detail. (ADR-022; ADR-023; DW-002; DW-009)

#### Scenario: Sandbox unavailable releases the lease and offers L0
- **WHEN** the requested sandbox level cannot start and no worker process starts
- **THEN** the handle exits with reason `sandbox-unavailable`, the lease is released (`leased→ready`), an event records the unavailable level and reason, L0 is offered with its "reduced isolation" label, and the task is not marked completed

#### Scenario: Unavailable level handle carries the reason and no process
- **WHEN** `SandboxBackend.run` is called for an unavailable level
- **THEN** the handle's exit resolves `sandbox-unavailable` with the probe reason in its detail and no worker process was started
