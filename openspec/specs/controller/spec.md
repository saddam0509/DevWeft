# controller Specification

## Purpose
The controller module that implements task-lifecycle: task contract validation, the allowed state transitions recorded as events, the scheduler tick with dependency, concurrency and eligibility gating over fenced leases, and the review queue. (ADR-017; ADR-021; DW-004; DW-009; DW-010)

## Requirements

### Requirement: Controller transition chokepoint
The system SHALL change `tasks.status` only through one controller chokepoint that allows exactly the declared edges (progress and interruption/recovery) and refuses any other with an error, no status write, and a `transition-refused` event; legal moves record a `transition` event with the store write. (PRD DW-010; ADR-014, ADR-017)

#### Scenario: Legal transition writes status and event
- **WHEN** the chokepoint is asked for a declared edge such as `draft→ready`
- **THEN** the status becomes `ready` and a `transition` event records `{ from, to }`

#### Scenario: Undeclared transition is refused
- **WHEN** any actor requests a status change not declared by the transition requirements, such as `ready→awaiting-review`
- **THEN** the request is refused, the status is unchanged and an events row records the refusal

#### Scenario: Terminal states have no outgoing edges
- **WHEN** any transition is requested from `failed` or `rejected`
- **THEN** it is refused and the row remains readable with its events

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
