## ADDED Requirements

### Requirement: Controller owns worker task-tool mutations
The process backend SHALL forward worker task-tool calls to the controller through task- and attempt-scoped local admission. Only the controller process SHALL mutate the durable store. Worker processes SHALL receive neither direct database access nor general CLI credentials. (ADR-017, ADR-018, ADR-022, ADR-038)

#### Scenario: Authorized worker checkpoint stays behind the controller
- **WHEN** a live worker calls `checkpoint` with authority for its current attempt
- **THEN** the controller records the checkpoint while the worker and MCP frontend have no database access

#### Scenario: Tool authority cannot be reused by a later attempt
- **WHEN** an interrupted worker submits a tool call after its task has been re-leased
- **THEN** the controller refuses the call without changing task state or checkpoint contents and records the refusal

### Requirement: Serve supervises the process adapter
`devweft serve` SHALL dispatch eligible leased work through the process backend after restart reconciliation. The controller SHALL record launch and exit outcomes against the matching attempt and preserve the checkout and latest checkpoint on interruption. (DW-009, DW-010, DW-023; ADR-021, ADR-038)

#### Scenario: Eligible process backend run reaches independent review
- **WHEN** the controller dispatches an eligible leased task and its worker reports completion
- **THEN** the task reaches independent review with its checkout and attempt evidence available

#### Scenario: Ineligible candidate never launches
- **WHEN** the configured candidate is unpriced or otherwise fails the approved eligibility policy
- **THEN** its task stays unleased and no worker is started
