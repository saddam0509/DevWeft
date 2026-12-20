## ADDED Requirements

### Requirement: Overview shows a guided Start Here card when empty (DW-003, DW-021; ADR-019, ADR-041)
When no project is registered or no working provider is configured, the Overview SHALL present clear action cards for starting from an idea, opening an existing project, and configuring a provider.

#### Scenario: Fresh install shows three actionable entry points
- **WHEN** a user opens the Web UI with zero projects
- **THEN** the Overview displays cards for Start from an idea, Open existing project, and Set up AI provider with working buttons

### Requirement: Lifecycle stepper shows current project stage honestly (DW-021, DW-024; ADR-019)
When a project is active, the Overview SHALL display a plain-language lifecycle strip (`Idea & BRS → OpenSpec → Build → Test & Review → Deploy`) derived from real project state and naming the next action.

#### Scenario: Project with OpenSpec changes highlights Spec/Build stage
- **WHEN** an active project has OpenSpec changes and zero running tasks
- **THEN** the lifecycle strip reflects real counts and does not show fabricated progress

### Requirement: Single-command launcher simplifies startup (DW-001, DW-003, DW-021; ADR-020)
`devweft start` SHALL reuse an existing healthy controller or start one, wait until `/v1/version` responds, and print the Web UI URL (or attach `--tui`).

#### Scenario: Existing controller is reused cleanly
- **WHEN** `devweft start` runs while a healthy controller already listens on `livedata.json`
- **THEN** it prints the active status and fresh UI link without spawning a duplicate controller
