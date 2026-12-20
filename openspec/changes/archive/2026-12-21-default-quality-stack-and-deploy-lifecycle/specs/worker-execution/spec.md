## ADDED Requirements

### Requirement: Worker prompts include the default quality stack across providers (DW-008, DW-012, DW-013, DW-022; ADR-036, ADR-037)
`buildTaskPrompt` SHALL append concise OpenSpec, Graphify, minimal-change (Ponytail), and task-specific approved skill instructions based on detected project capabilities, without modifying global tool configs.

#### Scenario: Project with OpenSpec and Graphify injects both rules
- **WHEN** a task prompt is built for a project with `openspec/` and `graphify-out/graph.json`
- **THEN** the prompt includes both OpenSpec traceability and Graphify query-first rules under the bounded size cap

#### Scenario: Missing capabilities are omitted honestly
- **WHEN** a project lacks `graphify-out/graph.json`
- **THEN** the prompt does not command the worker to run unavailable Graphify queries

### Requirement: Project readiness checklist covers post-review run, test, and human-gated deploy (DW-009, DW-014, DW-022; ADR-028)
The controller SHALL expose a read-only readiness summary covering spec validation, task review counts, build/test status, and human-gated merge/deploy reminders without executing deploys automatically.

#### Scenario: Unreviewed tasks block ready-to-deploy status
- **WHEN** a project still has tasks in `running` or `awaiting-review`
- **THEN** readiness reports not-ready with exact pending counts and never triggers merge or deploy
