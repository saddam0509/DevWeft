# controller Specification

## Purpose
The controller module that implements task-lifecycle: task contract validation, the allowed state transitions recorded as events, the scheduler tick with dependency, concurrency and eligibility gating over fenced leases, and the review queue. (ADR-017; ADR-021; DW-004; DW-009; DW-010)

## Requirements

### Requirement: Controller transition chokepoint
The system SHALL change `tasks.status` only through one controller chokepoint that allows exactly the declared edges (progress, interruption/recovery and owner-command edges of task-lifecycle) and refuses any other with an error, no status write, and a `transition-refused` event recording the attempted `{ from, to, reason }`; legal moves record a `transition` event with the store write. (PRD DW-010; ADR-014, ADR-017)

#### Scenario: Legal transition writes status and event
- **WHEN** the chokepoint is asked for a declared edge such as `draft→ready`
- **THEN** the status becomes `ready` and a `transition` event records `{ from, to }`

#### Scenario: Undeclared transition is refused
- **WHEN** any actor requests a status change not declared by the transition requirements, such as `ready→awaiting-review`
- **THEN** the request is refused, the status is unchanged and an events row records the refusal

#### Scenario: Terminal states have no outgoing edges
- **WHEN** any transition is requested from `failed`, `rejected` or `cancelled`
- **THEN** it is refused and the row remains readable with its events

#### Scenario: Refusal event names the attempted endpoints
- **WHEN** a refusal is recorded for an attempted transition
- **THEN** the `transition-refused` event payload carries `from` (the status at refusal), `to` (the attempted status) and `reason`

### Requirement: Task contract validation and draft creation
The controller SHALL validate the task contract (id, project, objective, in/out scope, dependencies, acceptance criteria, expected tests, skills, `task/<id>-<slug>` branch, cost ceiling) and insert one `draft` row with no lease; an incomplete draft is storable but the scheduler never promotes it. (PRD DW-009; ADR-014)

#### Scenario: Architect plans a task in draft state
- **WHEN** the architect submits a task with objective and acceptance criteria for a project
- **THEN** the store gains a tasks row with status `draft`, that project's `project_id` and a stable task id, and no lease row exists for it

#### Scenario: Incomplete draft stays out of the scheduler
- **WHEN** a draft task lacks its objective or acceptance criteria
- **THEN** the scheduler never moves it to `ready` and writes no events row for it

#### Scenario: Invalid branch or self-dependency is rejected
- **WHEN** a task is submitted with a branch not matching `task/<id>-<slug>` or a dependency on itself
- **THEN** creation is refused and no tasks row is inserted

### Requirement: Fenced worker calls
The controller SHALL fence `markRunning`, `checkpoint`, `completeTask`, `blockTask` and `limitPause` through the store guard before any write, so a stale, released or expired token refuses with no state change; checkpointing during work keeps `running`. (PRD DW-010; ADR-017, ADR-018)

#### Scenario: Leased to running
- **WHEN** the leased worker acknowledges the lease inside the sandbox on its task branch
- **THEN** the tasks row status becomes `running`; the attempt counter is unchanged (it advances only when a lease is acquired)

#### Scenario: Checkpoint during work keeps running
- **WHEN** a worker calls `checkpoint` with the current fencing token and keeps working
- **THEN** a checkpoints row is saved and the tasks row status stays `running`

#### Scenario: Checkpoint with a stale token is refused
- **WHEN** a worker calls `checkpoint` with a token older than the current lease token
- **THEN** no checkpoints row is saved

#### Scenario: task_complete with a stale token changes nothing
- **WHEN** a worker calls `task_complete` with a stale token
- **THEN** the status stays `running`, no review is queued, and the refusal is recorded

### Requirement: Scheduler tick leasing and expiry
The scheduler tick SHALL promote complete drafts with satisfied dependencies to `ready`, lease `ready`/`retryable` tasks only to an eligible candidate within global and per-project caps, return expired `leased` tasks to `ready`, move expired `running` tasks to `retryable`, and fail `retryable` tasks at the attempt bound; expiry and caps SHALL be judged from store lease rows, so a restarted controller ticks correctly. (PRD DW-004, DW-009; ADR-017, ADR-021)

#### Scenario: Eligible candidate is leased
- **WHEN** the scheduler finds a candidate with `eligible()` returning empty reasons and capacity is free
- **THEN** a leases row is created for that candidate and the task moves `ready → leased`

#### Scenario: No eligible candidate leaves the task ready with reasons recorded
- **WHEN** the scheduler evaluates a task and finds no candidate with `eligible()` returning empty reasons
- **THEN** the task stays `ready`, an events row records the reasons, and no model call is made; the event is emitted when the blocked state starts or its reasons change, never once per tick with an identical payload

#### Scenario: Global cap reached in another project
- **WHEN** the global cap is reached by tasks of project A
- **THEN** a `ready` task of project B is not leased until capacity frees

#### Scenario: Per-project cap limits only its project
- **WHEN** project A's per-project cap is reached while global capacity remains
- **THEN** project A tasks wait in `ready` and project B tasks may still be leased

#### Scenario: Leased expiry before start returns to ready
- **WHEN** a `leased` task's expiry passes without the worker starting
- **THEN** the lease is released and the task returns to `ready` for a later lease

#### Scenario: Running expiry becomes retryable
- **WHEN** a `running` task's lease expires without renewal
- **THEN** the tasks row status becomes `retryable` and the next lease carries a higher token with attempt+1

#### Scenario: Retryable to failed when retries are exhausted
- **WHEN** a `retryable` task's attempt count reaches the retry bound
- **THEN** the tasks row status becomes `failed` and the row and its events remain readable

#### Scenario: Restarted controller sweeps expired leases from the store
- **WHEN** a controller restarts over the same store file after a lease expired
- **THEN** its next tick returns the expired `leased` task to `ready` (or moves the expired `running` task to `retryable`) without any in-memory lease record

#### Scenario: Repeated ticks with unchanged reasons emit one event
- **WHEN** the scheduler ticks many times and the no-eligible reasons for a ready task do not change
- **THEN** exactly one `no-eligible-candidate` event exists for that blocked state

#### Scenario: Changed reasons and re-blocking emit fresh events
- **WHEN** the reasons change while the task stays blocked, or the task becomes schedulable and later blocks again
- **THEN** a new `no-eligible-candidate` event is emitted for the new blocked state

### Requirement: Review queue recording and human approval gate
The controller SHALL queue `task_complete` work for review in a store `reviews` row, record pass/fail verdicts on that row, integrate `reviewed` work, and refuse `approveMerge` for any non-human actor; failed and rejected work stays traceable. (PRD DW-009; ADR-014, ADR-017, ADR-028)

#### Scenario: Running to awaiting-review on completion
- **WHEN** the worker calls `task_complete` with a valid current fencing token and the checkout contains committed changes on `task/<id>-<slug>`
- **THEN** the tasks row status becomes `awaiting-review` and a reviews row is created in the review queue

#### Scenario: Review pass integrates to ai/integration
- **WHEN** the architect marks an `awaiting-review` task as passed
- **THEN** the task becomes `reviewed` and may be integrated into `ai/integration`

#### Scenario: Review fail sets rejected
- **WHEN** the architect marks an `awaiting-review` task as failed
- **THEN** the task becomes `rejected` and remains readable with its review events

#### Scenario: Agent or architect cannot approve-merge
- **WHEN** an agent or the architect attempts `task approve-merge`
- **THEN** the command is refused and the task status is unchanged

### Requirement: Persisted attempt accounting
The controller SHALL advance the persisted `tasks.attempt` counter by one when a lease is acquired and SHALL NOT change it on `leased → running`; the retry bound reads the persisted counter. (PRD DW-010; ADR-017)

#### Scenario: Attempt advances on lease acquisition
- **WHEN** a task is leased for the second time
- **THEN** the persisted attempt is 2 and `leased → running` leaves it at 2

#### Scenario: Retry bound uses the persisted attempt
- **WHEN** a `retryable` task's persisted attempt reaches the retry bound
- **THEN** the task moves to `failed` and remains readable

### Requirement: Empty-runnable-queue reconciliation classification
When a tick leases nothing and nothing is `leased`/`running`, the scheduler SHALL record one empty-queue classification of outstanding tasks: `complete`, `inactivity`, `awaiting-review`, `recoverable-failure`, `quota`, `missing-decomposition`, `unresolved-dependencies`, or `owner-only`, classifying non-quota configuration `no-eligible` waits (`not-listed`, `no-tool-calls`) as `owner-only` rather than `quota`. (DW-004, DW-009, DW-010, DW-024; ADR-014, ADR-017)

#### Scenario: Empty queue with outstanding work is not completion

- **WHEN** a tick leases nothing, nothing is running, and an incomplete `draft` task remains
- **THEN** the tick result classifies the queue `missing-decomposition`, records one event with the draft task ids, and does not claim completion

#### Scenario: Genuine completion requires all-terminal state

- **WHEN** every task in the project is `approved-merge`, `failed` or `rejected` (or no tasks exist) and a tick leases nothing
- **THEN** the classification is `complete` and no further scheduling event repeats while that state is unchanged

#### Scenario: Running work classifies as temporary inactivity

- **WHEN** a tick leases nothing new but a task is `leased` or `running`
- **THEN** the classification is `inactivity` (expected while work runs), not completion or failure

#### Scenario: Review wait is distinguished from a stall

- **WHEN** no task is runnable but completed work is `awaiting-review` or `reviewed` with no runnable successor
- **THEN** the classification is `awaiting-review` naming the queued reviews; ready work in other projects still leases

#### Scenario: Recoverable failure is distinguished from terminal failure

- **WHEN** no task is runnable and a `retryable` task has attempts remaining (or an expired lease will return a task to `ready`/`retryable`)
- **THEN** the classification is `recoverable-failure`; the task is not failed until its persisted attempt count reaches the bound

#### Scenario: Quota wait is distinguished from missing work

- **WHEN** tasks are `ready` but tick leasing records every candidate ineligible with `limit-paused` (or signed-out/denied) reasons
- **THEN** the classification is `quota` carrying those reasons; the tasks stay `ready`, no model call is made, and the class clears when an account's pause expires or a different-provider candidate becomes eligible

#### Scenario: Unresolved dependencies classify the whole queue

- **WHEN** every outstanding task is blocked on an unsatisfied, missing, `failed` or `rejected` dependency and nothing is running
- **THEN** the classification is `unresolved-dependencies` naming each blocking dependency; unrelated projects still schedule

#### Scenario: Owner-only waits classify distinctly

- **WHEN** every outstanding task needs a human action (protected-branch `approved-merge` pending, a `blocked` reason only the owner clears, or secret-detected refusal) and nothing is runnable or running
- **THEN** the classification is `owner-only` naming the tasks and human actions; no task is auto-approved or auto-merged

#### Scenario: Classification dedupes unchanged conditions

- **WHEN** the scheduler ticks repeatedly with the same empty-queue classification and reasons
- **THEN** exactly one reconciliation event exists for that condition; a changed classification or changed reasons emit a new event

#### Scenario: Classification is per project

- **WHEN** project A's queue is empty for quota reasons while project B has runnable work
- **THEN** A classifies `quota`, B leases normally, and no cross-project state leaks into either classification

#### Scenario: Config-related no-eligible reasons classify as owner-only, not quota

- **WHEN** tasks are `ready` but ineligible due to `not-listed` or `no-tool-calls` reasons
- **THEN** the classification is `owner-only` carrying those reasons, not `quota`, since the operator must fix `allowedRunners` or tool-call support

### Requirement: Tick result surfaces the reconciliation outcome

`TickResult` SHALL additionally carry the empty-queue classification (or the absence of it when
work was leased or is running) as an additive, optional field; existing `promoted`, `leased`,
`failed`, `noEligible`, `returnedToReady`, `retried` and `checkpointReleased` fields SHALL keep
their current meaning. No consumer SHALL have to change to keep working. (DW-024; ADR-017)

#### Scenario: Leased work needs no classification

- **WHEN** a tick leases at least one task
- **THEN** the tick result reports the leased tasks as before and carries no misleading empty-queue classification

#### Scenario: Existing consumers are unaffected

- **WHEN** existing serve and supervision consumers read a tick result
- **THEN** all pre-existing fields are present with unchanged semantics

### Requirement: Protected-approval refusal records from/to
`approve-merge` SHALL record approval only when a local human principal asks, the task is `integrated`, and its integration merge commit is already in the project's target branch; DevWeft SHALL never write that branch. A refusal SHALL leave the task unchanged and record a `transition-refused` event with `from`, `to` = `approved-merge` and a reason. (ADR-014, ADR-017, ADR-028)

#### Scenario: Protected approval refused with endpoints recorded
- **WHEN** a remote principal, or a client acting on a task that is not integrated or not merged, posts to `approve-merge`
- **THEN** the response is refused unchanged and the recorded `transition-refused` event carries `from`, `to: approved-merge` and the reason `human-approval-required`, `not-integrated` or `merge-not-in-target`

#### Scenario: Owner merge is recorded
- **WHEN** the owner has merged `ai/integration` with git and a local human approves
- **THEN** the task becomes `approved-merge`

### Requirement: Renderers never fabricate unknown states
Event renderers SHALL show a refusal's `from → to` pair only when the event carries both endpoints; a refusal without them SHALL render its reason alone, never `? → ?`. (PRD DW-024; ADR-020)

#### Scenario: Refusal without endpoints renders reason only
- **WHEN** a `transition-refused` event carries a reason but no `from`/`to`
- **THEN** the rendered line names the task and reason and contains no `? → ?`

#### Scenario: Refusal with endpoints renders the pair
- **WHEN** a `transition-refused` event carries `from` and `to`
- **THEN** the rendered line shows `from → to` with the reason, as before

### Requirement: Worker pulls owner notes through task.notes

The attempt MCP surface SHALL expose `task.notes`, returning only undelivered owner notes of the attempt's own task (never a caller-supplied task id), recording `operator-note-delivered` for each, and `checkpoint` results SHALL report `pendingNotes`. (R-H13; ADR-017)

#### Scenario: Other task's notes unreachable
- **WHEN** a worker calls `task.notes` with another task's id
- **THEN** only its own task's undelivered notes are returned

### Requirement: Completion waits for undelivered owner notes

When a worker calls `task_complete` while its task has undelivered owner notes, the controller SHALL NOT complete the task. It SHALL mark those notes delivered for the attempt, record a `completion-deferred` event, and return the notes in the tool result. A later `task_complete` with no undelivered notes SHALL complete normally. (R-H14; ADR-017)

#### Scenario: Note posted while the worker runs
- **WHEN** a note arrives and the worker calls `task_complete`
- **THEN** the task stays running and the result lists the note

#### Scenario: Second call completes
- **WHEN** the worker calls `task_complete` again with no new notes
- **THEN** the task is queued for review

### Requirement: Retries carry every owner note

The launch prompt SHALL include all owner notes of the task in order, labelling notes already delivered to an earlier attempt "(earlier)", and SHALL instruct the worker to call `task.notes` after major steps and before `task_complete`. Beyond about 8000 characters the newest notes SHALL be kept and "(older notes omitted)" added. (R-H14)

#### Scenario: Retry after a failed attempt
- **WHEN** an attempt that received a note fails and the task retries
- **THEN** the retry prompt contains the note labelled "(earlier)"

### Requirement: Owner lifecycle commands
The controller SHALL expose owner commands (cancel, hold, release-hold, pause, retry, request-changes, edit, delete) that each append a `task-command` audit event (actor, command, from→to, reason) in the same transaction as the state change, and refuse inapplicable commands naming the current state. (DW-009, DW-010, DW-024; ADR-017; task-lifecycle-controls)

#### Scenario: Cancel of a running task stops the attempt first
- **WHEN** an owner cancels a `running` task
- **THEN** the live attempt is stopped through the dispatcher's stop seam, the lease is released, the task is `cancelled` with its branch and checkout kept, and exactly one transition is recorded

#### Scenario: Retry and request-changes create linked follow-ups
- **WHEN** an owner retries a `failed`/`rejected`/`cancelled` task or requests changes on an `awaiting-review` task
- **THEN** a new task `<old>-r<N>` is created with `retryOf` set, attempts reset, the original dependencies kept, and the original stays terminal for audit

### Requirement: An empty diff cannot pass review
A pass verdict on an `awaiting-review` task with no checkpoint diff and no branch diff SHALL be refused with 409 `empty-diff`; a fail verdict SHALL still record. (DW-024; ADR-014)

#### Scenario: Nothing to pass
- **WHEN** a pass is posted for a task whose branch has no changes
- **THEN** it is refused and the task stays `awaiting-review`

### Requirement: Auto-integrate is a per-project setting, off by default
The controller SHALL keep one auto-integrate setting per registered project in the store, off unless a person turns it on. Configuration files, `approvalMode` and repository contents SHALL NOT turn it on. Removing a project SHALL remove its setting. (DW-014, DW-010; ADR-017, ADR-028, ADR-031)

#### Scenario: Default is off
- **WHEN** a project is registered without the setting, or existed before this change
- **THEN** auto-integrate is off for that project

#### Scenario: Setting survives restart and stays in its project
- **WHEN** auto-integrate is turned on for project A and the controller restarts
- **THEN** it is on for A and off for project B

#### Scenario: Global approval mode has no effect
- **WHEN** `approvalMode` is `auto` and a project's auto-integrate setting was never turned on
- **THEN** a passed review in that project leaves the task `reviewed`

#### Scenario: Re-registered project starts off
- **WHEN** a project with auto-integrate on is removed and the same id is registered again without the setting
- **THEN** auto-integrate is off

### Requirement: Turning auto-integrate on needs a local person or a passkey
The controller SHALL let a local human principal, or a remote principal with `operate` scope and a fresh passkey confirmation, turn auto-integrate on. Either principal SHALL be able to turn it off without a passkey. Each change SHALL be recorded as an `auto-integrate-changed` event naming the actor and the new value. (DW-014, DW-022; ADR-028, ADR-046)

#### Scenario: Local change is audited
- **WHEN** a local human turns auto-integrate on
- **THEN** the setting is on and one `auto-integrate-changed` event names that actor and `enabled: true`

#### Scenario: Remote session with a passkey
- **WHEN** a remote principal with `operate` scope and a fresh passkey confirmation turns auto-integrate on
- **THEN** the setting is on and the event names that principal

#### Scenario: Remote session without a passkey
- **WHEN** a remote principal with `operate` scope asks to turn auto-integrate on without a fresh confirmation
- **THEN** the request is refused with 403 `reconfirm-required` and the setting is unchanged

#### Scenario: Remote session can turn it off
- **WHEN** a remote principal with `operate` scope turns auto-integrate off without a passkey
- **THEN** the setting is off and the change is recorded

#### Scenario: Read-only principal
- **WHEN** a principal with only `read` scope asks to change the setting
- **THEN** the request is refused with 403 and the setting is unchanged

### Requirement: A passed review integrates once when auto-integrate is on
When auto-integrate is on and an explicit pass verdict is recorded through the review command without `skipAutoIntegrate`, the controller SHALL make one attempt, before answering, to integrate that task into `ai/integration` with the same rules as manual integration. It SHALL NOT write the target branch, approve a merge or push. (DW-009, DW-014; ADR-022, ADR-028)

#### Scenario: Clean integration after a pass
- **WHEN** auto-integrate is on and a person passes a task whose branch merges cleanly
- **THEN** the task is `integrated`, `ai/integration` contains its commit and the target branch is unchanged

#### Scenario: Setting off keeps manual integration
- **WHEN** auto-integrate is off and a person passes a task
- **THEN** the task is `reviewed` and `ai/integration` is unchanged

#### Scenario: Fail or refused pass
- **WHEN** auto-integrate is on and the verdict is fail, or the pass is refused for an empty diff or a vacant leadership
- **THEN** no integration is attempted

#### Scenario: Verdict missing from the request
- **WHEN** auto-integrate is on and a review command arrives without an explicit `pass` verdict
- **THEN** no integration is attempted

#### Scenario: Turning it on is not retroactive
- **WHEN** a task is already `reviewed` and auto-integrate is then turned on
- **THEN** the task stays `reviewed` until a person integrates it

#### Scenario: Turning it off applies to the next pass
- **WHEN** auto-integrate is turned off and a person then passes a task
- **THEN** the task is `reviewed` and earlier integrations stay in place

#### Scenario: No integration path available
- **WHEN** the controller has no integration path wired and a person passes a task with auto-integrate on
- **THEN** the task stays `reviewed`

### Requirement: A failed automatic integration keeps the review pass
When an automatic integration attempt conflicts or is refused, the controller SHALL keep the recorded pass, leave the task `reviewed`, record the same refusal as manual integration, and make no further automatic attempt for that pass. (DW-010, DW-014; ADR-028)

#### Scenario: Conflict
- **WHEN** the automatic attempt conflicts with `ai/integration`
- **THEN** the task is `reviewed`, `ai/integration` is unchanged, and Redo on latest and Reject are available

#### Scenario: Integration unavailable
- **WHEN** `ai/integration` is checked out in a worktree during the automatic attempt
- **THEN** the task is `reviewed` and the refusal says to switch that worktree to another branch

#### Scenario: No retry later
- **WHEN** an automatic attempt was refused and later scheduler ticks run or the controller restarts
- **THEN** no further automatic attempt is made and manual integration is still accepted

### Requirement: Automatic integration is marked in the audit trail
An automatic integration SHALL use the actor `auto-integrate` and SHALL add `trigger: auto` and the reviewer of the triggering pass to the `integration-recorded` event. Manual integration events SHALL keep their current form. (DW-022, DW-024; ADR-017)

#### Scenario: Automatic event
- **WHEN** a task is integrated automatically
- **THEN** its `integration-recorded` event has actor `auto-integrate`, `trigger: auto`, the reviewer and the merge commit SHA

#### Scenario: Manual event
- **WHEN** a person integrates a task manually
- **THEN** the event carries that person's actor and no `trigger: auto`
