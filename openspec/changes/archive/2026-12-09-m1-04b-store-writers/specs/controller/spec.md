## MODIFIED Requirements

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

### Requirement: Scheduler tick leasing and expiry
The scheduler tick SHALL promote complete drafts with satisfied dependencies to `ready`, lease `ready`/`retryable` tasks only to an eligible candidate within global and per-project caps, return expired `leased` tasks to `ready`, move expired `running` tasks to `retryable`, and fail `retryable` tasks at the attempt bound; expiry and caps SHALL be judged from store lease rows, so a restarted controller ticks correctly. (PRD DW-004, DW-009; ADR-017, ADR-021)

#### Scenario: Eligible candidate is leased
- **WHEN** the scheduler finds a candidate with `eligible()` returning empty reasons and capacity is free
- **THEN** a leases row is created for that candidate and the task moves `ready → leased`

#### Scenario: No eligible candidate leaves the task ready with reasons recorded
- **WHEN** the scheduler evaluates a task and finds no candidate with `eligible()` returning empty reasons
- **THEN** the task stays `ready`, an events row records the reasons, and no model call is made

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

## ADDED Requirements

### Requirement: Persisted attempt accounting
The controller SHALL advance the persisted `tasks.attempt` counter by one when a lease is acquired and SHALL NOT change it on `leased → running`; the retry bound reads the persisted counter. (PRD DW-010; ADR-017)

#### Scenario: Attempt advances on lease acquisition
- **WHEN** a task is leased for the second time
- **THEN** the persisted attempt is 2 and `leased → running` leaves it at 2

#### Scenario: Retry bound uses the persisted attempt
- **WHEN** a `retryable` task's persisted attempt reaches the retry bound
- **THEN** the task moves to `failed` and remains readable
