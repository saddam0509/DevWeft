# Spec Delta

## ADDED Requirements

### Requirement: Pinned review diff
`GET /v1/tasks/:id/diff?pinned=1` SHALL return the Git diff of the task branch tip with `source: git` and `headSha`, ignoring checkpoint text. The `review` command SHALL accept that `headSha`. Without the parameter the route SHALL be unchanged. (DW-022, DW-024; ADR-018)

#### Scenario: Checkpoint text is ignored
- **WHEN** a worker stored diff text in a checkpoint and a client asks for the pinned diff
- **THEN** the response holds the Git diff and the tip SHA

#### Scenario: No branch diff
- **WHEN** the pinned diff is requested and no Git diff is available
- **THEN** the response has an empty diff, `source: none` and no `headSha`

#### Scenario: Malformed SHA
- **WHEN** a review command sends a `headSha` that is not a full commit SHA
- **THEN** the API answers 400

### Requirement: Pinned one-click merge
`GET /v1/projects/:id/merge-preview` (`read`) SHALL return the `ai/integration` SHA and the integrated tasks it would bring in. `POST /v1/projects/:id/merge-integration` SHALL accept `expectedSha` and refuse with 409 `integration-moved` when `ai/integration` differs. (DW-014, DW-022; ADR-018, ADR-028)

#### Scenario: Unchanged branch
- **WHEN** `expectedSha` equals the current `ai/integration` tip
- **THEN** the merge runs as before

#### Scenario: Branch moved
- **WHEN** another task was integrated after the preview
- **THEN** the merge is refused with 409 and the target branch is unchanged

#### Scenario: Nothing integrated
- **WHEN** the preview is requested and `ai/integration` does not exist
- **THEN** the response has a null SHA and no tasks

### Requirement: Undo route
`POST /v1/tasks/:id/undo-integration` (`operate`) SHALL take a `reason` of 1 to 1000 characters and answer with the task and `revertSha`. (DW-010; ADR-018)

#### Scenario: Undo accepted
- **WHEN** an authorised client undoes an integrated task with a reason
- **THEN** the API answers 200 with the `rejected` task and the revert SHA

#### Scenario: Missing reason
- **WHEN** the reason is empty
- **THEN** the API answers 400 and nothing changes
