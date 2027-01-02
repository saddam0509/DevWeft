# Spec Delta

## ADDED Requirements

### Requirement: CLI pinning and undo
`devweft task diff <id> --pinned` SHALL print the pinned diff and its SHA, `devweft task review <id> --verdict pass --sha <sha>` SHALL send it, and `devweft task undo-integration <id> --reason <text>` SHALL undo an integration. (DW-003, DW-010, DW-022; ADR-020)

#### Scenario: Pinned review
- **WHEN** a person reviews with the SHA printed by `task diff --pinned`
- **THEN** the pass is pinned to that commit

#### Scenario: Undo
- **WHEN** a person runs `task undo-integration` with a reason
- **THEN** the output shows the task and the revert SHA

#### Scenario: Missing reason
- **WHEN** `--reason` is absent
- **THEN** the command exits 2 and sends nothing

#### Scenario: Refused
- **WHEN** the controller refuses
- **THEN** the command prints the message and exits non-zero
