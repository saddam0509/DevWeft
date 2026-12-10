# controller Specification

## MODIFIED Requirements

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
