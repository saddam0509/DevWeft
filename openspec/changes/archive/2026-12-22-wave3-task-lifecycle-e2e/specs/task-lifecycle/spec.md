## ADDED Requirements

### Requirement: Dependent tasks launch only after review of their dependency
The system SHALL keep a task in `draft` while a dependency is unreviewed, including `awaiting-review`, and SHALL launch it without an owner command once the dependency passes review. (DW-009, DW-010; ADR-014)

#### Scenario: Dependency reviewed
- **WHEN** task B depends on task A and A passes review
- **THEN** B is launched automatically, after A's attempt exited, and never before the review

### Requirement: Lifecycle commands are observable end to end
The system SHALL record each state-changing owner command as an event, and SHALL refuse an inapplicable command with a non-zero CLI exit, an unchanged status and a `transition-refused` event. (DW-024; ADR-017)

#### Scenario: Inapplicable command
- **WHEN** the owner pauses a `ready` task
- **THEN** the CLI exits non-zero, the task stays `ready` and the refusal is recorded

### Requirement: Nothing reaches a shared branch before review and integration
The system SHALL leave the task commit off `ai/integration` until the task is reviewed and integrated, SHALL NOT move the default branch, and SHALL carry a change-request note into the follow-up attempt's prompt. (DW-010; ADR-028)

#### Scenario: Changes requested then accepted
- **WHEN** the reviewer requests changes, passes the follow-up and integrates it
- **THEN** the follow-up prompt held the note, `ai/integration` gains the commit only at integration and the default branch is unchanged

### Requirement: Failed review is terminal
The system SHALL keep a task whose review fails `rejected` with its events and checkout, and SHALL refuse to integrate, approve or re-review it. (DW-010; EXECUTION lifecycle)

#### Scenario: Failing verdict
- **WHEN** an `awaiting-review` task is reviewed with verdict `fail`
- **THEN** it stays `rejected`, never reaches `integrated` or `approved-merge`, and its committed work remains readable
