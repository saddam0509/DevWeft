# worker-execution Specification

## MODIFIED Requirements

### Requirement: Execution backend is selected by config with process as default
The system SHALL select the execution backend from config key `executionBackend` (`process` default, `agent-manager` opt-in), and absent that key serve SHALL use the `process` backend. (ADR-038; PRD DW-009)

#### Scenario: Default backend is process
- **WHEN** no `executionBackend` key is configured
- **THEN** serve constructs the `process` backend and no `agent-manager` call is made

#### Scenario: Configured agent-manager backend is opt-in
- **WHEN** `executionBackend` is `agent-manager`
- **THEN** serve constructs the `agent-manager` backend and dispatch starts visible sessions through it

### Requirement: Serve supervises the process adapter
`devweft serve` SHALL always build its dispatcher in the real path (seeded from the stored project registry, updated live on project add/remove), dispatch eligible leased work through the process backend after restart reconciliation, use the strongest available sandbox level (L1, else L0) labelled honestly, and record launch and exit outcomes against the matching attempt while preserving the checkout and latest checkpoint on interruption. (DW-009, DW-010, DW-023; ADR-017, ADR-021, ADR-038)

#### Scenario: Eligible process backend run reaches independent review
- **WHEN** the controller dispatches an eligible leased task and its worker reports completion
- **THEN** the task reaches independent review with its checkout and attempt evidence available

#### Scenario: Ineligible candidate never launches
- **WHEN** the configured candidate is unpriced or otherwise fails the approved eligibility policy
- **THEN** its task stays unleased and no worker is started

#### Scenario: Real serve launches work end to end
- **WHEN** an eligible task is planned against a registered project while real `devweft serve` runs
- **THEN** an attempt launches on the task branch without any test-injected dispatcher, and the target branch is unchanged

#### Scenario: Project added after startup dispatches without restart
- **WHEN** a project is registered while real `devweft serve` is already running and an eligible task is planned for it
- **THEN** the task launches using the newly registered repository, with no serve restart
