# Design: Product continuous scheduling and empty-queue reconciliation

## Context

See proposal.md for motivation. Current product surface (verified in source):

- **Controller tick** (`packages/devweft/src/controller/controller.ts` `tick()`): leadership
  reconcile → phase 1 expiry sweep + checkpointed release → phase 2 draft promotion → phase 3
  retry exhaustion → phase 4 leasing (`ready`/`retryable`, id order, global/per-project/device
  caps, `eligible()` gating) → blocked-signature cleanup → exit-hold clear. All decisions read
  store rows (`listTasks`, `currentLease`, `listExpiredLeases`), so expiry/promotion already
  survive restart — but three scheduler inputs do not: `taskCtx` (per-task role/minContext/
  requireReasoning, held in a `Map`), `blockedSignatures` (dedup map) and `exitHold` (set). A
  restart silently loses them (defaults re-applied; at most one extra no-eligible emission).
- **Dependencies**: `dependenciesSatisfied()` checks each named dep against
  `SATISFIED = {reviewed, integrated, approved-merge}`; missing/absent dep rows return false.
  Draft promotion additionally requires `isComplete()` (objective + acceptance criteria).
  There is no recorded reason when promotion silently skips a draft.
- **Recovery**: `recoveryCandidates()` / `resolvedRecoveryCandidates()` exist in
  `packages/devweft/src/models/` (different-provider, eligible-only) but leasing never calls
  them; `leaseTask()` makes a single pass over the injected candidate list and reports the
  first candidate's reasons when none is eligible. Limit-pause recovery to `ready` works via
  `applyAttemptExit`, but the subsequent lease has no different-provider constraint.
- **Dispatcher** (`packages/devweft/src/cli/serve.ts` `createServeDispatcher`): `dispatchLeased()`
  serialises launches on a promise chain, `dispatchOne()` refuses relaunch of `running` tasks
  with no live attempt (correct), and each refusal appends an `attempt-refused` event. Launches
  are attempted per leased task id in sorted order, but a throwing launch path is only impliedly
  isolated by the chain's catch — isolation is not a specified, tested guarantee.
- **Serve loop**: a `setInterval` (default 1000 ms) calls `activeHandler.tick()` then
  `dispatchLeased()`; tick errors are logged, never fatal. Empty-queue state is invisible:
  `TickResult` has no classification, and the web empty-state copy (`tasksEmptyCopy`) only says
  "No tasks yet".
- **Dev-ops watchdog** (`scripts/ops/devweft_watchdog.py`): the `assess()` step already
  classifies Agent Manager queues (`empty` / `fully-blocked` / `active`), gates an empty-queue
  roadmap wake on explicit architect-recorded evidence (`roadmap-evidence.json`), and folds
  continuation into one deduplicated, bounded-retry line. That is the reference semantics for
  *why* an empty queue must not mean completion — but it supervises Agent Manager development
  sessions, not product tasks, and stays out of scope here.

Constraints: ADR-014 (DevWeft owns controller/scheduler), ADR-017 (node:sqlite store port,
single writer, fencing, forward-only migrations), ADR-021 (deterministic `eligible()`,
free-only default, different-provider recovery, no probing model calls), ADR-022 (per-task
shared-clone checkout), ADR-023 (Linux/macOS/Windows — process-identity probing already differs;
this design adds no platform-specific behaviour beyond reusing existing probes), ADR-028 (no new
dependency without licence review; branch/commit policy).

## Goals / Non-Goals

**Goals:**

- Every tick is work-conserving: all runnable tasks lease (subject to caps), blocker isolation
  per task/dependency/project, per-task dispatch isolation.
- Restart-safe scheduling: no tick-relevant state exists only in memory.
- Recovery leasing honours the different-provider rule; retries stay bounded; ownership fencing
  stays exact.
- An empty runnable queue yields exactly one durable, deduplicated, classifiable explanation
  (`complete` | `inactivity` | `awaiting-review` | `recoverable-failure` | `quota` |
  `missing-decomposition` | `unresolved-dependencies` | `owner-only`), surfaced on the tick
  result and in the event stream per project.
- Leadership reconciliation never stalls a tick.

**Non-Goals:**

- Changing the watchdog, its evidence files, or Agent Manager development operations.
- New UI surfaces beyond surfacing the classification on existing supervision/task reads.
- Priority/merit reordering of leasing, new transition edges, or changes to the `SATISFIED` set.
- Any paid call, probe, network behaviour or new dependency.
- Persisting a classification column if a store event fully satisfies the requirement
  (prefer events; see Decisions).

## Decisions

### D1. Empty-queue reconciliation is a pure function of store rows, evaluated at end of tick

Add a `classifyEmptyQueue(...)` step at the end of `tick()` (after leasing and signature
cleanup) that inspects the tick's post-state rows per project: if anything was leased or is
`leased`/`running`, the classification is absent/`inactivity` per the spec precedence; otherwise
derive the class from the outstanding set:

1. no tasks, or all terminal → `complete`
2. any `awaiting-review`/`reviewed` and nothing runnable → `awaiting-review`
3. any `ready` whose no-eligible reasons contain `limit-paused` (or only signed-out/denied
   reasons) → `quota`
4. any `retryable` with attempts remaining, or an expired lease pending sweep → `recoverable-failure`
5. all outstanding are `blocked` on dependencies (incl. missing/failed/rejected deps) or
   dependency-blocked drafts → `unresolved-dependencies`
6. all outstanding are incomplete drafts → `missing-decomposition`
7. all outstanding need a human (approved-merge pending, owner-only `blocked`, secret-detected)
   → `owner-only`

Precedence matters when several apply (e.g. awaiting-review + incomplete draft): pick the class
that names the *frontier* work an operator should act on first — `awaiting-review` before
`missing-decomposition`, `quota` before `unresolved-dependencies` when runnable-shape tasks
exist — and include the other outstanding ids in the event payload so nothing is hidden.
Alternative considered: classify at tick start from the pre-lease snapshot — rejected, because a
tick that leased work must not report an empty queue, and post-state is what operators see.

### D2. Classification is a store event + additive `TickResult` field, deduplicated like `no-eligible-candidate`

Emit one append-only event (kind e.g. `queue-reconciled`, actor `scheduler`, payload
`{ classification, taskIds, reasons }`) per project, deduped by a signature
(`classification + sorted task ids + joined reasons`) so repeated ticks with an unchanged
condition emit nothing — exactly the M8-05 pattern in `blockedSignatures`. `TickResult` gains an
optional additive field (e.g. `queueState?: QueueClassification[]` per project); all existing
fields keep their meaning (additive-only, no breaking change). Alternative considered: a new
persisted column on `tasks` or a `queue_states` table — rejected as unnecessary state to keep
in sync; the event stream is already the audit/SSE source (ADR-017/018) and the tick result is
the live read. The dedup signature map joins the restart re-derivation set (D3): after restart
it may re-emit once per unchanged condition (same accepted behaviour as `blockedSignatures`
today), unless the signature is itself re-derived from the latest `queue-reconciled` event —
prefer re-derivation from the store's last event per project, making restart fully silent.

### D3. Persist per-task eligibility context; re-derive signatures and holds from the store

- `taskCtx.role/minContext/requireReasoning`: persist on the task row (forward-only migration,
  ADR-017; nullable columns backfilled with today's defaults `worker`/unset). `createTask`
  writes them; `leaseTask` reads the row, never the in-memory map. This removes the restart
  drift where a non-default role silently reverted to `worker`.
- `blockedSignatures`: re-derive on demand by reading the latest `no-eligible-candidate` event
  payload signature for the task (store already records it); or keep the in-memory map but
  seed it lazily from that event on first use after restart. Either way the observable contract
  is "at most one emission per unchanged blocked state, including across restarts".
- `exitHold`: keep in-memory (it is a one-tick spacing hint, cleared every tick by design);
  losing it on restart is harmless because the expiry sweep's `retried`/`checkpointReleased`
  spacing already prevents same-tick re-lease, and restart reconciliation owns pre-restart
  attempts. Document this explicitly so it is not mistaken for lost progress.

Alternative: persist everything including exit holds — rejected: exit holds encode no durable
fact beyond "just exited", and persisting transient spacing would survive incorrectly across
the very restart that should clear it.

### D4. Blocker reasons are derived at skip time and recorded as events

Whenever phase 2 (promotion) or phase 4 (leasing) skips a task, record/classify the reason in
the same deduplicated-event style: dependency-blocked (naming dep ids + statuses),
missing-decomposition (naming absent objective/acceptance criteria), owner-only (human approval /
decision / secret-detected). Quota/no-eligible already records reasons via
`no-eligible-candidate`; extend its payload use for the `quota` classification rather than
inventing a parallel channel. Promotion-skip events must obey the same one-per-unchanged-state
rule to avoid an event flood (the M8-05 lesson). Alternative considered: compute reasons lazily
only when the empty-queue classification runs — rejected for the common case where the queue is
*not* empty but a dependent is stuck invisibly; operators must see a stuck dependent even while
siblings run (blocker isolation is only honoured if it is observable).

### D5. Recovery leasing filters through `recoveryCandidates` by failed provider

`leaseTask` gains the failed/limited provider for the task's last attempt (derived from the
attempt-exit/limit-pause event or lease owner prefix — store-derived, D3). When present, the
candidate pass is restricted to `recoveryCandidates(failedProvider, candidates, ctx)`; when the
restricted set is empty the task stays `ready` and the existing no-eligible event records the
wait (plus `quota` classification via D1). When absent (first attempt, checkpointed resume),
today's full eligible pass applies unchanged. This wires the already-tested pure function into
the tick without changing `eligible()` (ADR-021). Alternative: always prefer a different
provider but fall back to same-provider accounts — rejected: ADR-021 forbids same-provider
account failover as rate-limit evasion.

### D6. Dispatcher isolation is explicit and ordered

`dispatchLeased()` SHALL attempt every leased task id in one pass; wrap each `dispatchOne` so a
refusal or throw is recorded (`attempt-refused` with reason) and the loop continues to the next
id. Keep the existing serialized promise chain (one launch at a time; later calls not blocked
behind earlier exits). The `running`-without-live-attempt refusal (M8-05 correction 2) stands.
Alternative: parallel launches — rejected: the chain exists to bound device load alongside the
adaptive capacity cap (M6-01); isolation only requires failure containment, not concurrency.

### D7. Leadership stays first in the tick and is failure-isolated

`reconcileLeadershipPass()` already runs before phases 1–4 and a vacancy never gates leasing.
Make failure isolation explicit: a throwing leadership reconcile is caught, recorded, and the
scheduling phases still run (today a throw would abort the whole tick — the serve timer logs
and retries next second, but expiry/promotion slipping a tick is exactly the stall this change
removes). No leader, candidate or ranking change (ADR-021 merit seam untouched).

### D8. Product/watchdog vocabulary parity, separate implementations

Reuse the *meanings* (empty ≠ complete; bounded wakes; deduplicated conditions) without sharing
code or state: the product classification derives solely from DevWeft store rows; the watchdog
continues to derive its queue state from Agent Manager task/session records and
architect-recorded roadmap evidence. No file, schema or protocol is shared. This keeps the
product runnable with no Agent Manager present (DW-011/DW-020) and keeps ops behaviour frozen.

## Risks / Trade-offs

- [Event flood from new skip/classification events] → Mitigation: D2/D4 dedup signatures
  (one emission per unchanged condition), reusing the M8-05 mechanism; tests assert exact
  event counts over repeated ticks and restarts.
- [Migration risk persisting `taskCtx` columns] → Mitigation: forward-only nullable migration
  (ADR-017), defaults backfilled from today's in-memory defaults, store-open downgrade refusal
  unchanged; serve rebuilds controllers on project add, which already resets the map today.
- [Classification precedence surprises operators] → Mitigation: payload always carries all
  outstanding task ids + reasons grouped by class, even when one headline class wins (D1).
- [Recovery filter starves a task when only same-provider accounts exist] → Mitigation: that is
  ADR-021-correct behaviour (wait for reset); the `quota` class explains it instead of a silent
  stall or a policy-violating failover.
- [Cross-project leakage in classification] → Mitigation: classify strictly per `project_id`
  (D1 works on `listTasks(pid)` rows), covered by a dedicated scenario/test.
- Platform differences: none new. Linux `/proc` identity probing (M1-12) already abstracts
  gone/live/ambiguous; macOS/Windows adapters plug into `ProcessIdentityProbe` without touching
  reconciliation. No network, filesystem-layout or shell assumptions are added.

## Migration Plan

1. Specs first (this change). Implementation lands in ordered tasks (see tasks.md): types +
   classification pure function → tick wiring + recovery filter → taskCtx persistence
   (migration) → dispatcher isolation → tests per scenario.
2. Rollout is in-place on the integration branch; no data migration beyond the additive
   nullable columns (old rows read back with defaults, identical to today's restarted
   behaviour). Rollback = revert the change; added events/columns are inert without the code.
3. No ADR amendment needed (ADR-014/017/021/022/028 all satisfied). If implementation finds a
   conflict, stop and propose the ADR change as an open question rather than diverging silently.

## Open Questions

- Event kind name for the reconciliation record (`queue-reconciled` proposed) and whether the
  web supervision surface needs a dedicated read model in this change or a follow-up — deferrable:
  the spec requires the classification on the tick result + event stream; UI polish does not
  change any tick behaviour or task breakdown.
