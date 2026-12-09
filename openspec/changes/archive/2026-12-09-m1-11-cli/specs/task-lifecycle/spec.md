## MODIFIED Requirements

### Requirement: Task CLI commands
The system SHALL expose task commands `devweft task plan`, `list`, `status`, `checkout`, `review`, `resume` and the human-only `approve-merge`, operating on the store through the controller API (never directly against the store from a client command). (PRD DW-003, DW-024; ADR-028)

#### Scenario: Task list shows per-project status
- **WHEN** a user runs `devweft task list --project <id>`
- **THEN** it prints each task's id, status, branch and attempt for that project only

#### Scenario: Human approves a protected-branch merge
- **WHEN** the human runs `devweft task approve-merge <id>` on an `integrated` task and confirms
- **THEN** the task moves to `approved-merge` and the approval is recorded in integrations

#### Scenario: Agent or architect cannot approve-merge
- **WHEN** an agent or the architect attempts `task approve-merge` without the human confirmation flag
- **THEN** the command is refused and the task status is unchanged

#### Scenario: Checkout command renders branch and path as data
- **WHEN** a user runs `devweft task checkout <id>`
- **THEN** output names the task branch `task/<id>-<slug>` and the deterministic checkout path `<data>/checkouts/<project>/<task>`
