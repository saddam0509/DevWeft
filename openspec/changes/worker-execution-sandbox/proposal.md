# Proposal

## Why

The task lifecycle spec leases a task and expects a worker to run in its checkout, call `checkpoint` and `task_complete`, and stop safely. Nothing specifies how a worker process is started, isolated, limited, observed and stopped. ADR-014, ADR-022, ADR-023 and ADR-030 decided the approach; this change makes it testable.

## What Changes

- **worker-execution:**
  - A DevWeft-owned `WorkerAdapter` over Ordewell `StructuredRunner` and runner manifests. Only the adapter and the MCP host import `@ordewell/core`, at an exact version.
  - Start, observe and stop a worker for a leased task. The environment is cleared to an allowlist plus the selected account's variables.
  - DevWeft hosts the MCP task tools `task_complete` and `checkpoint`. Their state semantics belong to `task-lifecycle`.
  - Worker output goes to the per-attempt log through the redactor.
  - On stop or crash, the whole process group (or Windows job object) is killed.
  - Exit reasons are mapped to lifecycle events (worker loss, completion, limit signal).
- **worker-sandbox:**
  - Isolation levels:
    - L0, always: shared clone, environment allowlist, process-group kill, cgroup v2 limits through `systemd-run --user --scope` where available.
    - L1, default where available: bubblewrap or Seatbelt. The root is read-only; home and other projects are hidden; the task clone and the account's sign-in folder are writable; network is allowed; the sandbox dies with its parent.
    - L2, sealed: no network, workspace read-only, no home.
  - Windows runs L0 only, labelled "reduced isolation", with opt-in WSL2.
  - If L1 cannot start, DevWeft says so and offers L0 with its label. It never runs silently at a lower level under an L1 label.
  - `doctor` checks report the available levels and the reasons.

## Capabilities

### New Capabilities

- `worker-execution`: worker adapter, MCP task-tool hosting, environment allowlist, start/stop, output capture, exit mapping.
- `worker-sandbox`: isolation levels L0–L2, per-OS backends, resource limits, level detection and labelling.

### Modified Capabilities

- (none). `task-lifecycle` and `controller-recovery` keep their transitions; this change states which worker events trigger them.

## Shared contracts

Owned here:

- `WorkerAdapter.start({ task, lease, candidate, checkout, skills, level }) -> WorkerHandle`. The handle emits `output(stream, line)` and `exit({ code, reason: completed|crashed|killed|limit|sandbox-unavailable })`. `WorkerAdapter.stop(handle, reason)` kills the whole process tree.
- `SandboxBackend.levels() -> [{ level: L0|L1|L2, available: boolean, reason? }]` and `SandboxBackend.run(spec, level) -> process`. `spec` lists the command, writable paths, read-only paths, network on or off, and the environment.
- `skill-intake` consumes L2 runs. No other change may start processes outside `SandboxBackend`.

Consumed: `eligible()` and the candidate shape (capability `provider-eligibility`), leases, fencing tokens and transitions (capability `task-lifecycle`), the checkout path (capability `task-lifecycle`), and `redact()`, `log()`, `Config.get()`, `Platform.paths()` and `registerDoctorCheck()` (change `config-platform-logging`).

## Impact

- Future `WorkerAdapter`, MCP host, `SandboxBackend` and `Limiter` modules. The exact-pinned `@ordewell/core` dependency was already decided (ADR-030); nothing new.
- M0: documentation only.

## Traceability

- PRD: DW-002 (OS support), DW-009 (independent execution), DW-011 (OpenCode as a worker), DW-022 (security gates proportional to risk), DW-023 (no credential leakage).
- ADRs: ADR-014, ADR-016, ADR-021 (account variables), ADR-022, ADR-023, ADR-030, ADR-033.
- GitHub issue: #4.
- EXECUTION.md scenarios: 1 (two workers commit), 3 (interrupted worker resumes), 5 (resource caps across projects), 8 (main untouched by a sandboxed worker).

## Out of scope

L3 containers (a separate decision). Runner-specific skill paths (change `skill-intake`). Choosing which model runs (capability `provider-eligibility`).

## Owner approval required

None.

## Acceptance criteria

1. A scenario per level and OS row of ADR-022 and ADR-023, including "L1 unavailable → reported, L0 offered with its label, never silent".
2. Environment allowlist scenarios: an unlisted variable is absent; account variables are present only for the selected account.
3. Stop and crash scenarios: the whole process tree dies, the exit reason maps to the correct lifecycle event, and checkout and checkpoints are kept.
4. An MCP call with a stale fencing token is refused (referencing `controller-recovery`, not restating it).
5. `WorkerAdapter` and `SandboxBackend` appear verbatim in design.md.
6. `openspec validate worker-execution-sandbox --strict` passes.
