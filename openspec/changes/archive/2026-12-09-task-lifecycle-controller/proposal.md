# Proposal: task-lifecycle-controller

## Why

DevWeft's Point 2 architecture names a single authoritative controller owning tasks, leases and the review queue (ADR-014), with a durable `node:sqlite` store behind a Store port (ADR-017) and loopback HTTP/JSON + SSE plus MCP for agents (ADR-018). Point 3 — the detailed functional spec for that controller — is still unwritten (PROJECT-STATUS.md). Without it there is no deterministic task contract, no per-task state machine with guards and triggers, no lease fencing, no per-task checkout lifecycle, no shared recovery procedure after a controller crash, and no permission matrix for agents, the architect and the human. This change writes that spec as an OpenSpec change (ADR-036). M0 is documentation only; no application code.

## What Changes

- New capability `task-lifecycle`:
  - Task contract and state machine: draft → ready → leased → running → checkpointed / blocked / retryable / awaiting-review → reviewed → integrated → approved-merge, plus failed/rejected kept traceable; every transition with its guard and who triggers it.
  - Leases with fencing tokens (owner, token, expiry), renewal, expiry and stale-writer refusal.
  - Checkpoints, review queue, integration into the `ai/integration` branch, human-approved merge only to protected branches.
  - Per-task checkout: `git clone --shared` on `task/<id>-<slug>`, creation and cleanup, `git gc --prune` hazard while clones borrow the main object store.
  - Failure states: controller crash and restart reconciliation, interrupted worker, stale writer refusal, limit pause, no eligible model; task stays ready and reasons recorded as an event.
  - Data: tables tasks, task_deps, leases, checkpoints, reviews, integrations, events; columns, keys, `project_id` on every row.
  - Task-related CLI commands, loopback HTTP/JSON + SSE endpoints and MCP task tools (`task_complete`, `checkpoint`).
  - Permissions: what agents, the architect and the human may each do.
- New capability `controller-recovery`:
  - Controller crash restart reconciliation: read open leases and the event log, mark interrupted workers, keep checkouts and checkpoints, return tasks to ready with new fencing tokens (EXECUTION scenario 9).
  - Limit-pause recovery via `recoveryCandidates` (eligible candidates whose provider differs from the failed one — never another account of the same provider, ADR-021).
  - Stale-writer refusal on any store write or MCP call with an old fencing token.
- No application code; M0 is documentation only. Code implementation is a later M1 change.

## Capabilities

### New Capabilities

- `task-lifecycle`: the task contract, state machine, leases, checkouts, checkpoints, review queue and `ai/integration` integration, store schema, CLI/API/MCP task surfaces and permissions.
- `controller-recovery`: crash restart reconciliation, stale-writer refusal, limit-pause recovery and the no-eligible-model path.

### Modified Capabilities

- (none)

## Impact

- `packages/devweft` controller (scheduler, leases, architect service, review queue), Store port and sqlite schema, loopback API + SSE routes, MCP task-tool server, worker-adapter interface (Ordewell `StructuredRunner` + `OrdewellMcpServer` behind ADR-014), CLI task commands.
- No new dependency: Ordewell is reused as a pinned library behind a DevWeft-owned port (ADR-014, ADR-030).
- Per TECHNICAL-ARCHITECTURE.md §2 the store holds orchestration state only; Git remains source of truth for code; no credentials in the store (ADR-017, ADR-021).

## Traceability

- PRD ids: DW-004 (multi-project concurrency, shared scheduler), DW-007 (dynamic architects), DW-008 (merit-based assignment), DW-009 (independent execution and review), DW-010 (durable recovery and leadership handover), DW-011 (OpenCode and gateway fallback), DW-014 (Git/GitHub optional), DW-022 (professional quality), DW-023 (cost and privacy), DW-024 (observability and control).
- ADR ids: ADR-013 (modular reuse), ADR-014 (execution boundary), ADR-017 (durable store), ADR-018 (IPC/adapter protocol), ADR-021 (provider catalogue, eligibility and accounts), ADR-022 (worker isolation), ADR-023 (OS support matrix), ADR-028 (releases, gates and branch policy), ADR-033 (logging), ADR-036 (OpenSpec workflow).
- GitHub issue: none yet.
- EXECUTION.md scenarios affected: 2, 3, 5, 8, 9.

## Out of scope

- How models are chosen: consumes the shared eligibility contract from ADR-021 (`eligible()`, `recoveryCandidates()`) without redefining it; the provider-eligibility change (another worker) specifies it.
- Catalogue contents, overlay entries, account provisioning and keychain details.
- Web UI views beyond the API/SSE surface; any model calls or network to providers.

## Owner approval required

None (no new dependency, no ADR change, no spend, no install, no GitHub settings).
