# task-lifecycle Specification

## MODIFIED Requirements

### Requirement: Interruption and recovery transitions
The system SHALL also allow: ready→blocked, running→blocked, blocked→ready, leased→ready (lease expiry before start), running→checkpointed, checkpointed→ready, running→retryable (worker loss or lease expiry), running→ready (limit pause, no retry consumed), leased/running→ready (crash reconciliation, no retry consumed), retryable→leased and retryable→failed. (EXECUTION lifecycle; PRD DW-010; ADR-017)

#### Scenario: draft to ready
- **WHEN** the scheduler evaluates a draft task whose objective and acceptance criteria are complete and whose task_deps rows are all satisfied
- **THEN** the tasks row status becomes `ready` and no lease row exists for it

#### Scenario: ready to leased
- **WHEN** the scheduler finds an eligible candidate for a `ready` task and capacity is free
- **THEN** a leases row is inserted with owner, a per-task monotonic fencing token and an expiry, and the tasks row status becomes `leased`

#### Scenario: ready to blocked when a decision is needed
- **WHEN** a `ready` task needs an unmet decision, dependency, capability or approval before leasing
- **THEN** the tasks row status becomes `blocked` and no lease is created until the blocker clears

#### Scenario: blocked to ready when the blocker clears
- **WHEN** the blocker recorded for a `blocked` task clears (dependency ready, decision recorded, capability or approval granted)
- **THEN** the tasks row status becomes `ready`

#### Scenario: leased to running
- **WHEN** the leased worker acknowledges the lease inside the sandbox on its task branch
- **THEN** the tasks row status becomes `running`; the attempt counter is unchanged (it advances only when a lease is acquired)

#### Scenario: leased expiry before start returns to ready
- **WHEN** a `leased` task's expiry passes without the worker starting
- **THEN** the lease is released and the task returns to `ready` for a later lease

#### Scenario: running to checkpointed when the worker stops after checkpointing
- **WHEN** a worker calls `checkpoint` with the current fencing token and then stops work (reports done-for-now or exits cleanly)
- **THEN** a checkpoints row is persisted and the tasks row status becomes `checkpointed`

#### Scenario: checkpointed to ready for rescheduling
- **WHEN** a `checkpointed` task's lease is released by the scheduler
- **THEN** the tasks row status becomes `ready`, the checkpoint and checkout are kept, and the next lease resumes from the checkpoint

#### Scenario: running to awaiting-review on completion
- **WHEN** the worker calls `task_complete` with a valid current fencing token and the checkout contains committed changes on `task/<id>-<slug>`
- **THEN** the tasks row status becomes `awaiting-review` and a reviews row is created in the review queue

#### Scenario: running to blocked when the worker needs a decision
- **WHEN** a worker reports an unmet decision, dependency, capability or approval that stops its work
- **THEN** the tasks row status becomes `blocked` and the checkout and checkpoints are kept

#### Scenario: running to retryable on worker loss
- **WHEN** the worker process or its sandbox dies while the lease is open and the controller is alive
- **THEN** the tasks row status becomes `retryable`, the checkout and checkpoints are kept, and a later lease carries a higher token with attempt+1

#### Scenario: running to retryable on lease expiry
- **WHEN** a `running` task's lease expires without renewal
- **THEN** the tasks row status becomes `retryable` and the next lease carries a higher token with attempt+1

#### Scenario: running to ready on limit pause
- **WHEN** the running task's account is limit-paused until its reset time
- **THEN** the lease is released, the tasks row status becomes `ready` without consuming a retry, and recovery follows controller-recovery's limit-pause rule

#### Scenario: retryable to leased with a new attempt
- **WHEN** a `retryable` task has retries remaining and the scheduler finds an eligible candidate with capacity
- **THEN** a new leases row is inserted with a strictly higher per-task fencing token, attempt advances by 1, and the status becomes `leased`

#### Scenario: retryable to failed when retries are exhausted
- **WHEN** a `retryable` task's attempt count reaches the retry bound
- **THEN** the tasks row status becomes `failed` and the row and its events remain readable

#### Scenario: review outcomes keep rejected work traceable
- **WHEN** the architect reviews an `awaiting-review` task
- **THEN** the reviews row records pass or fail; pass sets `reviewed`, fail sets `rejected`, and `failed`/`rejected` rows remain readable with their events

#### Scenario: integrated to approved-merge on human approval
- **WHEN** the architect integrates a `reviewed` task into `ai/integration`, then a human approves the merge to a protected branch
- **THEN** the tasks row status becomes `integrated` and then `approved-merge`; `main` is unchanged (ADR-028)

#### Scenario: Clean exit without completion report is worker loss
- **WHEN** a worker exits cleanly while `running` under a lease token that never called `task_complete` or saved a checkpoint for this attempt, and the controller is alive
- **THEN** the tasks row status becomes `retryable` with reason `exited-without-report`, the lease is released at exit, the checkout and checkpoints are kept, exactly one launch exists per attempt, and repeated silent exits exhaust the retry budget into `failed` — never a relaunch under the same token
