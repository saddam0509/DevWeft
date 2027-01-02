# Spec Delta

## ADDED Requirements

### Requirement: Web review and merge send the commit shown
With auto-integrate on, every web pass confirmation SHALL load the pinned diff and send its `headSha`. The one-click merge confirmation SHALL load the merge preview and send its SHA. A stale refusal SHALL ask the person to look again. (DW-014, DW-022; ADR-019, ADR-028)

#### Scenario: Pinned pass
- **WHEN** a person confirms a pass
- **THEN** the command carries the SHA of the diff that was loaded

#### Scenario: Stale pass
- **WHEN** the controller answers `stale-review`
- **THEN** the UI says the work changed and reloads the diff

#### Scenario: Pinned diff unavailable
- **WHEN** the pinned diff has no SHA
- **THEN** the confirmation says the task will be passed without automatic integration

### Requirement: Undo integration in the web UI
An `integrated` task SHALL offer "Undo integration" on the task page and Reviews, asking for a reason and confirmation and showing any refusal. (DW-003, DW-010; ADR-019)

#### Scenario: Undo confirmed
- **WHEN** a person enters a reason and confirms
- **THEN** the task is shown as rejected and the notice shows the short revert SHA

#### Scenario: Undo refused
- **WHEN** the controller refuses
- **THEN** the UI shows the reason and the task stays integrated
