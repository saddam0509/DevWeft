# controller Specification Delta

## MODIFIED Requirements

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
