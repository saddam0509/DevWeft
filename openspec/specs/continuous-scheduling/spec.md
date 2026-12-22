# continuous-scheduling Specification

## Purpose
Defines the DevWeft product scheduler's continuous, work-conserving behaviour: every tick leases
all runnable work, a single blocked task or failed launch never stalls independent work, progress
is durable and restart-safe, worker recovery is bounded, and an empty runnable queue is always
classified and explained rather than mistaken for completion (DW-004, DW-009, DW-010; ADR-014, ADR-017, ADR-021).

## Requirements

### Requirement: Work-conserving tick

The scheduler tick SHALL lease every task that is runnable in that tick — dependencies satisfied,
an eligible candidate exists, and global, per-project and device capacity remain — until capacity
is exhausted or no runnable task remains. The tick SHALL NOT stop at the first ineligible,
blocked, quota-paused or review-waiting task while any independent task is runnable. (DW-004, DW-009; ADR-014, ADR-017)

#### Scenario: Independent task leases while sibling is blocked

- **WHEN** task A is `blocked` (or quota-ineligible) and task B is `ready` with satisfied dependencies and an eligible candidate
- **THEN** the tick leases B in that tick and A remains blocked, with B's lease unaffected by A's state

#### Scenario: All runnable tasks lease until capacity is exhausted

- **WHEN** three tasks are runnable and global capacity admits only two leases
- **THEN** exactly two tasks are leased that tick, the third stays `ready`, and no runnable capacity is left idle while the third could have been leased instead of one of the two

#### Scenario: Review queue never blocks ready work

- **WHEN** task A is `awaiting-review` and task B is `ready` and runnable
- **THEN** the tick leases B; A stays queued for review

### Requirement: Dependency-aware blocker isolation

The scheduler SHALL evaluate each task's dependencies independently against the satisfied set
(`reviewed`, `integrated`, `approved-merge`). A task SHALL be promotable only when every named
dependency exists and is in the satisfied set. Unsatisfied, missing, `failed` or `rejected`
dependencies SHALL block only their dependents; unrelated tasks proceed. (DW-004, DW-010; ADR-017)

#### Scenario: Unsatisfied dependency blocks only its dependent

- **WHEN** task C depends on unfinished task D, and task E has no dependencies
- **THEN** C stays unpromoted (`draft` or `blocked`) and E is promoted/leased normally

#### Scenario: Missing dependency blocks only its dependent

- **WHEN** task C names a dependency id with no tasks row
- **THEN** C is not promoted, no lease is created for C, and other runnable tasks still lease

#### Scenario: Failed or rejected dependency blocks dependents only

- **WHEN** task D is `failed` (or `rejected`) and task C depends on D
- **THEN** C never promotes on that dependency, the block is classifiable as unresolved-dependency, and independent tasks continue

### Requirement: Durable progress and restart-safe scheduling

The scheduler SHALL derive every tick decision — lease liveness, expiry, promotion, retry
exhaustion, eligibility context and blocked-state reporting — from store rows, so a controller
restarted over the same store ticks to the identical outcome without in-memory history. Any
per-task eligibility context or blocked signature that today exists only in memory SHALL be
persisted in the store or deterministically re-derived from the task row on restart. (DW-010; ADR-017)

#### Scenario: Restarted controller ticks identically

- **WHEN** the controller restarts over the same store file with ready, retryable and blocked tasks
- **THEN** the next tick promotes, leases, retries and reports no-eligible exactly as the pre-restart controller would, with no duplicated events for unchanged blocked states beyond at most the single re-derivation emission

#### Scenario: Eligibility context survives restart

- **WHEN** a task was created with a non-default role/minContext/requireReasoning and the controller restarts
- **THEN** leasing still evaluates that task with its stored context, not the defaults

#### Scenario: Checkpointed work resumes after restart

- **WHEN** a `checkpointed` task's controller restarts
- **THEN** the task returns to `ready`, keeps its checkpoint and checkout, and the next lease resumes from the checkpoint

### Requirement: Automatic continuation without an architect

The scheduler SHALL continue leasing, expiring, checkpoint-releasing, retrying and failing tasks
with no architect or reviewer eligible, and the serve loop SHALL keep ticking and dispatching
until shutdown. Only tasks needing a recorded human decision move to `blocked`; no other task
waits for an architect. (DW-009, DW-010; ADR-014)

#### Scenario: Ready work finishes with no leader

- **WHEN** no architect candidate is eligible (leadership vacant) and a `ready` task has an eligible worker
- **THEN** the scheduler leases the task, the worker may complete it, and it queues for review

#### Scenario: Expiry and retry continuation needs no human

- **WHEN** a `leased` task's expiry passes before start, or a `running` task's lease expires
- **THEN** the task returns to `ready`/`retryable` on the next tick automatically, with no manual intervention

### Requirement: Bounded worker recovery with different-provider fallback

Worker loss, stall, crash and clean-exit-without-report SHALL move `running → retryable`
consuming one attempt; limit-pause and sandbox-unavailable SHALL return to `ready` without
consuming a retry. Recovery leasing SHALL consider only eligible candidates on a different
provider than the failed/limited one. Retries SHALL be bounded by the persisted attempt count;
exhaustion SHALL move the task to `failed` with exactly one escalation event. (DW-010, DW-011; ADR-021)

#### Scenario: Crashed worker retries on a different provider

- **WHEN** a worker on provider P crashes and an eligible candidate on provider Q exists
- **THEN** the task moves to `retryable` and the next lease goes to a Q candidate, never another account of P

#### Scenario: Retry budget bounds silent exits

- **WHEN** a worker repeatedly exits cleanly without `task_complete` or checkpoint
- **THEN** each exit consumes one attempt, and at `maxAttempts` the task becomes `failed` — never an unbounded relaunch loop

#### Scenario: Limit pause does not consume a retry

- **WHEN** a running task's account is limit-paused
- **THEN** the lease is released, the task returns to `ready` without consuming a retry, and recovery follows the different-provider rule

#### Scenario: Exhaustion escalates exactly once

- **WHEN** a task's final allowed attempt crashes and the task becomes `failed`
- **THEN** exactly one `supervision.escalated` event records the attempt reasons

### Requirement: Reliable ownership and single live attempt

Lease acquisition SHALL be compare-and-set with a per-task strictly increasing fencing token;
exactly one live attempt may hold a task at a time. The dispatcher SHALL NOT launch a `running`
task again under the same token when no live attempt exists (recovery belongs to lease expiry
and restart reconciliation). Stale-token writes SHALL be refused and counted. (DW-010; ADR-017)

#### Scenario: No parallel attempts on one task

- **WHEN** a task is `running` under token T and any actor tries to lease or launch it again
- **THEN** no second lease or launch exists under T, and a stale-token write changes nothing

#### Scenario: Dead running attempt is not relaunched under the same token

- **WHEN** a task is `running` with a current lease but no live dispatcher attempt
- **THEN** dispatch refuses the launch, records the refusal, and recovery proceeds via expiry/reconciliation under a new token

### Requirement: Per-task dispatch isolation

A failure to launch one leased task — missing repository configuration, no candidate, blocked
coder chain, or sandbox unavailable — SHALL be recorded against that task alone and SHALL NOT
abort dispatch of sibling leased tasks in the same pass. One poisoned task SHALL NOT starve
independent work. (DW-009, DW-010; ADR-014)

#### Scenario: Missing repository for one task does not block siblings

- **WHEN** leased task A has no configured repository and leased task B is launchable
- **THEN** A's launch is refused with a recorded reason and B still launches in the same dispatch pass

#### Scenario: Blocked coder chain refuses only its launches

- **WHEN** the coder role chain has no eligible member and two tasks await dispatch
- **THEN** each launch is refused naming the `coder` role, and neither refusal stops the scheduler tick or other eligible work

### Requirement: Safe leadership transfer never stalls scheduling

Leadership reconciliation SHALL run before scheduling each tick; a vacancy, transfer or renewal
SHALL NOT delay, skip or block leasing of ready work in that tick. Transfer follows eligibility
(handover on ineligibility, anti-flap hold, expiry, restart reconciliation) under the living
`architect-leadership` spec; a successor acts from stored state only. (DW-007, DW-010; ADR-017, ADR-021)

#### Scenario: Vacancy does not stall the tick

- **WHEN** leadership is vacant and a `ready` task is runnable
- **THEN** the tick still leases the task in the same pass

#### Scenario: Transfer preserves queued work

- **WHEN** leadership transfers to a new holder
- **THEN** queued reviews and ready tasks remain visible from the store and scheduling continues without loss or duplication

### Requirement: Recipe-applied candidates are picked up without restart
The scheduler SHALL pick up updated `allowedRunners` and reviewed overlay candidates immediately after a recipe is applied through the serve-layer reload mechanism, without requiring a process restart. (DW-004, DW-009; ADR-014, ADR-041)

#### Scenario: Applied recipe candidates become eligible immediately
- **WHEN** a recipe is applied with `--confirm-overlay` while `devweft serve` is running
- **THEN** the next scheduler tick evaluates the rebuilt candidate set and may lease ready tasks to the newly eligible runner

#### Scenario: Unconfirmed apply does not make overlay runners schedulable
- **WHEN** a recipe is applied without `--confirm-overlay`
- **THEN** the overlay runner is not added to `allowedRunners` or reviewed overlay and is not leased by the scheduler

### Requirement: Parallel workers are proven from scheduler events

The stand-in journey SHALL prove that two workers ran at the same time from the controller's events (each first attempt launched before either first attempt exited), not from files shared between workers, because sandboxed workers have private temporary and home folders. (DW-007; ADR-039)

#### Scenario: Two tasks run in parallel under the sandbox

- **WHEN** two ready tasks are dispatched with `maxWorkers: 2` and sandboxed stand-in agents
- **THEN** both commit, and the later first `attempt-launched` precedes the earlier first `attempt-exited`

#### Scenario: Sequential runs are not mistaken for parallel

- **WHEN** the same journey runs with `maxWorkers: 1`
- **THEN** the parallel assertion fails

### Requirement: Dependency queue drains without nudges
The controller SHALL launch each dependent task once its dependencies pass review, with no resume, retry or relaunch command, and SHALL NOT launch it earlier (DW-008, DW-009, ADR-039).

#### Scenario: Six dependent tasks drain
- **WHEN** six tasks with dependencies are planned with two worker slots and each finished task passes review
- **THEN** every task is launched exactly once and reaches `reviewed`
- **AND** no dependant launches before each dependency is reviewed

### Requirement: Held task blocks only its dependants
The controller SHALL keep launching tasks that do not depend on a held task, and SHALL NOT launch the held task or its dependants until the hold is released (DW-004, DW-009).

#### Scenario: Hold and release
- **WHEN** a ready task with a dependency chain is held
- **THEN** independent tasks finish while the held task and its dependants have no attempt
- **AND** releasing the hold lets them all finish

### Requirement: Restart mid-run does not double dispatch
After a restart the controller SHALL reconcile interrupted attempts before dispatching them again, and SHALL NOT run two attempts of one task at the same time (ADR-017).

#### Scenario: Controller stopped while workers run
- **WHEN** the controller receives SIGTERM with two attempts running and is started again
- **THEN** each interrupted attempt ends before its task's next attempt launches
- **AND** all pending tasks still finish

### Requirement: Work continues with every architect paused

When every architect tier is limit-paused, the scheduler SHALL still launch ready tasks on eligible worker routes, and `architect status` SHALL report no active architect and name the pause.

#### Scenario: All architects unavailable

- **WHEN** each architect account is limit-paused and a worker route is eligible
- **THEN** ready tasks launch on the worker route and reach awaiting-review

### Requirement: Stopped free routes never fall back to paid

Under free-only spend, when every free route is limit-paused, ready tasks SHALL stay ready with no attempt launched, and the events SHALL record the limit pause and a quota wait.

#### Scenario: Only a paid route remains

- **WHEN** the free route is limit-paused and a priced route is reachable
- **THEN** no attempt launches and the task stays ready
