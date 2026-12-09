## MODIFIED Requirements

### Requirement: MCP task tools
The system SHALL expose MCP task tools `task_complete` and `checkpoint` through the DevWeft-hosted MCP server configured into the worker CLI, and every call SHALL carry and pass the current fencing-token check before state changes; refusal of stale calls is specified in controller-recovery. (ADR-014; ADR-018; ADR-038)

#### Scenario: task_complete with valid token
- **WHEN** a worker calls `task_complete` with the current fencing token and committed changes on `task/<id>-<slug>`
- **THEN** the task moves to `awaiting-review` and a reviews row is queued

#### Scenario: checkpoint during work saves a row and keeps running
- **WHEN** a worker calls `checkpoint` with the current fencing token and keeps working
- **THEN** a checkpoints row is saved and the tasks row status stays `running`
