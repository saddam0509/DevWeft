## MODIFIED Requirements

### Requirement: Protected-approval refusal records from/to
`approve-merge` SHALL record approval only when a local human principal asks, the task is `integrated`, and its integration merge commit is already in the project's target branch. DevWeft SHALL never write that branch. Every refusal SHALL leave the task unchanged and record a `transition-refused` event with `from`, `to` = `approved-merge` and `reason` (`human-approval-required`, `not-integrated` or `merge-not-in-target`). This replaces the earlier always-unavailable answer. (ADR-014, ADR-017, ADR-028)

#### Scenario: Protected approval refused with endpoints recorded
- **WHEN** a remote principal, or a client acting on a task that is not integrated or not merged, posts to `approve-merge`
- **THEN** the response is refused unchanged and the recorded `transition-refused` event carries `from`, `to: approved-merge` and the reason

#### Scenario: Owner merge is recorded
- **WHEN** the owner has merged `ai/integration` with git and a local human approves
- **THEN** the task becomes `approved-merge`

## ADDED Requirements

### Requirement: An empty diff cannot pass review
A pass verdict on an `awaiting-review` task with no checkpoint diff and no branch diff SHALL be refused with 409 `empty-diff`; a fail verdict SHALL still record. (DW-024; ADR-014)

#### Scenario: Nothing to pass
- **WHEN** a pass is posted for a task whose branch has no changes
- **THEN** it is refused and the task stays `awaiting-review`
