# Spec Delta

## Purpose
Lets a project opt in to having DevWeft review finished tasks and integrate them into `ai/integration` under fixed safety rules.

## ADDED Requirements

### Requirement: Three integration modes per project
Each project SHALL have one mode: `off`, `after-review` or `full`. `off` is the default and `after-review` is the behaviour of auto-integrate. In `full`, a human pass SHALL also integrate as in `after-review`. (DW-014; ADR-028, ADR-031)

#### Scenario: Upgrade keeps the earlier choice
- **WHEN** a project had auto-integrate on before this change
- **THEN** its mode is `after-review`

#### Scenario: Human pass in full mode
- **WHEN** a person passes a pinned task that fell back to review in `full` mode
- **THEN** the controller integrates it once

### Requirement: Raising the mode is guarded
Raising the mode SHALL need a local human or a remote `operate` principal with a fresh passkey confirmation. Lowering it SHALL need no passkey. Every change SHALL be audited with actor, old and new mode. (DW-022; ADR-046)

#### Scenario: Phone raises the mode
- **WHEN** a remote principal with a fresh confirmation moves `after-review` to `full`
- **THEN** the mode is `full` and the change is recorded

#### Scenario: Phone without confirmation
- **WHEN** a remote principal raises the mode without a confirmation
- **THEN** it is refused with 403 `reconfirm-required`

#### Scenario: Lowering
- **WHEN** a remote principal lowers `full` to `off`
- **THEN** the mode is `off`

### Requirement: Full mode needs a sandbox
`full` SHALL be available only when workers and checks run at sandbox level L1 or L2 on the process backend. Otherwise selecting it SHALL be refused with the reason. An attempt whose recorded level is L0 or unknown SHALL fall back to human review. (DW-002, DW-022; ADR-022, ADR-023)

#### Scenario: Native Windows
- **WHEN** a person selects `full` where only L0 is available
- **THEN** it is refused and the reason names the missing sandbox

#### Scenario: Sandbox lost later
- **WHEN** a project in `full` mode runs an attempt at L0
- **THEN** that task waits for human review with reason `sandbox-required`

### Requirement: Full mode needs confirmed checks
`full` MAY be selected before any checks are confirmed. Until at least one check is confirmed, every task SHALL go to human review with reason `no-checks`. Changing or removing checks that were already confirmed SHALL lower `full` to `after-review` and record why. (DW-022; ADR-028)

#### Scenario: Chosen at creation
- **WHEN** a project is created in `full` mode and a task finishes before checks are confirmed
- **THEN** the task waits for human review with reason `no-checks`

#### Scenario: First confirmation
- **WHEN** checks are confirmed for the first time in that project
- **THEN** the mode stays `full` and later tasks are evaluated

#### Scenario: Checks changed
- **WHEN** confirmed checks are edited in `full` mode
- **THEN** the mode becomes `after-review`

### Requirement: Which tasks are evaluated
In `full` mode the controller SHALL evaluate a task once per completion, after its worker has exited, only if the task completed after `full` was selected. The task SHALL stay `awaiting-review` during evaluation. (DW-009, DW-010; ADR-014)

#### Scenario: Already waiting
- **WHEN** a task was `awaiting-review` before `full` was selected
- **THEN** it is not evaluated

#### Scenario: Worker still running
- **WHEN** the worker has not exited 2 minutes after completion
- **THEN** the task falls back with reason `worker-still-running`

#### Scenario: Dependents wait
- **WHEN** a task is being evaluated
- **THEN** its dependents are not started

### Requirement: Eligibility before evaluation
A task SHALL fall back to human review when it opted out, completed without `task_complete`, has no pinned passing check run for its current tip, has a dependency that is not integrated, skipped a dependency merge, carries commits from outside `ai/integration`, or the project's leadership is vacant. (DW-010, DW-022; ADR-014, ADR-028)

#### Scenario: Unreported exit
- **WHEN** a task reached review through `completed-without-report`
- **THEN** it falls back with reason `no-report`

#### Scenario: Tip differs from the tested commit
- **WHEN** the tip is not the commit the passing checks ran on
- **THEN** it falls back with reason `untested-commit`

#### Scenario: Foreign base
- **WHEN** the task's recorded base is not contained in `ai/integration`, or in the target branch before `ai/integration` exists
- **THEN** it falls back with reason `foreign-commits`

#### Scenario: No leader
- **WHEN** leadership is configured and vacant
- **THEN** it falls back with reason `no-leader`

### Requirement: Per-task opt-out
A person SHALL be able to mark one task as needing human review. Clearing that mark SHALL follow the rule for raising the mode. A follow-up task SHALL inherit the mark. (DW-014, DW-024; ADR-046)

#### Scenario: Opted out
- **WHEN** a marked task completes in `full` mode
- **THEN** it waits for human review with reason `task-opted-out`

#### Scenario: Clearing remotely without a passkey
- **WHEN** a remote principal clears the mark without a confirmation
- **THEN** it is refused and the mark stays

### Requirement: Protected paths and change limits
A task SHALL fall back to human review when its change touches a built-in protected path, deletes a test file, adds or changes a binary file, symlink, submodule or executable bit, or exceeds 30 files or 800 changed lines. Both sides of a rename SHALL count. (DW-022; ADR-028)

#### Scenario: CI file
- **WHEN** the change edits `.github/workflows/ci.yml`
- **THEN** it falls back with reason `protected-path` naming the file

#### Scenario: Test script
- **WHEN** the change edits `package.json`
- **THEN** it falls back with reason `protected-path`

#### Scenario: Too large
- **WHEN** the change touches 31 files
- **THEN** it falls back with reason `too-large`

#### Scenario: Ordinary change
- **WHEN** the change edits 40 lines in two source files
- **THEN** evaluation continues

### Requirement: Structured AI review
The AI review SHALL return a verdict of `pass` or `concerns` with a list of findings, bound to the reviewed commit. Only a well-formed `pass` with no findings over the complete diff SHALL count. The reviewer model SHALL differ from the worker's model when both are known, and SHALL follow the spend policy. (DW-022, DW-023; ADR-021)

#### Scenario: Pass
- **WHEN** the reviewer returns `pass` with no findings
- **THEN** the verdict and commit are stored on the run record

#### Scenario: Concerns
- **WHEN** the reviewer returns `concerns`
- **THEN** the task falls back with reason `ai-concerns` and the findings are shown

#### Scenario: Unusable answer
- **WHEN** the answer is malformed, times out after 3 minutes, or no eligible reviewer exists
- **THEN** the task falls back with reason `ai-unavailable`

#### Scenario: Diff too long
- **WHEN** the diff exceeds the review limit
- **THEN** the task falls back with reason `too-large`

### Requirement: Retest the merged result
Before integrating, the controller SHALL build the candidate merge of the pinned commit into the current `ai/integration`, scan the incoming change for secrets, and run every confirmed check on that candidate at L1 or stronger. (DW-022, DW-023; ADR-022, ADR-041)

#### Scenario: Candidate passes
- **WHEN** all checks pass on the candidate
- **THEN** the results are stored with the candidate's base and task commits

#### Scenario: Candidate fails
- **WHEN** a check fails on the candidate
- **THEN** the task falls back with reason `retest-failed`, the output is kept and the task checkout is back on its own commit

#### Scenario: Conflict
- **WHEN** the candidate cannot be built because of a conflict
- **THEN** the task falls back with reason `conflict` naming the paths

#### Scenario: Secret found or scan unavailable
- **WHEN** the scan finds a secret or cannot run
- **THEN** the task falls back with reason `secret-scan` and no secret is recorded

### Requirement: One integration at a time, on the tested commits
The controller SHALL evaluate one task at a time per project and SHALL move `ai/integration` only from the tested base to the tested candidate. If the base moved it SHALL rebuild and retest once, then fall back. (DW-010, DW-022; ADR-017, ADR-028)

#### Scenario: Two tasks finish together
- **WHEN** two tasks of one project complete together
- **THEN** the second is tested on top of the first

#### Scenario: Base keeps moving
- **WHEN** `ai/integration` moves during both attempts
- **THEN** the task falls back with reason `base-moved`

### Requirement: A person or a mode change wins
If a person acts on the task, the task opts out, or the mode leaves `full` during evaluation, the controller SHALL stop and integrate nothing. (DW-024; ADR-028)

#### Scenario: Person reviews first
- **WHEN** a person fails the task during evaluation
- **THEN** the task is `rejected` and `ai/integration` is unchanged

#### Scenario: Mode lowered
- **WHEN** the mode is lowered during the retest
- **THEN** the task stays `awaiting-review`

### Requirement: Outcome, audit and recovery
On success the controller SHALL record the pass and the integration as actor `auto-review`, with the task, base and merge commits, run ids, reviewer model and policy version. On fallback it SHALL leave the task `awaiting-review` with one `auto-review-fallback` event. An evaluation interrupted by a restart SHALL fall back. (DW-010, DW-022, DW-024; ADR-017)

#### Scenario: Success
- **WHEN** every gate passes
- **THEN** the task is `integrated`, the target branch is unchanged and the audit fields are recorded

#### Scenario: Restart mid-evaluation
- **WHEN** the controller restarts during an evaluation
- **THEN** the checkout is restored and the task falls back with reason `interrupted`

#### Scenario: Crash after the merge
- **WHEN** the controller stopped after moving `ai/integration` but before recording it
- **THEN** on restart the task is recorded as `integrated` with that merge commit

### Requirement: Undo pauses full mode
Undoing an integration that `auto-review` made SHALL lower the project's mode from `full` to `after-review` and record why. (DW-010, DW-022; ADR-028)

#### Scenario: Undo of automatic work
- **WHEN** a person undoes such an integration
- **THEN** the mode is `after-review`
