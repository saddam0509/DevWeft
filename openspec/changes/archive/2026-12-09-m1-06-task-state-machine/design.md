# Design: M1-06 Controller — task state machine and scheduler

## Context

Implements the controller slice of the living `task-lifecycle` spec as the `controller` module of `packages/devweft` (ADR-029), over the integrated store port (M1-04, ADR-017) and the pure `models.eligible()` filter (M1-08, ADR-021). The archived `2026-12-09-task-lifecycle-controller` design fixed the transition table (from/to/guard/trigger/actor) and the lease/fencing and eligibility contracts; this design settles the open mechanics for the M1 implementation (its Q2 task-id slug allocation and the Q4 no-divergence rule) and records the store-port gaps found while coding against M1-04. Task M1-06, GitHub #22.

## Goals / Non-Goals

**Goals:**

- One authoritative transition function owns `tasks.status`: exactly the declared edges, illegal edges refused with an error, no status write, and a refusal event.
- A deterministic scheduler `tick()`: draft promotion gated on completeness and dependencies; eligibility-gated leasing under global and per-project caps; lease-expiry handling; retry exhaustion.
- Fenced worker calls (`markRunning`, `checkpoint`, `completeTask`, `blockTask`, `limitPause`) that refuse stale tokens before any write, reusing the store guard.
- The review queue in the controller: `task_complete` moves `running → awaiting-review` and queues the review; pass/fail, integration and human-only approval recorded as transitions and events.
- Every in-scope living-spec scenario covered by a test on a real store file (ADR-039: the architect reruns the checks, not this worker's word).

**Non-Goals:**

- Starting worker processes (M1-10), checkout (M1-09), HTTP API/SSE (M1-07), CLI (M1-11), restart reconciliation (M1-12), merit ranking (M2).
- `reviews`-table inserts and `tasks.attempt` persistence — the M1-04 store port exposes neither writer (D6, D7). The controller records the queue and the attempt accounting in events until the port gains those writes; flagged for the architect, not patched over.
- Editing the store module: `packages/devweft/src/store/**` is outside this task's allowed files.

## Shared contracts (owned here)

Module port is `packages/devweft/src/controller/index.ts` (ADR-029). All operations are synchronous (single-process controller, ADR-016/017). Imports: `../store/index.ts` and `../models/index.ts` only — never past a port.

```ts
export type TaskStatus =
  | 'draft' | 'ready' | 'leased' | 'running' | 'checkpointed' | 'blocked'
  | 'retryable' | 'awaiting-review' | 'reviewed' | 'rejected' | 'integrated'
  | 'approved-merge' | 'failed';

export interface TaskInput {            // the task contract (DW-009)
  id: string;
  projectId: string;
  title?: string;
  objective?: string;
  sourceRequirement?: string;
  scopeIn?: string;
  scopeOut?: string;
  acceptanceCriteria?: string;
  expectedTests?: string;
  evidence?: string;
  dependencies?: string[];              // task ids; written to task_deps
  selectedSkills?: string[];
  branch?: string;                      // default task/<id>-<slug>
  baseRef?: string;
  costCeiling?: unknown;
  role?: 'worker' | 'architect';        // leasing role; default 'worker'
  minContext?: number;
  requireReasoning?: boolean;
}

export interface ControllerOptions {
  now?: () => number;                   // injectable clock (epoch ms); default Date.now
  candidates?: Candidate[];             // injected candidate list (models port)
  projects?: ProjectSettings[];         // id + trainingConsent/allow/deny + minContext/requireReasoning
  policy?: SpendPolicy;                 // default free-only
  maxConcurrentGlobal?: number;         // default: unbounded within a tick? — settled in D5
  maxConcurrentPerProject?: number;
  maxAttempts?: number;                 // retry bound on the attempt counter (D7)
  leaseTtlMs?: number;                  // default 60000
}

export interface Controller {
  createTask(input: TaskInput): TaskRow;
  transition(taskId: string, to: TaskStatus, opts?: { actor?: string; reason?: string }): TaskRow;
  markRunning(taskId: string, owner: string, token: number): TaskRow;
  checkpoint(taskId: string, owner: string, token: number, input: {...}): StoredCheckpoint;
  completeTask(taskId: string, owner: string, token: number, opts?: { actor?: string }): TaskRow;
  blockTask(taskId: string, owner: string, token: number, reason: string): TaskRow;
  limitPause(taskId: string, owner: string, token: number): TaskRow;
  recordReview(taskId: string, verdict: 'pass' | 'fail', reviewer: string, notes?: string): TaskRow;
  integrate(taskId: string, actor: string): TaskRow;
  approveMerge(taskId: string, actor: string, isHuman: boolean): TaskRow;
  tick(): TickResult;
  getTask(taskId: string): TaskRow | null;
  listTasks(projectId: string): TaskRow[];
}
```

Errors: `IllegalTransitionError` (undeclared edge; refused event written), `ValidationError` (contract validation), re-exporting the store's `StaleTokenError` path for fenced calls. Actor defaults: `scheduler` for tick moves, `worker` for fenced calls, the caller-supplied actor otherwise.

## Decisions

### D1. One transition chokepoint; illegal edges refused with an event, no write

`ALLOWED_TRANSITIONS` is the declared table (progress edges from "Allowed state transitions" plus the recovery edges from "Interruption and recovery transitions"):

```
draft→ready; ready→leased; leased→running; running→awaiting-review;
awaiting-review→reviewed; awaiting-review→rejected; reviewed→integrated;
integrated→approved-merge; ready→blocked; running→blocked; blocked→ready;
leased→ready; running→checkpointed; checkpointed→ready; running→retryable;
running→ready; leased→ready (crash reconciliation); running→ready (crash
reconciliation); retryable→leased; retryable→failed
```

Every status change goes through `transition()`: it reads the task, checks the edge, and on refusal appends a `transition-refused` event (`{ from, to, reason }`) and throws `IllegalTransitionError` — no `updateTaskStatus` call. On success it writes the status and a `transition` event (`{ from, to, reason }`) inside one `store.withTransaction`. `failed` and `rejected` have no outgoing edges (terminal, rows stay readable). No edge skips review; the trigger/actor guards from the archived design are enforced by the named methods below, not by free-form callers.

### D2. Fenced worker calls fence first, then transition

`markRunning`, `checkpoint`, `completeTask`, `blockTask` and `limitPause` take `(taskId, owner, token)` and call `store.assertFenced` **before** opening any transaction (the store port's contract — the refusal event is written by the guard itself and survives; see M1-04 design). A stale token therefore refuses with `StaleTokenError` and no state change, and the refusal is counted by the store. `checkpoint` with `stopWork: true` additionally moves `running → checkpointed`; without it the status stays `running` and only the checkpoint row lands. `completeTask` moves `running → awaiting-review` and appends a `review-queued` event (D6).

### D3. Task contract validation and completion (settles archived Q2 slug detail)

`createTask` validates: `id` and `projectId` non-empty; `branch` defaults to `task/<id>-<slug>` where `<slug>` is derived from the id (lowercased, non-alphanumerics collapsed, trimmed) — the M1-06 settlement of archived Q2: callers supplying an explicit `branch` must match `^task/<id>-[a-z0-9][a-z0-9-]*$`. Dependencies are de-duplicated, self-dependency rejected, and written to `task_deps` once both tasks exist (callers create dependencies first; a missing dependency id is a `ValidationError`, not a silent dep). The row is inserted `draft` with `attempt: 0`; no lease exists. A task is **complete** when `objective` and `acceptanceCriteria` are both non-empty after trimming — the gate `draft→ready` and the scheduler promotion check; incomplete drafts stay `draft` with no events row written for them.

### D4. Scheduler tick order (deterministic)

`tick()` runs, in order:

1. **Expiry sweep:** for each `leased` task whose lease has expired → release and `leased→ready` (no retry consumed); for each `running` task whose lease has expired → `running→retryable`. Crash-reconciliation edges (`leased/running→ready` on restart) are M1-12 and are not replayed here — expiry in-life only. The sweep uses the *store clock* (`now()` from the injected clock):

   > Implementation note for the reviewer: the store's `currentLease()` already applies expiry (`expiry > now()`), so an expired lease is invisible there. The scheduler therefore cannot rely on `currentLease()` alone to find expired leases — it must read the raw lease rows. The M1-04 port exposes **no** expired-lease read either (same class of gap as D6–D8). The controller tracks leases it issued in-process: `acquireLease` returns the lease (owner/token/expiry) and the controller records `{ taskId, owner, token, expiry }` in memory; the sweep compares those expiries against the injected clock. On controller restart the in-memory map is empty and M1-12 reconciliation owns the story — this is the honest M1-06 boundary, recorded here rather than papered over.
2. **Draft promotion:** each `draft` task that is complete and whose `task_deps` are all in a satisfied state (`ready`-eligible predecessor states: `reviewed`, `integrated`, `approved-merge` — D8) moves `draft→ready`.
3. **Retry exhaustion:** each `retryable` task whose attempt count has reached `maxAttempts` moves `retryable→failed` (D7).
4. **Blocked clearing:** each `blocked` task whose recorded blocker has cleared (dependency satisfied, per D8) moves `blocked→ready`.
5. **Leasing:** for each `ready`/`retryable` task in id order, while global and per-project caps allow: build the eligibility ctx from the task role/minContext/requireReasoning + project settings + spend policy (D5), call `models.eligible()` over the injected candidates, lease the first eligible candidate via `store.acquireLease` (owner = `provider/model` + account id when present; token from the store) and move the task to `leased` (`ready→leased` or `retryable→leased`) in the same transaction. When no candidate is eligible the task stays `ready` and a `no-eligible-candidate` event records the reasons (controller-recovery "No eligible model").

A `ready` task needing an unmet decision/dependency/capability/approval before leasing moves `ready→blocked` with a `blocked` event instead of a lease (the scheduler is the actor for this edge); the named method is `blockReady(taskId, reason)` so callers do not reach for the raw chokepoint, and `tick()` never auto-blocks — blocking is an explicit decision, recorded as such. When the blocker clears, `blocked→ready` is the scheduler's edge (also via the chokepoint with `reason: 'blocker-cleared'`).

### D5. Eligibility ctx, actors and caps

- ctx: `role` from the task (default `worker`), `minContext` from the task or project (default 0), `requireReasoning` from the task/project, `now` from the injected clock, `policy` from options (default `free-only`, empty `approvedUnknown`), `project` from the injected project settings (default for an unlisted project: no consent, no allow/deny lists — so a may-train candidate is refused with `training-consent-missing` rather than silently leased).
- Candidate order is the injected list order (merit ranking is M2). Owner string: `<provider>/<model>` plus `/<accountId>` when an account id is present.
- Caps count tasks holding a live lease (`leased` or `running` with `currentLease` non-null) globally and per project at tick time, so `running` work counts against the cap until its lease ends. Defaults: `maxConcurrentGlobal` / `maxConcurrentPerProject` unset means unconstrained (tests set them explicitly). Caps are checked before each lease, so a tick never exceeds them.

### D6. Review queue recording — store-port gap

`completeTask` moves the task to `awaiting-review` and appends a `review-queued` event. The store port exposes **no** `insertReview`/reviews read, so a `reviews` row cannot be written from this module without editing `src/store/**` (outside allowed files). The queue is therefore event-recorded in M1-06; `recordReview` transitions `awaiting-review→reviewed|rejected` and appends a `review-recorded` event with `{ reviewer, verdict, notes }`. **Follow-up for the architect:** add a reviews writer to the store port (M1-07/M1-11 will need it) and backfill rows from these events, or record the gap in `PROJECT-STATUS.md`. This is a deviation from the living spec's "a reviews row is created" wording, disclosed here and in the report — not a silent divergence (archived design Q4).

The same expiry-tracking consideration applies to the `checkpointed→ready` edge: the worker has stopped, so on the next tick the scheduler releases the checkpointed task's live lease and moves it to `ready` (D4 phase 1); the checkpoint row is untouched, so resume reads `latestCheckpoint` (D2).

### D7. Attempt accounting — store-port gap

`tasks.attempt` is written only by `insertTask`; the port has no attempt-increment writer, so the controller cannot persist `attempt+1` on lease. The scheduler therefore derives attempt counts durably from the events log: every lease records a `transition` event whose payload carries the attempt number for that lease, so `attemptsFor(taskId)` counts `transition` events with `to: 'leased'` (reconstructable after a restart from `listEvents`). The retry bound compares against that count. The durable `tasks.attempt` counter lands when the store port gains an update (same follow-up as D6). `leased→running` keeps the attempt unchanged; `retryable→leased` advances it by one. Crash-reconciliation and limit-pause edges consume no retry (attempt unchanged), per the living spec.

### D8. Dependency satisfaction and `task_deps` reads — store-port gap

The port has `addTaskDep` but **no deps read**, so the scheduler cannot query `task_deps` rows. It reads the `dependencies` JSON on the task row instead (written by `createTask` alongside the `task_deps` rows): a dependency is satisfied when its task exists and is in `reviewed`, `integrated` or `approved-merge`. (A dependency that reaches `failed`/`rejected` never satisfies; the dependent stays `draft`/`blocked` — honest, and visible in `listTasks`.) If the port later gains a deps read, `createTask`'s JSON and the table stay in sync because both are written from the same input.

### D9. Review outcomes, integration and human approval

- `recordReview(pass)`: `awaiting-review→reviewed`; `recordReview(fail)`: `awaiting-review→rejected` (terminal, readable with its events).
- `integrate`: `reviewed→integrated`, actor the architect. No actual git merge happens here (checkout/integration mechanics are M1-09/M1-11); this is the controller state edge only.
- `approveMerge(taskId, actor, isHuman)`: `integrated→approved-merge` only when `isHuman` is true; any other actor is refused with `IllegalTransitionError` and the status is unchanged (living spec "Agent or architect cannot approve-merge"). This also guarantees no edge writes to a protected branch from the controller: the only path is reviewed→integrated→approved-merge with the human gate at the last step.

### D10. Work continues without an architect

Tick leasing never consults architect/reviewer eligibility: a `ready` task with an eligible worker candidate leases even when no architect candidate is eligible, and `awaiting-review` tasks simply stay queued. Only unmet decisions move tasks to `blocked`. Tests pin both halves with an architect-less candidate list.

## Platform differences (ADR-023)

None in this module: it is pure controller logic over the store and models ports, synchronous `node:sqlite` via the store, no processes, no filesystem paths of its own. Windows/macOS locking behaviour is inherited from the store port (M1-04 design).

## Deferred to later tasks (living-spec scenarios not covered here)

1. `reviews`-row creation and `tasks.attempt` persistence (store port writers) — D6, D7.
2. `Per-task checkout` requirement (M1-09) — checkout creation on lease and cleanup on terminal states.
3. "`main` is unchanged" on integration/approval (M1-09/M1-11 git mechanics) — here only the state edges exist; no git runs.
4. Commit-presence guard on `task_complete` ("checkout contains committed changes") (M1-09/M1-10) — the controller fences the token; it cannot inspect a checkout it does not own yet.
5. Task CLI commands, loopback HTTP/SSE endpoints, MCP surfaces, Permissions-as-API (M1-07, M1-11) — this module is the controller API they will call.
6. Crash reconciliation edges on controller restart (M1-12); limit-pause `recoveryCandidates` selection (controller-recovery) — `limitPause` here performs the `running→ready`, no-retry edge; candidate recovery selection is the scheduler's normal tick over the injected list on the next tick.

## Risks / Trade-offs

- [D6/D7 port gaps] → the review queue and attempt counter are event-recorded, not row-persisted. The architect must decide the store-port follow-up before M1-07 builds SSE/CLI on top; tests pin the event payloads so backfill is mechanical.
- [D8 deps via JSON, not `task_deps` table] → the two stores of the dependency list can drift if a later writer touches one and not the other. `createTask` is the only writer in M1-06 and writes both from one input.
- [Synchronous tick over all tasks] → fine at walking-skeleton scale; a later task adds batching if needed. Determinism (id order) is worth more than parallelism here.

## Migration Plan

Not applicable: no shipped installation. Rollback before M1 ships is deleting the module and this change folder.

## Open Questions

Settled by this design:

- **Archived Q2 (task-id slug allocation):** default branch `task/<id>-<slug>` with slug derived from the id; explicit branches must match the pattern (D3).
- **Store module shape questions the task body raised:** the controller consumes the M1-04 port as-is (D6–D8 record its gaps rather than editing it, per the allowed-files boundary).
- **"Work continues without an architect" mechanics:** tick never gates leasing on architect/reviewer eligibility (D10).

Not touched: archived Q3 (`ai/integration` remote policy — ADR-028), Q1 (events retention — settled append-only by M1-04 D6). Q4 honoured: no fencing or eligibility semantics change; `eligible()` is consumed, never reimplemented.

## Settled mechanics (moved from the spec deltas at review)

- illegal transitions are refused by the single `transition()` chokepoint: error thrown, status unchanged, and a `transition-refused` event records the attempt.
- fenced worker calls (`markRunning`, `checkpoint`, `completeTask`, `blockTask`, `limitPause`) fence through the store guard before any write; a stale token refuses with no state change.
- `checkpoint` during work keeps `running`; stopping after a checkpoint moves `running→checkpointed`; `checkpointed→ready` on lease release.
- the scheduler tick promotes complete drafts with satisfied dependencies, leases only eligible candidates within global/per-project caps, leaves tasks `ready` with a `no-eligible-candidate` event when none is eligible, and fails `retryable` tasks at the attempt bound.
- `task_complete` moves `running→awaiting-review` and queues the review (event-recorded until the store port gains a reviews writer, D6); `approveMerge` requires a human actor.
