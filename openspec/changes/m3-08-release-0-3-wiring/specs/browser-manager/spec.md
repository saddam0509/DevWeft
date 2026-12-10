## ADDED Requirements

### Requirement: Tasks run browser checks through the controller with evidence
A running task SHALL request a browser check only through a controller MCP tool scoped to its own task and attempt. The controller SHALL run it through its browser manager and record the result as evidence linked to that task and attempt. With no qualifying engine the result SHALL be unsupported with a reason. (DW-017; DW-024; ADR-026; ADR-017)

#### Scenario: No engine installed records unsupported evidence
- **WHEN** a task calls the browser check tool and no engine is installed
- **THEN** the tool returns unsupported with a reason, and an unsupported check result is recorded for that task and attempt

#### Scenario: Check is scoped to the calling task
- **WHEN** a task's tool call names another task or attempt
- **THEN** the call is refused and nothing is recorded
