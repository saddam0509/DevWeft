# Proposal

## Why

M1-06 implements the Controller module (GitHub #22): the task state machine and scheduler from the living `task-lifecycle` spec, consuming the integrated store (M1-04, ADR-017), models eligibility (M1-08, ADR-021) and the ADR-029 module layout. The archived `2026-12-09-task-lifecycle-controller` design fixed the transition table, guards, triggers and actors, and left open questions (task-id slug allocation; fencing/eligibility semantics must not diverge). This change settles the controller mechanics those left open — the transition chokepoint, the scheduler tick, review-queue recording and the store-port gaps found while coding against M1-04 — without contradicting any accepted ADR.

## What Changes

- New module `packages/devweft/src/controller/` (ADR-029 layout; `index.ts` is the port): `createController(store, options)` with an injected clock, candidate list, project list, spend policy, concurrency caps, retry bound and lease TTL.
- The task contract type and validation: `createTask` inserts one `draft` tasks row (`task/<id>-<slug>` branch computed or validated, dependencies written to `task_deps`); incomplete drafts are storable but the scheduler never promotes them.
- The state machine with exactly the declared transitions (progress plus interruption/recovery edges): one chokepoint `transition()` refuses any other edge with an error, writes no status, and records a `transition-refused` event; legal moves record a `transition` event through the store in the same transaction as the status write.
- Fenced worker calls: `markRunning`, `checkpoint` (during work keeps `running`; stopping moves to `checkpointed`), `completeTask` (`running → awaiting-review`, review queued), `blockTask`, `limitPause`; every call fences through the store guard before any write, so a stale token is refused with no state change.
- A scheduler `tick()`: promotes complete draft tasks whose dependencies are satisfied to `ready`; leases `ready`/`retryable` tasks only to an eligible candidate (`models.eligible()`) within global and per-project caps, recording a `no-eligible-candidate` event and leaving the task `ready` when none is eligible; returns expired-lease `leased` tasks to `ready`, moves expired `running` tasks to `retryable`, and fails exhausted `retryable` tasks.
- Review recording: `recordReview` (pass/fail), `integrate` (reviewed → integrated) and human-only `approveMerge` (integrated → approved-merge, refused for any non-human actor).
- **`controller` capability created**, plus mechanics settled on the named living `task-lifecycle` requirements (see delta specs and design).

## Capabilities

### New Capabilities
- `controller`: the task state machine and scheduler port — contract validation, the transition chokepoint, fenced worker calls, the eligibility-gated tick, concurrency caps and review recording.

### Modified Capabilities
- `task-lifecycle`: "Task contract", "Allowed state transitions", "Interruption and recovery transitions", "Eligibility-gated leasing", "Checkpoints", "Review queue and ai/integration integration", "Work continues without an architect" and "Global and per-project concurrency limits" gain controller-level mechanics; every existing scenario is copied unchanged, with later-task scenarios listed as deferred in the design.

## Impact

- New code only under `packages/devweft/src/controller/**`, Node built-ins only, no network calls, no packages. Imports the store and models modules only through their `index.ts`.
- Consumed later by M1-07 (HTTP API/SSE), M1-10 (worker processes), M1-11 (CLI wiring) and M1-12 (restart reconciliation).

## Traceability

- PRD: DW-004, DW-009, DW-010.
- ADRs: ADR-017 (durable store, fenced leases), ADR-021 (eligibility), ADR-038, ADR-039; ADR-014, ADR-018, ADR-028, ADR-029 cited in the spec deltas.
- GitHub issue: #22.
- EXECUTION.md scenarios: 2 (work continues without an architect), 3 (resume from checkpoint), 5 (multi-project caps, no cross-project leakage).

## Out of scope

- Starting worker processes (M1-10) — the controller leases; it does not spawn.
- Per-task checkout creation/cleanup (M1-09).
- HTTP API, SSE streaming and CLI/MCP surfaces (M1-07, M1-11) — worker calls here are the controller API the MCP layer will re-check fencing through.
- Restart reconciliation on controller start (M1-12) — lease-expiry handling in `tick()` is the in-life behaviour only.
- Merit ranking, catalogue loading and budget amounts (M2; outside `eligible()`).
- `reviews`-table row inserts and `tasks.attempt` persistence increments — the M1-04 store port exposes no write for either (see design D6/D7); review queueing is recorded as events until the port gains those writes.

## Owner approval required

None: no new dependency, ADR change, spending, install or GitHub setting.

## Acceptance criteria

1. Every in-scope `task-lifecycle` scenario named above is covered by a `node:test` test against a real store on a temporary database file; illegal transitions are refused (error, unchanged status, refusal event) in tests.
2. `npm run check` and `openspec validate m1-06-task-state-machine --strict` pass.
