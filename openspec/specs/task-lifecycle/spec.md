# task-lifecycle Specification

## Purpose
Defines the DevWeft controller task contract, state machine, leases, per-task checkouts, checkpoints, review queue, ai/integration integration, store schema, CLI, loopback API and MCP task-tool surfaces, and permissions for one authoritative scheduler across projects.

## Requirements

### Requirement: Task contract
The system SHALL keep one tasks row per task: id, project_id, source requirement, objective, in/out scope, dependencies, acceptance criteria, expected tests and evidence, selected skills, branch, cost ceiling, status and attempt, plus `changeName` (required on manual create) and `specItemId`; a manual create appends its line to that change's `tasks.md` or creates the change first. (PRD DW-009, DW-024, DW-004; ADR-014)

#### Scenario: Architect plans a task in draft state
- **WHEN** the architect submits a task with objective and acceptance criteria for a project
- **THEN** the store gains a tasks row with status `draft`, that project's `project_id` and a stable task id, and no lease row exists for it

#### Scenario: Incomplete draft stays out of the scheduler
- **WHEN** a draft task lacks its objective or acceptance criteria
- **THEN** the scheduler never moves it to `ready` and writes no events row for it

#### Scenario: Task carries its change link
- **WHEN** a task is created with `changeName` and `specItemId`
- **THEN** its tasks row records both values, and its line exists in that change's `tasks.md` with the same `specItemId`

#### Scenario: Manual create with a new change name
- **WHEN** a task is created manually with a `changeName` whose folder does not exist
- **THEN** the change is created (proposal stub plus `tasks.md`) and the task's line is appended and checked against its initial `draft` status

### Requirement: Allowed state transitions
The system SHALL allow only the transitions here and in the two transition requirements below, and refuse any other. Progress edges: draft→ready, ready→leased, leased→running, running→awaiting-review, awaiting-review→reviewed, awaiting-review→rejected, reviewed→integrated, integrated→approved-merge. `failed`, `rejected` and `cancelled` are terminal; no edge skips review or writes to a protected branch. (EXECUTION lifecycle; PRD DW-010, DW-024; ADR-014; task-lifecycle-controls)

#### Scenario: Undeclared transition is refused
- **WHEN** any actor requests a status change not declared by the transition requirements, such as ready→awaiting-review
- **THEN** the request is refused, the status is unchanged and an events row records the refusal

### Requirement: Interruption and recovery transitions
The system SHALL also allow: ready→blocked, running→blocked, blocked→ready, leased→ready (lease expiry before start), running→checkpointed, checkpointed→ready, running→retryable (worker loss or lease expiry), running→ready (limit pause, no retry consumed), leased/running→ready (crash reconciliation, no retry consumed), retryable→leased and retryable→failed. (EXECUTION lifecycle; PRD DW-010; ADR-014, ADR-017)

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

### Requirement: Owner-command transitions
The system SHALL allow owner-command edges: draft/ready/blocked/checkpointed/retryable/leased/running→cancelled, ready→blocked with `owner-hold: <reason>` (released by blocked→ready), running→checkpointed (owner pause), and draft→blocked on a cancelled dependency. A `draft` task SHALL carry a `draft-held` marker event (no status change) blocking promotion until `mark-ready` clears it; distinct from `owner-hold`, and `hold-draft`/`mark-ready` outside `draft` SHALL be refused.

#### Scenario: Cancelled is terminal and never satisfies a dependency
- **WHEN** a task with dependents is cancelled
- **THEN** the task is `cancelled`, satisfies no dependency, and its `draft`/`ready` dependents become `blocked` with reason `dependency cancelled: <id>`

#### Scenario: Owner pause checkpoints a running task
- **WHEN** the owner pauses a `running` task
- **THEN** the live attempt is stopped with reason `owner-pause`, the lease is released, the task is `checkpointed` with its checkout kept, and the next attempt's prompt carries "Resumed after owner pause" plus any owner notes

#### Scenario: Held draft is never promoted
- **WHEN** a complete draft carries the `draft-held` marker and the scheduler ticks
- **THEN** the task stays `draft`, no lease is created, and a deduplicated `owner-only` blocker with reason `draft-held` is recorded (F6)

#### Scenario: Mark ready clears the hold
- **WHEN** the owner issues `mark-ready` on a held draft
- **THEN** the marker clears, the task stays `draft` until the next tick's unchanged promotion phase, and an incomplete draft records `missing-decomposition` instead of promoting (F6)

#### Scenario: Hold-draft outside draft is refused
- **WHEN** `hold-draft` or `mark-ready` targets a non-`draft` task
- **THEN** the command is refused with the status unchanged and the refusal recorded (F6)

### Requirement: Eligibility-gated leasing
The scheduler SHALL build ctx from the task (role, minContext, requireReasoning) and project settings, and lease a task only to an eligible candidate (`eligible` is true exactly when reasons is empty); when none is eligible, controller-recovery's no-eligible-model behaviour applies (task stays `ready`, reasons recorded as an event). (ADR-021; PRD DW-008, DW-023)

#### Scenario: Eligible candidate is leased
- **WHEN** the scheduler finds a candidate with `eligible()` returning empty reasons and capacity is free
- **THEN** a leases row is created for that candidate and the task moves `ready → leased`

### Requirement: Leases with fencing tokens
The system SHALL keep leases rows: id, task_id, owner, token, expiry, acquired_at, renewed_at. Token is monotonic per task across all of the task's leases (never reused, strictly increasing); acquisition is compare-and-set; renewal with the current token extends expiry. Stale-writer refusal is specified in controller-recovery. (ADR-017; ADR-018)

#### Scenario: Lease renewal extends expiry
- **WHEN** the lease owner renews before expiry with the current token
- **THEN** expiry is moved later and the token is unchanged

#### Scenario: Tokens increase across a task's leases
- **WHEN** a task is leased, released, and leased again
- **THEN** the second lease's token is strictly greater than the first lease's token

#### Scenario: Acquire while leased is refused
- **WHEN** a second owner tries to acquire a task whose lease has not expired
- **THEN** no lease is granted and the current token is unchanged

#### Scenario: Renew with a stale token is refused
- **WHEN** a renewal carries a token older than the current lease token
- **THEN** the renewal is refused and expiry is unchanged

### Requirement: Per-task checkout
The system SHALL create one `git clone --shared` checkout per task on branch `task/<id>-<slug>`, mount the main object store read-only and the clone writable inside the worker sandbox, and clean up the checkout (and its alternates) when the task reaches a terminal state, never running `git gc --prune` on the main repository while clones borrow its objects. (ADR-022; PRD DW-014)

#### Scenario: Checkout created on lease
- **WHEN** a task moves to `leased`
- **THEN** a shared clone exists at `<data>/checkouts/<project>/<task>` on branch `task/<id>-<slug>` with the main object store bound read-only

#### Scenario: Cleanup leaves main untouched
- **WHEN** a task reaches `failed`, `rejected` or `approved-merge`
- **THEN** the task checkout is removed and no main ref or object is modified

#### Scenario: Provider returns the sandbox mount paths
- **WHEN** the checkout provider creates a checkout for a task
- **THEN** it returns the clone path as the only writable mount and the main object store path (`<repo>/.git/objects`, or `<repo>/objects` for a bare repo) as the only read-only mount

#### Scenario: Existing task branch and checkout are reused on resume
- **WHEN** a task is leased again after `blocked`, `retryable` or `checkpointed` and its checkout already exists
- **THEN** the provider returns the existing clone on its task branch without re-cloning or losing committed worker work

#### Scenario: A commit in the clone does not move main
- **WHEN** a worker commits on the task branch inside the shared clone
- **THEN** the commit exists in the clone and the main repository's `main` ref is unchanged

#### Scenario: Invalid task id, project id or slug is refused before git runs
- **WHEN** a task id, project id or slug contains a path separator, `..`, or other characters outside the slug pattern
- **THEN** creation is refused with an error and no git command runs and no directory is created

#### Scenario: Removal is idempotent and touches only the clone
- **WHEN** a checkout is removed twice
- **THEN** the second removal succeeds as a no-op, the clone directory is gone, and the main repository's refs and objects are unchanged, with no `git gc --prune` run on it

### Requirement: Checkpoints
The system SHALL persist checkpoints (worker state, progress, evidence reference) on worker MCP `checkpoint` calls; a checkpoint during work saves a row and keeps status `running`; `checkpointed` means the worker stopped after saving one. A resumed worker SHALL continue from the latest checkpoint without duplicating prior writes. (EXECUTION scenario 3; PRD DW-010, DW-013)

#### Scenario: Checkpoint during work keeps running
- **WHEN** a worker calls `checkpoint` with the current fencing token and keeps working
- **THEN** a checkpoints row is saved and the tasks row status stays `running`

#### Scenario: Resume from latest checkpoint
- **WHEN** a new worker takes a `checkpointed` or `retryable` task after rescheduling
- **THEN** it starts from the latest checkpoints row for the attempt and makes no store write that repeats an earlier checkpoint's content

#### Scenario: Checkpoint with a stale token is refused
- **WHEN** a worker calls `checkpoint` with a token older than the current lease token
- **THEN** no checkpoints row is saved

### Requirement: Review queue and ai/integration integration
The system SHALL queue completed tasks for review, let the architect record pass/fail, let the architect integrate `reviewed` work into `ai/integration`, and require human approval for any merge to a protected branch; failed and rejected work stays traceable. (PRD DW-009, DW-014; ADR-028)

#### Scenario: Review pass integrates to ai/integration
- **WHEN** the architect marks an `awaiting-review` task as passed
- **THEN** the task becomes `reviewed` and may be integrated into `ai/integration`

#### Scenario: Review fail sets rejected
- **WHEN** the architect marks an `awaiting-review` task as failed
- **THEN** the task becomes `rejected` and remains readable with its review events

#### Scenario: Protected-branch merge needs human approval
- **WHEN** any actor attempts to merge `ai/integration` or a task branch to a protected branch
- **THEN** the merge happens only with explicit human approval; agents and the architect cannot self-approve

### Requirement: Work continues without an architect
The system SHALL keep leasing `ready` tasks to eligible workers and keep `awaiting-review` tasks queued when no architect or reviewer candidate is eligible; only tasks needing an unmet decision move to `blocked`. (EXECUTION scenario 2; PRD DW-009, DW-010; ADR-014)

#### Scenario: Ready work continues with no eligible architect
- **WHEN** no architect candidate is eligible and a `ready` task has an eligible worker candidate with capacity
- **THEN** the scheduler leases the task and the worker runs it

#### Scenario: Review waits with no eligible reviewer
- **WHEN** no reviewer candidate is eligible
- **THEN** `awaiting-review` tasks stay queued and no other task is blocked or delayed beyond capacity rules

### Requirement: Global and per-project concurrency limits
The system SHALL enforce a global concurrency cap across all projects and a per-project cap, both through the one shared scheduler, and SHALL filter every store query by `project_id` so no cross-project reads or writes occur. (EXECUTION scenario 5; PRD DW-004; ADR-017)

#### Scenario: Global cap reached in another project
- **WHEN** the global cap is reached by tasks of project A
- **THEN** a `ready` task of project B is not leased until capacity frees

#### Scenario: Per-project cap limits only its project
- **WHEN** project A's per-project cap is reached while global capacity remains
- **THEN** project A tasks wait in `ready` and project B tasks may still be leased

#### Scenario: No cross-project reads
- **WHEN** a task status query runs for project A
- **THEN** it returns only rows whose `project_id` matches project A

### Requirement: Store schema
The system SHALL keep tables tasks, task_deps, leases, checkpoints, reviews, integrations, events and ui_sessions with columns and keys as designed, `project_id` on every project-scoped row, and an append-only events table whose AUTOINCREMENT id is the SSE id and is never reused. (ADR-017)

#### Scenario: Every row carries project_id
- **WHEN** any project-scoped row is inserted into tasks, task_deps, leases, checkpoints, reviews or integrations
- **THEN** the row has a non-null `project_id` matching its project

#### Scenario: Events ids are append-only and never reused
- **WHEN** events are written after a controller restart
- **THEN** each new event id continues the AUTOINCREMENT sequence and no earlier id is reused

#### Scenario: Migrations are forward-only and recorded
- **WHEN** the store opens a fresh database file
- **THEN** a `schema_version` row records version 2 and opening a database recorded at a higher version is refused

#### Scenario: Insert without project_id is refused
- **WHEN** a project-scoped row is inserted without `project_id`
- **THEN** the schema refuses the insert

### Requirement: Task CLI commands
The system SHALL expose task commands `devweft task plan`, `list`, `status`, `checkout`, `review`, `resume` and the human-only `approve-merge`, operating on the store through the controller API (never directly against the store from a client command). (PRD DW-003, DW-024; ADR-028)

#### Scenario: Task list shows per-project status
- **WHEN** a user runs `devweft task list --project <id>`
- **THEN** it prints each task's id, status, branch and attempt for that project only

#### Scenario: Human approves a protected-branch merge
- **WHEN** the human runs `devweft task approve-merge <id>` on an `integrated` task and confirms
- **THEN** the task moves to `approved-merge` and the approval is recorded in integrations

#### Scenario: Agent or architect cannot approve-merge
- **WHEN** an agent or the architect attempts `task approve-merge` without the human confirmation flag
- **THEN** the command is refused and the task status is unchanged

#### Scenario: Checkout command renders branch and path as data
- **WHEN** a user runs `devweft task checkout <id>`
- **THEN** output names the task branch `task/<id>-<slug>` and the deterministic checkout path `<data>/checkouts/<project>/<task>`

### Requirement: Loopback HTTP/JSON and SSE task endpoints
The system SHALL expose task endpoints over loopback HTTP/JSON (POST commands, GET reads) and SSE for live progress whose event id is the event-table id, with resume via `Last-Event-ID` and flushed headers on stream open. (ADR-018)

#### Scenario: SSE resume replays only missing events
- **WHEN** a client reconnects an SSE stream with `Last-Event-ID: <n>`
- **THEN** it receives exactly the events with id greater than `n`, and the stream opens only after headers are flushed

#### Scenario: Task status via GET
- **WHEN** a client GETs the task endpoint for an existing task id
- **THEN** it receives the task's status, lease token, expiry and attempt as JSON

### Requirement: MCP task tools
The system SHALL expose MCP task tools `task_complete` and `checkpoint` through the DevWeft-hosted MCP server configured into the worker CLI, and every call SHALL carry and pass the current fencing-token check before state changes; refusal of stale calls is specified in controller-recovery. (ADR-014; ADR-018; ADR-038)

#### Scenario: task_complete with valid token
- **WHEN** a worker calls `task_complete` with the current fencing token and committed changes on `task/<id>-<slug>`
- **THEN** the task moves to `awaiting-review` and a reviews row is queued

#### Scenario: checkpoint during work saves a row and keeps running
- **WHEN** a worker calls `checkpoint` with the current fencing token and keeps working
- **THEN** a checkpoints row is saved and the tasks row status stays `running`

### Requirement: Permissions
The system SHALL enforce: the scheduler (controller) alone assigns leases (eligible candidate + capacity); the architect plans tasks, reviews work and integrates reviewed work into `ai/integration`; workers act only inside their own task checkout via `checkpoint`/`task_complete`; the human alone approves protected-branch merges and may override scheduler assignment. (Trust zones TECHNICAL-ARCHITECTURE.md §5; PRD DW-009, DW-014)

#### Scenario: Agent confined to its checkout
- **WHEN** an agent attempts a store write outside its own task or a merge to a protected branch
- **THEN** the action is refused

#### Scenario: Scheduler assigns leases, not the architect
- **WHEN** the architect asks for a specific worker to take a task
- **THEN** no lease is created by that request; the scheduler leases per eligibility and capacity, and only a human may override

#### Scenario: Architect integrates, human approves
- **WHEN** the architect integrates `reviewed` work into `ai/integration`
- **THEN** integration succeeds; the subsequent protected-branch merge requires the human's explicit approval

### Requirement: A secret in the branch diff refuses completion with secret-detected
Before `running → awaiting-review`, the controller SHALL scan the task branch diff for exact vault secrets and known key patterns (`sk-…`, `AIza…`, `ghp_…`, `xox…`). A hit SHALL refuse the transition: status stays `running`, a `transition-refused` event records reason `secret-detected` naming only file and line, and the refusal SHALL NOT contain the secret. Only a completed scan with no findings SHALL allow completion. (ADR-041 decision 2; ADR-014, DW-023)

#### Scenario: Vault secret in the diff blocks review
- **WHEN** a worker calls `task_complete` and the branch diff contains an exact vault secret
- **THEN** the task stays `running`, a `transition-refused` event records reason `secret-detected` naming only the file and line (no secret value), and no reviews row is created

#### Scenario: Known key pattern in the diff blocks review
- **WHEN** a worker calls `task_complete` and the branch diff contains a `sk-…` shaped token that is not a vault secret
- **THEN** the transition is refused with reason `secret-detected`, naming file and line only

#### Scenario: Clean diff completes normally
- **WHEN** a worker calls `task_complete` and the branch diff contains no vault secret and no known pattern
- **THEN** the task moves to `awaiting-review` and a reviews row is queued, exactly as before

### Requirement: An unscannable branch diff refuses completion (fail closed)
When the branch diff cannot be scanned (missing checkout, no derivable base, git failure, unknown repository, or a checkout `.git` entry that fails pointer validation before any host git), the controller SHALL refuse `running → awaiting-review`: status stays `running`, no reviews row is created, and a `transition-refused` event records reason `leak-scan-unavailable` with the cause, never a secret value or diff output. (#115; ADR-041; DW-023)

#### Scenario: Missing checkout refuses completion as scan unavailable
- **WHEN** a worker calls `task_complete` and the task checkout does not exist
- **THEN** the task stays `running`, no reviews row is created, and a `transition-refused` event records reason `leak-scan-unavailable` naming the missing checkout as the cause

#### Scenario: Git failure refuses completion as scan unavailable
- **WHEN** a worker calls `task_complete` and the diff command fails or throws (broken checkout, unreadable ref, runner error)
- **THEN** the task stays `running`, no reviews row is created, and a `transition-refused` event records reason `leak-scan-unavailable` naming the git failure as the cause without quoting diff output or any secret

#### Scenario: Tampered checkout pointer refuses completion as scan unavailable
- **WHEN** a worker calls `task_complete` and the checkout's `.git` entry fails the pointer validation (#114) that runs before any host git
- **THEN** the task stays `running`, no reviews row is created, no host git runs on the invalid checkout, and a `transition-refused` event records reason `leak-scan-unavailable` naming the pointer validation failure as the cause

#### Scenario: Absent base ref refuses completion as scan unavailable
- **WHEN** a worker calls `task_complete` and the task has no recorded base ref to diff against, and the merge-base fallback against the repository HEAD also fails
- **THEN** the task stays `running`, no reviews row is created, and a `transition-refused` event records reason `leak-scan-unavailable` naming the absent base ref as the cause

#### Scenario: Task created without an explicit base ref completes when the diff is clean
- **WHEN** a task created through serve/API without an explicit base ref is completed and its branch diff (against the base commit recorded at checkout creation) contains no vault secret and no known pattern
- **THEN** the task moves to `awaiting-review` and a reviews row is queued, exactly as a task with an explicit base ref

#### Scenario: Legacy task uses the merge-base fallback
- **WHEN** a worker calls `task_complete` for a legacy task with no recorded base ref (created before recording existed) and the checkout's branch derives from the registered repository HEAD
- **THEN** the scan diffs against the merge-base of the checkout HEAD and the repository HEAD; a clean diff completes normally and a secret-bearing diff is refused with `secret-detected`

### Requirement: Classifiable blocker reasons

Every task that cannot currently be leased SHALL carry a durable, inspectable blocker reason
distinguishing unresolved-dependency, missing-decomposition, owner-only, quota, and
reviewer/architect vacancy. The reason SHALL be recorded in the store event stream (and the
supervision/task surfaces where present), never only in controller memory. (DW-009, DW-010, DW-024; ADR-017, ADR-021)

#### Scenario: Dependency-blocked task names its blockers

- **WHEN** a task cannot promote because a dependency is unfinished, missing, `failed` or `rejected`
- **THEN** the recorded reason names each blocking dependency id and its status, and independent tasks still lease

#### Scenario: Incomplete draft names what is missing

- **WHEN** a `draft` task lacks its objective or acceptance criteria
- **THEN** the recorded reason is `missing-decomposition` naming the absent fields, and the task stays unpromoted with no lease

#### Scenario: Owner-only block is explicit

- **WHEN** a task is `blocked` pending a human decision, an `approved-merge` human approval, or a secret-detected refusal
- **THEN** the recorded reason is `owner-only` with the action needed, and no agent or leader can clear it

### Requirement: Blocked and draft tasks never delay independent work

A `blocked`, incomplete `draft`, `awaiting-review`, quota-paused `ready` or `retryable`-exhausted
task SHALL NOT delay promotion or leasing of any independent runnable task in the same or any
later tick, across projects as well as within a project (subject only to the global/per-project
caps). (DW-004, DW-009; ADR-014, ADR-017)

#### Scenario: Blocked task beside runnable task

- **WHEN** task A is `blocked` and task B is runnable in the same project
- **THEN** B promotes and leases on the next tick without waiting for A's blocker

#### Scenario: Incomplete draft beside runnable task

- **WHEN** an incomplete draft and a complete runnable task coexist
- **THEN** the complete task leases; the draft stays unpromoted and unleased

#### Scenario: Blocker clearing resumes automatically

- **WHEN** a blocked task's recorded blocker clears (dependency reaches the satisfied set, decision recorded, missing fields supplied)
- **THEN** the task returns to `ready` and becomes leasable on a subsequent tick without manual rescheduling

### Requirement: Integration merges the task branch into ai/integration
Integrating a `reviewed` task SHALL merge its task branch into `ai/integration` in the project's source repository with `--no-ff`, creating `ai/integration` from the project's target branch when it does not exist, and SHALL never write to the target or a protected branch. (PRD DW-014, DW-022; ADR-022, ADR-028)

#### Scenario: Clean merge integrates the task
- **WHEN** the architect integrates a `reviewed` task whose branch merges cleanly
- **THEN** `ai/integration` contains the task commit via a merge commit, the target branch ref is unchanged, and the task status becomes `integrated`

#### Scenario: Missing ai/integration is created from the target branch
- **WHEN** the first task is integrated and `ai/integration` does not exist
- **THEN** `ai/integration` is created from the target branch tip and then receives the `--no-ff` merge commit

### Requirement: Integration records the merge commit
A clean integration SHALL record the merge commit SHA in the task's events (`integration-recorded` naming the target branch and task branch) and the status becomes `integrated` only with that record. (PRD DW-022; ADR-017)

#### Scenario: Merge SHA is in the event stream
- **WHEN** an integration completes cleanly
- **THEN** an `integration-recorded` event names the full merge commit SHA, `ai/integration` and the task branch

### Requirement: Conflicting integration changes nothing
A conflicting integration SHALL leave `ai/integration` and the task unchanged: status stays `reviewed`, an event names the conflicting paths, and no automatic resolution is attempted. (PRD DW-014; ADR-028)

#### Scenario: Conflict refuses and names paths
- **WHEN** the task branch conflicts with `ai/integration`
- **THEN** the task stays `reviewed`, `ai/integration` is unchanged, and the refusal names each conflicting path

### Requirement: Integration never touches the user's working tree
Integration SHALL use git plumbing so the checked-out branch and working tree are never modified; a dirty working tree on `ai/integration` SHALL refuse with a clear message and change nothing. (PRD DW-014; ADR-022, ADR-028)

#### Scenario: Dirty ai/integration working tree refuses
- **WHEN** the source repository has uncommitted changes on `ai/integration`
- **THEN** integration is refused, the working tree and every ref are unchanged, and the task stays `reviewed`

### Requirement: Integration reads the task tip from its checkout
The task tip SHALL be fetched from the task's per-task checkout — never resolved from the source repository's own task ref, which may sit at the branch base while the work commit lives only in the checkout. `merged` SHALL be reported only when `ai/integration` contains that fetched tip. (PRD DW-014, DW-022; ADR-022)

#### Scenario: Stale source ref still integrates the checkout work
- **WHEN** the source repo's task ref points at the base but the checkout holds a new work commit
- **THEN** `ai/integration` gains a merge whose second parent is that work commit, the merge SHA differs from the old tip, and the source task ref is unchanged

#### Scenario: Missing checkout refuses
- **WHEN** the task checkout is missing or invalid
- **THEN** integration is refused, `ai/integration` is unchanged, and the task stays `reviewed`

### Requirement: Checked-out ai/integration refuses integration
Whenever `ai/integration` is checked out in any worktree — main tree or a linked worktree, clean or dirty — integration SHALL refuse with a message telling the user to switch that worktree to another branch first, changing nothing. (PRD DW-014; ADR-028)

#### Scenario: Clean checked-out ai/integration refuses
- **WHEN** `ai/integration` is checked out with a clean tree
- **THEN** integration is refused, every ref and file is unchanged, and the task stays `reviewed`

#### Scenario: Linked worktree on ai/integration refuses
- **WHEN** a linked worktree has `ai/integration` checked out while the main tree is elsewhere
- **THEN** integration is refused and the linked worktree's files are unchanged

### Requirement: Every task belongs to a change; standalone is warned
Every task SHALL belong to an OpenSpec change in its project's repository: `changeName` is REQUIRED on every manual create (Web dialog, TUI, CLI, API) and `specItemId` is the stable id of its line in that change's `tasks.md`. Only migration-era rows are standalone; the one-time `devweft spec link` SHALL assign each a change or a generated 'legacy-tasks' change. (PRD DW-004, DW-009; ADR-036)

#### Scenario: Linked task names its change and line
- **WHEN** a task has `changeName` and `specItemId`
- **THEN** the link identifies the change folder under `openspec/changes/` and the line `tasks.md#<specItemId>` in its `tasks.md`

#### Scenario: Create without changeName is refused
- **WHEN** any manual create (Web dialog, TUI, CLI or API) omits `changeName`
- **THEN** the create is refused with an error, no task row is written and no file is touched

#### Scenario: Legacy standalone task shows one clearly visible warning
- **WHEN** a migration-era task has no `changeName`
- **THEN** every view of that task shows one clearly visible warning that it belongs to no OpenSpec change, and its status still changes normally

#### Scenario: devweft spec link migrates legacy tasks
- **WHEN** the one-time `devweft spec link` runs
- **THEN** each standalone task is assigned its chosen change or the generated 'legacy-tasks' change, leaving zero standalone tasks

### Requirement: Manual creation appends to tasks.md or creates the change
When a task is created manually (Web dialog, TUI, CLI or API) the system SHALL append its line (with a stable `specItemId`) to its `changeName`'s `tasks.md`, or first create the change (proposal stub plus `tasks.md`); `changeName` SHALL match ^[a-z0-9][a-z0-9-]*$ with no '..' or '/' and resolve (realpath) inside the project root. (PRD DW-004, DW-015; ADR-036)

#### Scenario: Manual create appends to an existing change
- **WHEN** a user creates a task manually naming an existing change
- **THEN** exactly one new line carrying the task's `specItemId` exists in that change's `tasks.md`, and the task row records the link

#### Scenario: Manual create creates a missing change
- **WHEN** a user creates a task manually naming a change that does not exist
- **THEN** the change folder with a proposal stub and `tasks.md` exists, the task's line is in `tasks.md`, and the task row records the link

#### Scenario: Explicit change name beats a guessed one
- **WHEN** a task title contains a change-shaped token and the user chose a different `changeName`
- **THEN** the chosen change receives the line and the guessed change is untouched

#### Scenario: Invalid changeName is refused
- **WHEN** `changeName` is `../escape`, `a/b` or `Upper`
- **THEN** the create is refused, no task row is written and no file is touched

#### Scenario: changeName escaping the project root is refused
- **WHEN** the `changeName` folder's realpath resolves outside the project root (for example via a symlink)
- **THEN** the create is refused, no task row is written and no file outside the root is touched

### Requirement: Checkbox follows the task's completed states
A spec item's checkbox SHALL be ticked only when its task is `integrated` or `approved-merge`; `reviewed` does not tick, `failed` stays unticked with an inline `<!-- failed: <task-id> -->` annotation, and every other status stays unticked. A hand tick in `tasks.md` SHALL reach the store as an owner-confirmed, audited `task-complete`. (PRD DW-004, DW-009; ADR-036)

#### Scenario: Only integrated and approved-merge tick
- **WHEN** a task reaches `integrated` or `approved-merge`
- **THEN** its `tasks.md` line is `- [x]`, while reaching `reviewed` leaves it `- [ ]`

#### Scenario: Failed stays unticked with an annotation
- **WHEN** a task reaches `failed`
- **THEN** its line stays `- [ ]` and carries `<!-- failed: <task-id> -->` inline

#### Scenario: Hand tick becomes owner-confirmed completion
- **WHEN** the owner ticks a line by hand and confirms the sync
- **THEN** the store records an audited `task-complete` for that task and the line stays ticked

### Requirement: Conflict rules — git for text, store for status
Git SHALL be the source of truth for spec text and the store SHALL be the source of truth for runtime status. `tasks.md` writes SHALL be git commits on the project's configured integration branch — never silent working-tree edits — refused when the tree is dirty and written atomically under a lock; a store↔file disagreement MUST be surfaced to the owner, never silently reverted. (PRD DW-004, DW-010; ADR-036)

#### Scenario: Store cannot accept a hand tick
- **WHEN** a hand tick asks to complete a task that is still running
- **THEN** sync surfaces a sync conflict to the owner and neither the file nor the task's status changes

#### Scenario: Write commits on the integration branch
- **WHEN** sync writes a `tasks.md` change
- **THEN** it lands as a git commit on the project's configured integration branch, and no silent working-tree edit is made

#### Scenario: Dirty tree is refused
- **WHEN** the project working tree is dirty
- **THEN** the write is refused, nothing is committed and no status changes

#### Scenario: Concurrent writes are serialised
- **WHEN** two syncs race to write the same change
- **THEN** one commits atomically under the lock and the other reports lock contention, changing nothing

#### Scenario: Git conflict never changes a status
- **WHEN** `tasks.md` has a git merge conflict
- **THEN** no task status changes, and sync reports the conflicted file instead of rewriting it

### Requirement: Sync is explicit; watcher is optional and off by default
Specification↔task synchronisation SHALL run only on explicit request (the `devweft spec sync` command or an API refresh), and SHALL NOT start a file watcher by default; a per-project watcher, when enabled, SHALL follow the archived-change rule. (PRD DW-004; ADR-018, ADR-036)

#### Scenario: No watcher runs by default
- **WHEN** the server starts with no watcher configured
- **THEN** no file watcher runs and `tasks.md` is neither read nor written until an explicit sync

#### Scenario: Explicit sync rewrites checkboxes from the store
- **WHEN** a user runs `devweft spec sync` (or the API refresh) for a change
- **THEN** completed tasks' lines are ticked, hand ticks awaiting owner confirmation are surfaced as conflicts, and counts are reported

### Requirement: Archived changes keep their links
A task linked to an archived change SHALL keep its link, and the archived `tasks.md` MUST stay a one-line-per-task record: ticking a completed task remains a single-line edit, while new progress on an archived-linked task MUST be refused. (PRD DW-004; ADR-036)

#### Scenario: Archived task keeps its link and one-line record
- **WHEN** a task's change is moved under `openspec/changes/archive/`
- **THEN** the task still names that change, its line still ticks as a single-line edit in the archived `tasks.md`, and no line is added or removed

#### Scenario: No new progress while archived
- **WHEN** a task linked to an archived change is asked to advance
- **THEN** the transition is refused with the archived reason and the status is unchanged

### Requirement: Duplicate-safe specItemId reuse
A `specItemId` already present in a change's `tasks.md` SHALL be reused for the same task and MUST never be duplicated: re-running a manual create or a sync with an existing id appends nothing and MUST report the existing line. (PRD DW-004; ADR-017)

#### Scenario: Re-creating with an existing specItemId appends nothing
- **WHEN** a manual create or sync runs with a `specItemId` already in that `tasks.md`
- **THEN** the file gains no duplicate line and the existing line is reported

### Requirement: Dependent tasks launch only after review of their dependency
The system SHALL keep a task in `draft` while a dependency is unreviewed, including `awaiting-review`, and SHALL launch it without an owner command once the dependency passes review. (DW-009, DW-010; ADR-014)

#### Scenario: Dependency reviewed
- **WHEN** task B depends on task A and A passes review
- **THEN** B is launched automatically, after A's attempt exited, and never before the review

### Requirement: Lifecycle commands are observable end to end
The system SHALL record each state-changing owner command as an event, and SHALL refuse an inapplicable command with a non-zero CLI exit, an unchanged status and a `transition-refused` event. (DW-024; ADR-017)

#### Scenario: Inapplicable command
- **WHEN** the owner pauses a `ready` task
- **THEN** the CLI exits non-zero, the task stays `ready` and the refusal is recorded

### Requirement: Nothing reaches a shared branch before review and integration
The system SHALL leave the task commit off `ai/integration` until the task is reviewed and integrated, SHALL NOT move the default branch, and SHALL carry a change-request note into the follow-up attempt's prompt. (DW-010; ADR-028)

#### Scenario: Changes requested then accepted
- **WHEN** the reviewer requests changes, passes the follow-up and integrates it
- **THEN** the follow-up prompt held the note, `ai/integration` gains the commit only at integration and the default branch is unchanged

### Requirement: Failed review is terminal
The system SHALL keep a task whose review fails `rejected` with its events and checkout, and SHALL refuse to integrate, approve or re-review it. (DW-010; EXECUTION lifecycle)

#### Scenario: Failing verdict
- **WHEN** an `awaiting-review` task is reviewed with verdict `fail`
- **THEN** it stays `rejected`, never reaches `integrated` or `approved-merge`, and its committed work remains readable

### Requirement: Follow-up tasks keep the spec link

A follow-up created by `retry` or `request-changes` SHALL carry the same `changeName` and `specItemId` as the task it replaces and SHALL NOT append a new tasks.md line, so completing the follow-up ticks the original line. (R-U03b)

#### Scenario: Request-changes follow-up stays linked

- **WHEN** the owner requests changes on a linked task awaiting review
- **THEN** the follow-up has the same `changeName` and `specItemId`, and the change's tasks.md still holds exactly one line for the work

### Requirement: Task branch starts from the integration branch
A new task branch SHALL start at the `ai/integration` tip when the task has no explicit base and that branch exists, else at `HEAD`; an explicit base wins and an existing task branch is reused unchanged. (DW-014, DW-022; ADR-022)

#### Scenario: Spec on ai/integration is visible to the worker
- **WHEN** the drafted change is committed to `ai/integration` and a linked task is leased
- **THEN** its new task branch starts at the `ai/integration` tip and contains the change files

#### Scenario: No integration branch yet
- **WHEN** the repository has no `ai/integration` branch
- **THEN** the new task branch starts at `HEAD`

#### Scenario: Explicit base wins
- **WHEN** the task row names a base ref
- **THEN** the new task branch starts at that ref

### Requirement: Drafted tasks run in build order
Tasks synced from a model-drafted OpenSpec change SHALL each depend on the previous task in `tasks.md` order, so they launch one after another. (DW-009, DW-022; ADR-014)

#### Scenario: Second drafted task waits for the first
- **WHEN** a model draft with tasks 1.1 and 1.2 is synced
- **THEN** the task for 1.2 depends on the task for 1.1 and does not launch while 1.1 is unreviewed

### Requirement: A new task branch includes its reviewed dependencies
When a new task branch is created, the system SHALL merge each reviewed but not yet integrated dependency's task branch into it before the worker starts; a conflicting merge SHALL be aborted, recorded as an event, and the task SHALL start from its clean base. (DW-010, DW-014; ADR-022)

#### Scenario: Dependant sees the reviewed work
- **WHEN** task B depends on task A, A is `reviewed` and not integrated, and B is leased
- **THEN** B's new branch contains A's commits

#### Scenario: Conflicting dependency merge is abandoned safely
- **WHEN** merging A's branch into B's new branch conflicts
- **THEN** the merge is aborted, an event names A and the conflict, and B starts from its clean base

### Requirement: A conflicted task can be redone on the latest integration branch
After an integration of a task is refused for a conflict, a local principal SHALL be able to send the task back with "Redo on latest": the old branch is kept as a backup ref, the task branch and checkout are recreated at the current `ai/integration` tip, and the task returns to `ready` with an owner note naming the conflicting paths and the backup branch. (DW-009, DW-010, DW-014; ADR-014, ADR-022)

#### Scenario: Redo keeps the old work and starts fresh
- **WHEN** a reviewed task's integration was refused for conflicts and the person confirms Redo on latest
- **THEN** a backup branch holds the old tip, the task branch points at the `ai/integration` tip, and the task is `ready` with a note naming the paths and the backup

#### Scenario: Redo needs a recorded conflict
- **WHEN** Redo on latest is requested for a task with no refused integration
- **THEN** it is refused with 409 and nothing changes

### Requirement: A conflicted reviewed task can be rejected
After an integration of a reviewed task is refused for a conflict, a local principal SHALL be able to reject it with `conflict-reject`; the task branch is left untouched. A fail review or other command SHALL NOT take the reviewed → rejected edge. (DW-010; ADR-014)

#### Scenario: Reject a conflicted task
- **WHEN** a reviewed task's integration was refused for conflicts and the person confirms Reject
- **THEN** the task is rejected with reason `conflict-reject` and its branch is unchanged

### Requirement: A reviewer can redo a task on the latest integration branch with a note
A local principal SHALL be able to send a task in `awaiting-review` or `reviewed` back with "Redo on latest" and a note of 1–2000 characters, even without a refused integration. The old tip is kept as a backup branch, the task branch is recreated at the `ai/integration` tip, and the task returns to `ready` with an owner note that carries the reviewer's note. (DW-009, DW-010; ADR-014, ADR-022)

#### Scenario: Redo with a reviewer note
- **WHEN** a reviewer confirms Redo on latest with a note for an awaiting-review task that never conflicted
- **THEN** a backup branch holds the old tip, the task branch is at the `ai/integration` tip, and the task is `ready` with an owner note containing the reviewer's note

#### Scenario: No conflict and no note
- **WHEN** Redo on latest is requested without a conflict and without a note
- **THEN** it is refused with 409 and nothing changes

### Requirement: Acceptance gate before review
When a project has confirmed checks, the controller SHALL run them in the task sandbox after `task_complete` and before `awaiting-review`, return failures to the agent, and block the task with reason `checks-failed` after two failed retries (DW-022, ADR-041).

#### Scenario: Checks pass
- **WHEN** the agent completes a task and every confirmed check exits 0
- **THEN** the task moves to `awaiting-review` with a passing run record

#### Scenario: Checks fail and the agent fixes it
- **WHEN** a check fails on the first attempt and passes on the retry
- **THEN** the agent receives the failing output, and the task reaches review with two run records

#### Scenario: Checks keep failing
- **WHEN** checks fail on the first attempt and on two retries
- **THEN** the task is blocked with reason `checks-failed` and the last output tail

#### Scenario: No confirmed checks
- **WHEN** a project has no confirmed checks
- **THEN** completion behaves as before and the run record says no checks were configured

### Requirement: Run records
Each completion attempt SHALL store check names, exit codes, durations, a masked output tail of at most 8 KB, agent and model, readable through the API (DW-024, ADR-041).

#### Scenario: Secret in output
- **WHEN** check output contains a value matching the leak-guard patterns
- **THEN** the stored tail masks it

### Requirement: Resume after failed checks
A person with operate scope SHALL be able to resume a task blocked with `checks-failed`, returning the same task to `ready` on its existing branch and checkout with a fresh check failure count, after stopping any live worker and releasing its lease (DW-010, DW-024, ADR-017).

#### Scenario: Resume keeps the work
- **WHEN** a person resumes a task blocked with `checks-failed` that has committed work and a dependent task
- **THEN** the same task is `ready`, its commits are still in its checkout, the dependent task is unchanged and the earlier run records remain

#### Scenario: Fresh failure count
- **WHEN** the first check run after a resume fails
- **THEN** the failure goes back to the worker and the task stays `running` until the third failure since the resume

#### Scenario: Old worker still alive
- **WHEN** a person resumes while the blocked attempt's worker is still running
- **THEN** that worker is stopped and its lease released before the task becomes `ready`

#### Scenario: Next worker learns what failed
- **WHEN** a person resumes with an optional note
- **THEN** the next attempt's prompt contains the failed check names and that note

#### Scenario: Resumed twice
- **WHEN** two resume requests arrive for the same blocked task
- **THEN** one succeeds and the other is refused with 409

#### Scenario: Note too long
- **WHEN** the note is longer than 1000 characters
- **THEN** the request is refused with 400 and the task stays blocked

#### Scenario: Read-only session
- **WHEN** a read-only session sends the resume request
- **THEN** it is refused with 403 and the task stays blocked

### Requirement: Checks for unreported work
When a project has confirmed checks, work from a clean exit without `task_complete` SHALL pass those checks before `awaiting-review`, and a failure SHALL count toward the same limit (DW-022, ADR-041).

#### Scenario: Unreported work passes
- **WHEN** a worker exits cleanly with new commits and the checks pass
- **THEN** the task moves to `awaiting-review` with a passing run record

#### Scenario: Unreported work fails
- **WHEN** the checks fail and the limit is not reached
- **THEN** the task becomes `retryable` and the next attempt receives the failure report

#### Scenario: Limit reached
- **WHEN** that failure is the third
- **THEN** the task is blocked with `checks-failed` and its lease is released

#### Scenario: Checks cannot run
- **WHEN** running the checks throws an error
- **THEN** the task does not reach `awaiting-review`

#### Scenario: Long checks
- **WHEN** the checks take longer than the lease lifetime
- **THEN** the lease is kept and the result is still applied

#### Scenario: Cancelled during checks
- **WHEN** the task is cancelled while those checks run
- **THEN** the task stays cancelled

### Requirement: Run records name the agent and model used
Each run record SHALL store the agent and model that ran the attempt, and the model report SHALL group tasks by the model of their first run (DW-024, ADR-017).

#### Scenario: Scheduler-chosen model
- **WHEN** a task with no chosen model runs on a dispatched model
- **THEN** its run record and the model report name that model

#### Scenario: Model unknown
- **WHEN** no model is known for the run or the task
- **THEN** the report groups the task under `unknown`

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
