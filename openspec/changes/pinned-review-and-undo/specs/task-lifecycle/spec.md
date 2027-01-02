# Spec Delta

## ADDED Requirements

### Requirement: Check runs record the tested commit
Each check run SHALL record the task branch commit read before the checks start. If the branch moved during the run, or tracked files had uncommitted changes before it, the run SHALL be recorded as unpinned. (DW-022; ADR-017)

#### Scenario: Clean checkout
- **WHEN** checks run on a clean checkout and the branch does not move
- **THEN** the run record holds that commit SHA

#### Scenario: Branch moves during checks
- **WHEN** the branch tip after the checks differs from the tip before them
- **THEN** the run record has no commit SHA

### Requirement: A pass is pinned to the reviewed commit
In a project with auto-integrate on, a pass SHALL record the commit the reviewer saw. A pass naming a commit other than the current task tip SHALL be refused with 409 `stale-review` and no status change. A pass naming no commit SHALL be recorded unpinned and SHALL NOT trigger automatic integration. (DW-014, DW-022; ADR-028)

#### Scenario: Matching commit
- **WHEN** a pass names the current tip
- **THEN** that SHA is stored with the review and integration merges exactly that commit

#### Scenario: Stale commit
- **WHEN** a pass names an older commit than the current tip
- **THEN** it is refused with `stale-review` and the task stays `awaiting-review`

#### Scenario: No commit named
- **WHEN** a client passes a task without naming a commit
- **THEN** the task stays `reviewed` and the response says automatic integration needs a pinned review

### Requirement: Integration merges only the pinned commit
When a review holds a pinned commit, integration SHALL refuse with `tip-moved` if the fetched task tip differs, leaving `ai/integration` and the task unchanged. (DW-014, DW-022; ADR-022, ADR-028)

#### Scenario: Tip moved after review
- **WHEN** a new commit lands on the task branch between review and integration
- **THEN** integration is refused with `tip-moved` and the task stays `reviewed`

#### Scenario: Older unpinned review
- **WHEN** a review recorded before this change is integrated manually
- **THEN** integration behaves as before

### Requirement: Undo an integration
A person SHALL be able to undo an `integrated` task with a reason. The system SHALL add a commit to `ai/integration` that reverts that merge, then move the task `integrated`→`rejected` with reason `integration-undone` and record an `integration-undone` event. History SHALL NOT be rewritten and the target branch SHALL NOT change. (DW-010, DW-014, DW-022; ADR-028)

#### Scenario: Clean undo
- **WHEN** a person undoes an integrated task and the revert applies cleanly
- **THEN** `ai/integration` gains a revert commit, the original merge stays in history and the task is `rejected`

#### Scenario: Retry after undo
- **WHEN** a person retries the undone task
- **THEN** a follow-up task starts from the current `ai/integration`

#### Scenario: Other commands cannot use the edge
- **WHEN** any other command tries to move `integrated` to `rejected`
- **THEN** it is refused

### Requirement: Undo refuses unsafe cases
Undo SHALL refuse and change nothing when the merge is already in the target branch, the revert conflicts, `ai/integration` is checked out, the recorded commit is not that task's own merge commit, or a dependent task has started. (DW-010, DW-014; ADR-028)

#### Scenario: Already in the target
- **WHEN** the task's merge commit is in the target branch
- **THEN** undo is refused with 409 `already-in-target`

#### Scenario: Later work conflicts
- **WHEN** reverting the merge conflicts with later commits
- **THEN** undo is refused with 409 `conflict` naming the paths

#### Scenario: Dependent started
- **WHEN** a task that depends on this one has left `draft`
- **THEN** undo is refused with 409 `dependents-started` naming that task

#### Scenario: No own merge commit
- **WHEN** the recorded commit is not a merge whose second parent is this task's commit
- **THEN** undo is refused with 409 `undo-unavailable`

### Requirement: Undo unticks the linked spec line
After an undo, the system SHALL untick the task's linked `tasks.md` line. Until that succeeds, spec sync SHALL treat the line as pending untick and SHALL NOT treat it as a hand tick. (DW-010; ADR-036)

#### Scenario: Untick
- **WHEN** a linked task is undone
- **THEN** its `tasks.md` line is `- [ ]`

#### Scenario: Untick delayed
- **WHEN** the untick could not be written and spec sync runs later
- **THEN** sync unticks the line and does not complete the task again
