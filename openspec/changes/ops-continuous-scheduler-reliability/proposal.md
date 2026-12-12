# Proposal: Product continuous scheduling and empty-queue reconciliation

## Why

DevWeft's product scheduler (`tick()` in `packages/devweft/src/controller/controller.ts` and the
serve dispatcher in `packages/devweft/src/cli/serve.ts`) already promotes, leases, expires and
retries correctly for the happy path, but it does not meet the owner's §2B continuous-development
mandate as *product* behaviour: an empty runnable queue is indistinguishable from completion,
a task stuck in `blocked`/`draft` does not say *why* in a durable, classifiable way, a restarted
controller has no in-memory `taskCtx`/`blockedSignatures`/`exitHold` to re-derive, one failing
`dispatchOne` (e.g. missing repository) can starve sibling leased tasks, and quota/limit-pause
recovery (`recoveryCandidates` in `packages/devweft/src/models/index.ts`) is never wired into
leasing. The development-ops watchdog (`scripts/ops/devweft_watchdog.py`) already solves the
analogous empty-queue problem for Agent Manager development (queue-state classification, bounded
continuation wakes, durable roadmap evidence) — but that logic lives only in ops tooling and must
not be confused with, or substituted for, product scheduling. This change brings the same
continuous, work-conserving, blocker-isolating semantics into the DevWeft product itself, so a
user running `devweft serve` gets automatic continuation, durable progress and an honest
"why is nothing running?" answer without any external watchdog.

## What Changes

- **Work-conserving scheduling.** Every tick leases every task that is runnable (dependencies
  satisfied, eligible candidate, capacity available) until capacity is exhausted or no runnable
  task remains. A blocked, ineligible, quota-paused or review-waiting task never prevents an
  independent runnable task from being leased in the same or a later tick.
- **Dependency-aware blocker isolation.** Dependencies are evaluated per task against the
  `SATISFIED` set (`reviewed`/`integrated`/`approved-merge`). Unsatisfied, missing, failed or
  rejected dependencies block only their dependents; unrelated tasks and sibling dependents
  continue.
- **Durable, restart-safe progress.** Scheduler decisions are derived from the store alone on
  every tick (no lease, eligibility or progress state that exists only in memory). Per-task
  eligibility context (`role`/`minContext`/`requireReasoning`), blocked-state signatures and
  exit holds are either persisted or deterministically re-derivable after a restart, so a
  restarted controller ticks identically.
- **Automatic continuation.** Lease expiry (before start and while running), checkpointed
  release, exit-hold backoff, limit-pause return-to-ready and retry-exhaustion already continue
  automatically; this change makes the loop explicit and complete: no manual intervention is
  required for a task to move from `leased`/`running` back to a leasable state or to `failed`
  once its bounded budget is spent, and the serve timer keeps ticking and dispatching without
  an architect present.
- **Worker recovery and bounded retries.** Worker loss, stall, crash, clean-exit-without-report
  and lease expiry move `running → retryable` (consuming one attempt); the persisted `attempt`
  count bounds retries (`maxAttempts`, default 3) and exhaustion moves the task to `failed`
  with a single `supervision.escalated` event. Limit-pause and sandbox-unavailable exits return
  to `ready` without consuming a retry. Recovery leasing uses `recoveryCandidates` (different
  provider only, ADR-021) so a quota-blocked provider does not starve or loop the task.
- **Reliable ownership.** Leases remain compare-and-set with per-task monotonic fencing tokens;
  stale writers are refused and counted; exactly one live attempt may hold a task. The dispatcher
  never relaunches a `running` task under the same token when no live attempt exists.
- **Safe leadership transfer.** Leadership reconciliation runs first in every tick; a vacancy
  never blocks ready work. Handover on ineligibility, anti-flap minimum hold, lease expiry and
  restart reconciliation follow the living `architect-leadership` spec; reviews stay queued
  (never auto-approved) while vacant.
- **Empty-runnable-queue reconciliation (the core addition).** When a tick leases nothing and
  no task is `leased`/`running`, the scheduler SHALL classify *why* the runnable queue is
  empty against all outstanding (non-terminal) approved work and record that classification
  durably — it SHALL NOT treat an empty runnable queue as completion. The classification
  distinguishes, per project (and in aggregate):
  1. **genuine completion** — every task is terminal (`approved-merge`/`failed`/`rejected`)
     or no tasks exist at all;
  2. **temporary inactivity** — work is running or leased, or a checkpointed/exit-held task
     will become leasable next tick;
  3. **awaiting review** — completed work sits in `awaiting-review`/`reviewed` with no
     runnable successor yet;
  4. **recoverable failure** — a `retryable` task with attempts remaining, or a lease/crash/
     stall that reconciliation will return to `ready`;
  5. **quota / limit-pause** — tasks are `ready` but every candidate is ineligible for
     `limit-paused` (or signed-out/denied) reasons, so the honest answer is "waiting for reset";
  6. **missing decomposition** — only incomplete `draft` tasks remain (no objective/acceptance
     criteria) or no tasks have been planned yet for outstanding approved scope;
  7. **unresolved dependencies** — outstanding tasks exist but every one is blocked on an
     unsatisfied, missing, failed or rejected dependency;
  8. **owner-only** — every outstanding task needs a human decision or approval (protected-
     branch merge, secret-detected refusal, or a `blocked` reason that only the owner clears).
  The classification is recorded as a store event (deduplicated per unchanged condition, like
  `no-eligible-candidate`) and surfaced read-only (supervision view / task status), so operators
  and the web UI can show *why* nothing is running instead of a misleading "done" or silence.
- **Dispatcher isolation.** A failure to launch one leased task (missing repository, no
  candidate, coder-chain block, sandbox unavailable) is recorded against that task and never
  aborts dispatch of sibling leased tasks in the same pass.
- **Product vs. ops separation.** `scripts/ops/devweft_watchdog.py` remains development-ops
  tooling for Agent Manager sessions. This change does not move watchdog logic into the product,
  does not make the product depend on the watchdog, and does not change watchdog behaviour; the
  two systems share vocabulary (empty queue ≠ completion) but independent implementations.

### Out of scope

- Any change to `scripts/ops/devweft_watchdog.py` or its tests (covered by `ops-nonblocking-development`
  and the failover changes).
- New scheduler UI pages; the classification is exposed through the existing supervision/task
  surfaces only (web presentation polish is a follow-up, not required here).
- Merit/preference reordering of leasing beyond existing eligibility + id order (ADR-021 ranking
  seam unchanged).
- Paid model calls, probes, or any new external provider/network behaviour (ADR-021).
- Changing the `SATISFIED` dependency set, the declared transition edges, or review/merge gates.

## Capabilities

### New Capabilities
- `continuous-scheduling`: Work-conserving tick semantics, durable restart-safe progress,
  automatic continuation, bounded worker recovery, reliable ownership, and per-task dispatch
  isolation for the product scheduler and serve dispatcher.

### Modified Capabilities
- `controller`: Scheduler tick gains an empty-runnable-queue reconciliation pass that classifies
  why no task was leased (completion vs inactivity vs review-wait vs recoverable failure vs
  quota vs missing decomposition vs unresolved deps vs owner-only) and records it durably;
  `TickResult` gains the classification without breaking existing fields.
- `task-lifecycle`: Blocked/draft/ready tasks carry a durable, classifiable blocker reason so
  the scheduler (and operators) can tell unresolved dependencies, missing decomposition and
  owner-only waits apart from quota and review waits; dependency-blocked tasks do not delay
  independent runnable work.
- `controller-recovery`: Recovery leasing wires `recoveryCandidates` (different-provider) into
  the tick so limit-paused/quota tasks recover automatically; restart reconciliation re-derives
  in-memory scheduler state from the store; exhausted-retry escalation remains once-per-failure.
- `architect-leadership`: Leadership vacancy and transfer are asserted to never block ready
  work or stall the tick (regression scenarios only; no requirement text changes beyond the
  non-blocking guarantee already implied by "Work continues without an architect").

## Impact

- Affected code (implementation phase, not this spec-only change): `packages/devweft/src/controller/controller.ts`
  + `types.ts` (tick reconciliation pass, classification type, persisted/re-derived scheduler
  context), `packages/devweft/src/cli/serve.ts` (dispatcher isolation, empty-queue surfacing),
  store types if a persisted classification/context column is added (forward-only migration,
  ADR-017), and co-located tests (`scheduler.test.ts`, `controller.test.ts`, `supervision.test.ts`,
  `serve.test.ts`). Web read model (`packages/web/src/tasks-model.ts`) may surface the class.
- No new dependency, no network call, no credential handling, no paid call (ADR-021, ADR-028).
- No ADR conflict: ADR-014 (controller owns scheduling), ADR-017 (durable store, fencing),
  ADR-021 (eligibility, free-only, different-provider recovery), ADR-022 (per-task checkout),
  ADR-028 (release/branch policy) all remain satisfied. ADR-039/040 govern development ops only
  and are explicitly out of product scope here.

## Traceability

- PRD: DW-004 (multi-project concurrency, shared scheduler), DW-009 (independent execution while
  architects unavailable; review queue), DW-010 (durable recovery, bounded retries, leadership
  handover), DW-011 (fallback honesty — no guaranteed fallback when all resources unavailable),
  DW-024 (observability: progress, quotas, review queue, stalled-work detection).
- ADR: ADR-014, ADR-017, ADR-021, ADR-022, ADR-028. (ADR-039/040 cited only to mark the
  watchdog out of scope.)
- GitHub issue: none yet.
- EXECUTION.md scenarios: 1 (two independent workers), 2 (quota exhaustion; both architects
  unavailable still allows ready tasks to finish and queue for review), 3 (worker interrupted,
  resume from persisted state), 4 (free-only single-model sequential), 5 (multi-project caps),
  9 (restart and reconcile leases, checkpoints and pending work).

## Owner approval required

None. No new dependency, spend, install, protected GitHub setting or credential is introduced.
Work proceeds under the standing continuous-development mandate on the integration branch
(`docs/foundation`) with branch `task/<id>-<slug>` for code (ADR-028/036).
