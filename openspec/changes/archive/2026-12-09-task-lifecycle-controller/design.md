# Design: Task lifecycle controller

See proposal.md for motivation; specs/task-lifecycle/spec.md and specs/controller-recovery/spec.md for the normative requirements.

## Context

DevWeft is local-first, terminal-first, one supervised Node.js process (ADR-016, ADR-017, ADR-018). The controller owns tasks, scheduler, leases, architect service and the review queue (TECHNICAL-ARCHITECTURE.md §1–2). Worker agents run as child processes in a sandbox; Ordewell's runner layer is reused behind a DevWeft worker interface (ADR-014). Each task gets a per-task `git clone --shared` checkout so a sandboxed worker cannot move `main` (ADR-022). M0 is documentation only: this design gives the M1 implementation the state machine, fencing, schema, surfaces and failure behaviour to code against. The provider catalogue, eligibility and account policy are defined by ADR-021; the eligibility algorithms are consumed, not redefined here (see "Shared contract consumed").

## Goals / Non-Goals

**Goals:** one deterministic state machine with guards and triggers; fencing-token leases that make stale writers impossible; per-task shared clones and the `git gc --prune` rule; checkpoints before lease expiry; a review queue and `ai/integration` only, with human-approved merges; a store schema with `project_id` on every row; loopback HTTP/JSON + SSE routes, CLI task commands and MCP `task_complete`/`checkpoint` behind one admission function; crash reconciliation and limit-pause recovery that never move work to another account of the same provider.

**Non-Goals:** model selection, merit scoring and catalogue contents (ADR-021, another change); web UI/TUI views beyond the API; any code in M0; autonomous merges, force push or production deploys.

## Decisions

### State machine (DW-010, ADR-014)

One authoritative transition function in the controller owns the tasks.status column. 

| From | To | Guard | Trigger | Actor |
|---|---|---|---|---|
| draft | ready | objective + acceptance criteria present, task_deps satisfied | scheduler | scheduler |
| ready | leased | eligible candidate and capacity | scheduler | scheduler |
| ready | blocked | unmet decision, dependency, capability or approval | scheduler | scheduler |
| leased | running | worker ack in sandbox | worker | worker |
| leased | ready | lease expiry | scheduler | scheduler |
| running | checkpointed | checkpoint call (worker stops after saving) | worker | worker |
| running | awaiting-review | task_complete with committed changes | worker | worker |
| running | blocked | worker reports an unmet decision, dependency, capability or approval | worker | worker |
| running | retryable | worker loss or lease expiry | scheduler | scheduler |
| running | ready | account limit-pause (lease released, new token; not counted as a retry) | scheduler | scheduler |
| checkpointed | ready | lease release | scheduler | scheduler |
| leased, running | ready | controller restart finds the lease owner process gone (reconciliation; not counted as a retry) | controller start | scheduler |
| blocked | ready | blocker clears | scheduler | scheduler |
| retryable | leased | retries remaining, eligible candidate | scheduler | scheduler |
| retryable | failed | retries exhausted | scheduler | scheduler |
| awaiting-review | reviewed | pass verdict | architect | architect |
| awaiting-review | rejected | fail verdict | architect | architect |
| reviewed | integrated | architect integrates to `ai/integration` | architect | architect |
| integrated | approved-merge | human approval for protected-branch merge | human | human |

`failed` and `rejected` are terminal but rows and events stay readable. No transition may skip review or write to a protected branch.

### Leases and fencing tokens (ADR-017, ADR-018)

Leases row: id, task_id, project_id, owner, token, expiry, acquired_at, renewed_at. Token is a per-task monotonic integer; acquisition is compare-and-set; renewal with the current token extends expiry. Every store write and MCP call carries the token; a mismatched or stale token is refused and logged as an events row. Expiry without renewal releases the lease; a task that never started returns to `ready`, a `running` task becomes `retryable`, and the next lease gets a higher token, so the old holder's writes are refused even if it wakes later.

### Shared contract consumed (ADR-021)

The controller consumes two pure functions and does not redefine them:

```ts
eligible(candidate, ctx) -> { eligible: boolean, reasons: Reason[] } // eligible = reasons empty
candidate = { provider, model, entry, listed, overlay {access, trainsOnPrompts}, account {id, signedIn, pausedUntil} }
ctx = { role: architect|worker|reviewer, minContext, requireReasoning, now, policy {spend: free-only|budget, approvedUnknown}, project {id, trainingConsent, allow, deny} }
Reason = access-unverified | not-listed | spend-paid | spend-unknown | price-unknown-unapproved | no-tool-calls | context-too-small | no-reasoning | training-consent-missing | signed-out | limit-paused | denied | not-allowed
recoveryCandidates(failed, candidates, ctx) = eligible candidates whose provider differs from failed.provider
```

The scheduler builds ctx from the task (role, minContext, requireReasoning) and project settings (trainingConsent, allow/deny, spend policy) and never leases a task to a candidate for which `eligible` returns non-empty reasons. When none is eligible the task stays `ready` and the reasons are recorded as an event; no paid model call is made (DW-023). On a limit pause, recovery uses `recoveryCandidates`. What these functions compute internally (catalogue, overlay, live listing, price classes) belongs to the provider-eligibility change, not this one.

### Per-task checkout (ADR-022)

On lease, the controller asks the CheckoutProvider port for `<data>/checkouts/<project>/<task>` as `git clone --shared` from the project repository on branch `task/<id>-<slug>`. Sandboxed workers may write only inside the clone; the main object store is bound read-only via `alternates`. The controller fetches the task branch back for review. Cleanup removes the checkout and its alternates when the task reaches a terminal state. `git gc --prune` must never run on the main repository while clones borrow its objects (ADR-022 consequence, TECHNICAL-ARCHITECTURE.md §3).

### Store schema (ADR-017)

One `node:sqlite` file (WAL, `synchronous=FULL`, `foreign_keys=ON`, `STRICT`, `PRAGMA user_version` forward-only migrations), `project_id` on every project-scoped row, single controller writer.

| Table | Columns (outline) | Keys |
|---|---|---|
| tasks | id PK, project_id, title, objective, source_requirement, scope_in, scope_out, acceptance_criteria, expected_tests, status, branch, base_ref, cost_ceiling, attempt, created_at, updated_at | PK id; FK project_id |
| task_deps | project_id, task_id, depends_on_task_id | PK (task_id, depends_on_task_id); FKs to tasks |
| leases | id PK, task_id, project_id, owner, token, expiry, acquired_at, renewed_at | PK id; FK task_id |
| checkpoints | id PK, task_id, project_id, attempt, state_json, progress, evidence_ref, created_at | PK id; FK task_id |
| reviews | id PK, task_id, project_id, reviewer, verdict, notes, created_at | PK id; FK task_id |
| integrations | id PK, task_id, project_id, branch, merged_at, approved_by | PK id; FK task_id |
| events | id AUTOINCREMENT PK, project_id?, task_id?, kind, actor, payload_json, created_at | PK id |

Events.id is the SSE id (ADR-018) and is never reused. Git holds code; the store holds orchestration state only; no credentials are stored (ADR-017, ADR-021).

### Surfaces and permissions (ADR-018, trust zones)

CLI (plain) and one versioned, typed loopback HTTP/JSON contract (the Api port; POST commands, GET reads) with SSE progress resumed by `Last-Event-ID` and headers flushed on open; one admission function (`Host` own loopback, bearer token or one-time UI cookie; persisted hashed UI sessions, ADR-018). MCP task tools `task_complete` and `checkpoint` are hosted by DevWeft via Ordewell `OrdewellMcpServer` behind the worker interface (ADR-014); the controller re-checks the fencing token on every MCP call. Logs and evidence pass one shared redactor (ADR-033). Permissions follow TECHNICAL-ARCHITECTURE.md §5: agents propose code inside their own checkout only; the architect plans, reviews and integrates (the scheduler alone assigns leases); the human alone approves merges to protected branches; remote paired devices may read and approve/reject gates only.

| Action | Agent (worker) | Architect agent | Human (local) |
|---|---|---|---|
| Plan/create task | no | yes | yes |
| Lease/assign | no | scheduler-only | manual override |
| Work in own checkout | yes (own task only) | — | read |
| checkpoint / task_complete | yes (current token) | — | — |
| Review verdict | no | yes | yes |
| Integrate to ai/integration | no | yes | yes |
| Merge to protected branch | no | no | yes (explicit approval) |

### Recovery (EXECUTION scenarios 2, 3, 9; ADR-021)

On start, reconciliation runs before any new lease: read open leases and the event log; a lease whose owner process is gone → task `ready` (new fencing token on the next lease; not counted as a retry) and checkout/checkpoints are kept for resume (scenario 3, TECHNICAL-ARCHITECTURE.md §4). A worker interrupted midway leaves the latest checkpoint; another eligible worker resumes from it without duplicate writes. On a limit pause, `recoveryCandidates` picks a different-provider candidate or the task waits in `ready` (scenario 2). Every refusal and recovery writes an events row so `devweft task status` and SSE consumers see it.

## Risks / Trade-offs

- [Ordewell pinned and wrapped (ADR-014/ADR-030)] → the MCP `task_complete`/`checkpoint` surface and runner accounts may drift upstream; isolate behind the worker interface and pin exact versions.
- [Sandbox L1 unavailable on Windows/WSL2 (ADR-022)] → Windows runs L0 labelled "reduced isolation"; WSL2 offered, never a silent unsandboxed run under an L1 label.
- [`git gc --prune` hazard with shared clones (ADR-022)] → the controller forbids prune on the main repository while clones borrow objects; cleanup removes alternates first.
- [Single-writer sqlite (ADR-017)] → throughput and Windows/macOS locking are unverified; keep the Store port so `better-sqlite3` can replace `node:sqlite` without controller changes.
- [Events growth] → append-only events with never-reused ids; retention/rotation is a later decision, not specified here.

## Migration Plan

M0 produces this change only (proposal, specs, design, tasks). Implementation is a separate M1 OpenSpec change that codes the controller, store tables, CLI/API/MCP surfaces and tests for these specs; nothing here edits `openspec/specs/` until archive (ADR-036). Rollback before M1 is deleting this change folder; ADR-036 governs archive.

## Open questions

1. Retention for the append-only `events` table and worker logs (ADR-017, ADR-033 set 14/30-day log retention but no events-table policy) — decide with the M1 implementation; affects `Log`/evidence plumbing only.
2. Task-id slug allocation when two tasks share a slug in one project (`task/<id>-<slug>`) — allocator detail for M1; the branch namespace is fixed by ADR-028.
3. Whether `ai/integration` is a local-only branch or pushed to a remote when GitHub is authorised (DW-014) — depends on the parked GitHub-ruleset decision (ADR-028); does not change state transitions.
4. No ADR conflict found; if M1 needs to change fencing-token or eligibility semantics it must propose an amended ADR rather than diverge (ADR-017, ADR-021).
