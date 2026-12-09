# Design: Worker execution and sandbox

## Context

See proposal.md (Why, What Changes, Shared contracts). The task-lifecycle spec leases a task and expects a worker running in its checkout to call `checkpoint` and `task_complete`; nothing there starts, isolates, limits or stops that worker. This change defines the two owned ports and the exit-reason mapping; it executes nothing (M0 is documentation only, ADR-036).

## Goals / Non-Goals

**Goals:**

- One DevWeft-owned `WorkerAdapter` over Ordewell `StructuredRunner` and runner manifests (ADR-014, ADR-030), and one `SandboxBackend` seam (ADR-022), such that replacing either implementation leaves the controller, scheduler and store unchanged.
- Deterministic, testable behaviour for environment, output capture, MCP task tools, stop/kill and exit mapping, and for isolation levels L0–L2 per OS (ADR-022, ADR-023).
- Honest labelling: a worker never runs at a lower level under an L1 label (ADR-022).

**Non-Goals:**

- Implementation. The `WorkerAdapter`, MCP host, `SandboxBackend` and `Limiter` code is a later M1 change.
- L3 containers (a separate decision), runner-specific skill paths (`skill-intake`), and model choice (`provider-eligibility`).
- Restating `task-lifecycle` or `controller-recovery` transitions; they are referenced by name only.

## Decisions

### WorkerAdapter contract (copied verbatim from proposal.md, Shared contracts)

- `WorkerAdapter.start({ task, lease, candidate, checkout, skills, level }) -> WorkerHandle`. The handle emits `output(stream, line)` and `exit({ code, reason: completed|crashed|killed|limit|sandbox-unavailable })`. `WorkerAdapter.stop(handle, reason)` kills the whole process tree.

### SandboxBackend contract (copied verbatim from proposal.md, Shared contracts)

- `SandboxBackend.levels() -> [{ level: L0|L1|L2, available: boolean, reason? }]` and `SandboxBackend.run(spec, level) -> process`. `spec` lists the command, writable paths, read-only paths, network on or off, and the environment.
- `skill-intake` consumes L2 runs. No other change may start processes outside `SandboxBackend`.

### Consumed contracts (referenced by name only)

- `eligible()` and the candidate shape (capability `provider-eligibility`).
- Leases, fencing tokens and transitions, and the checkout path (capability `task-lifecycle`).
- `redact()`, `log()`, `Config.get()`, `Platform.paths()` and `registerDoctorCheck()` (change `config-platform-logging`).

### Adapter ownership and pinning

Only the `WorkerAdapter` and the MCP-host modules may import `@ordewell/core`, at an exact version with no range (ADR-030). The adapter wraps `StructuredRunner` / `RunnerRegistry` and the built-in runner manifests, and hosts `OrdewellMcpServer`'s `task_complete` and `checkpoint` tools (ADR-014). One-version rule: the controller never sees a second version of the runner layer; upgrades are deliberate pull requests that run the worker-adapter and MCP evidence gates (ADR-030). Alternative considered: vendoring the runner modules — rejected by ADR-030; the adapter keeps that swap local if an upstream trigger fires later.

### Environment construction

`WorkerAdapter.start` builds the worker environment from scratch: a fixed allowlist (PATH, LANG, platform basics) plus the selected account's variables (ADR-021 decision 4: keys reach agent processes only through their spawn environment). The parent environment is never inherited. This mirrors `sandbox_gate.mjs`'s profile (`--clearenv` plus the allowlist, lines 42 and 55–59). The account's native sign-in folder is a declared writable path in the sandbox `spec`, not an environment variable; subscription credentials themselves are never handled by DevWeft (ADR-021).

### Isolation backends and levels

| Level | Linux | macOS | Windows (native) |
|---|---|---|---|
| L0 (always) | shared clone, env allowlist, process-group kill, `systemd-run --user --scope` cgroup v2 limits where available | shared clone, env allowlist, process-group kill | shared clone, env allowlist, job objects; labelled "reduced isolation" |
| L1 (default where available) | whole-process bubblewrap (`bwrap` from absolute system paths) | whole-process Seatbelt | unavailable; opt-in disclosed WSL2 runs as Linux Tier 1 |
| L2 (sealed) | bubblewrap with no network, workspace read-only, no home | Seatbelt sealed profile | unavailable; opt-in WSL2 |

L1 whole-process confinement (root read-only, real home and other projects hidden, clone and account sign-in folder writable, network allowed, die-with-parent) follows ADR-022 and the `sandbox_gate.mjs` evidence: writes outside the checkout refused including from nested shells (`child-processes-inherit-confinement`), foreign credentials absent, account folder writable, launcher SIGKILL takes the sandbox with it, loopback reachable. The main object store is bound read-only through the shared clone's `alternates`, never writable (gate lines 52–53, 126). L2 sealed follows the same evidence: network blocked, workspace read-only (gate lines 113–116), and is the level `skill-intake` consumes for quarantined skills.

Alternatives considered and rejected by ADR-022: per-task Git worktrees for sandboxed workers (need the main `.git` writable, which lets a worker move protected refs — gate finding lines 119–123); sandboxing only the agent's shell (agent edit tools write outside it); containers for every task (DW-016); trusting each agent's own sandbox.

### Resource limits (Limiter)

On Linux, `systemd-run --user --scope -p TasksMax=… -p MemoryMax=… -p MemorySwapMax=0` wraps the sandbox process, per ADR-022's L0 decision and gate lines 67, 99–103 (a fork bomb bounded at 60 of 64 tasks; a 1 GiB allocation OOM-killed at `MemoryMax=256M`). On Windows, job objects provide the equivalent process-tree control (ADR-022, ADR-023). On macOS the `Limiter` interface has no cgroup equivalent; the design records process-group kill as the macOS mechanism and leaves limits to the platform layer — see Open questions. A worker stopped by a limit exits with reason `limit`, not `crashed`.

### Stop and kill

`WorkerAdapter.stop(handle, reason)` kills the whole tree: the process group on Linux and macOS, the job object on Windows (ADR-022). The L1 backends additionally use die-with-parent (`--die-with-parent` on Linux, gate line 61) so a dead launcher takes the sandbox with it. Stop is idempotent; the checkout and checkpoints are untouched by stop, crash or kill. A crashed orchestrator or controller is reconciled by `controller-recovery` (referenced, not restated).

### Output capture

Worker stdout/stderr lines are emitted by the handle as `output(stream, line)` and written by the controller to `<logs>/tasks/<task>/<attempt>.log` (ADR-033) through the shared redactor `redact()` before disk or any client stream. Log writes are append-only and best-effort; a logging failure reports once through `doctor` and never stops the task (ADR-033). The consumed log contract is owned by change `config-platform-logging`.

### Doctor checks

The sandbox registers checks via `registerDoctorCheck()` (change `config-platform-logging`) reporting, per ADR-023: platform tier, each level's availability with its reason (missing `bwrap`, blocked user namespaces, missing systemd user manager, keychain), and refusal on unsupported platforms (32-bit, Windows <10, macOS <13.5). No check makes a model call.

### Exit-reason to lifecycle mapping

`WorkerAdapter` emits exactly one exit reason; the controller applies the matching `task-lifecycle` transition by name — exactly one transition per row:

| Exit reason | Trigger | task-lifecycle transition (by name) |
|---|---|---|
| `completed` | Worker called `task_complete` with the current fencing token, then exited | `running→awaiting-review` |
| `completed` (after `checkpoint`) | Worker saved a checkpoint, then stopped work / exited cleanly | `running→checkpointed` |
| `crashed` | Worker process or sandbox died while the lease is open and the controller is alive | `running→retryable` (worker loss); checkout and checkpoints kept |
| `killed` (stop reason `lease-expired` or `operator-stop`) | Controller stopped the worker (`stop(handle, reason)`) after lease expiry or by operator action | `running→retryable` (worker loss); checkout and checkpoints kept |
| `killed` (stop reason `limit-pause`) | Controller stopped the worker (`stop(handle, reason)`) because the account is limit-paused | `running→ready` (limit pause, no retry consumed); recovery per controller-recovery |
| `killed` (stop reason `controller-shutdown`) | Controller stopped the worker (`stop(handle, reason)`) during its own shutdown | No transition now; reconciled as `leased/running→ready` on restart (controller-recovery); checkout and checkpoints kept |
| `limit` | Account limit-pause signal (limit reader / sandbox limit) | `running→ready` (limit pause, no retry consumed); recovery per controller-recovery |
| `sandbox-unavailable` | Requested level could not start; no worker process started | Lease released → `leased→ready`, with an event recording the unavailable level and reason; L0 offered with its "reduced isolation" label; never `completed` |

A `task_complete` or `checkpoint` call whose fencing token is stale is refused per `controller-recovery`'s stale-writer refusal (referenced, not restated); it never drives a transition. `retryable→failed` and `retryable→leased` remain `task-lifecycle` transitions owned there.

## Risks / Trade-offs

- [Ordewell `StructuredRunner` closure is large (~57k lines, ADR-030 evidence) and the root entry also contains the excluded orchestrator code.] → Import only in the adapter and MCP host at an exact pin; CI checks the SEA bundle contains no orchestrator/planner/plan-store/supervisor/`createSession` code and stays under a size budget (ADR-030). Unverified until an owner-approved install: root-entry load-time side effects and tree-shaken bundle size — see Open questions.
- [User namespaces may be blocked (AppArmor `apparmor_restrict_unprivileged_userns`, missing `bwrap` on some distributions, ADR-022/023).] → `levels()` probes availability honestly; L1-unavailable is reported with its reason and L0 is offered under the "reduced isolation" label, never silently (ADR-022).
- [Plain local clones hard-link object files, so a writable sandbox could alter main objects in place (gate inference, untested).] → Only `git clone --shared` checkouts are used, with the main object store bound read-only (ADR-022); the checkout model's evidence (gate lines 124–130: clone commits, main untouched, controller fetches the task branch back) backs this.
- [Seatbelt whole-agent profiles on macOS and Windows/WSL2 runtimes are not yet verified (ADR-022, ADR-023 Consequences).] → The per-adapter matrix (ADR-023) lists those cells unverified until CI on Ubuntu x64/arm64, macOS arm64 and Windows x64 runners runs the gate scripts; nothing is hand-edited to verified.
- [Redaction is best-effort for unknown secret shapes (ADR-033).] → The environment allowlist is the primary defence (foreign credentials never enter); the shared redactor is the second line for output-shaped secrets.
- [A crashed controller cannot kill trees it no longer owns.] → Die-with-parent at L1 and the durable store plus lease reconciliation (`controller-recovery`, referenced) cover restart; L0 relies on process-group/job-object kill by the surviving controller.

## Open questions

Conflicts and deferrable unknowns. Nothing below contradicts an accepted ADR; where a choice would change scope it is flagged for the lead architect rather than decided here.

1. **macOS resource limits.** ADR-022 specifies cgroup limits "where available" (Linux) and job objects (Windows); macOS has no equivalent in the decisions. The spec therefore bounds macOS L0 by process-group kill only. Confirm whether the lead architect wants a macOS `Limiter` (e.g. `setrlimit` via the platform layer) or accepts kill-only until a later ADR.
2. **Limit values.** `TasksMax`, `MemoryMax` and `MemorySwapMax` values are configuration (`Config.get()`, change `config-platform-logging`), not fixed here; the gate's values (64 tasks, 256M) are evidence, not defaults. Defaults need a config decision (ADR-031) before M1.
3. **Root-entry side effects and SEA size.** Whether importing `@ordewell/core`'s root entry has load-time side effects, and its tree-shaken SEA size, are unverified until an owner-approved local install (ADR-030). This affects the bundle size budget, not this spec.
4. **WSL2 mechanics.** ADR-022/023 allow opt-in, disclosed WSL2 on Windows but do not specify how DevWeft detects or launches into it. The spec requires the opt-in and the label only; detection/launch mechanics belong to the M1 implementation or a follow-up ADR.
5. **Egress allowlist.** L1 network is open (ADR-022 Consequences: "an egress allowlist … is future work"). No egress requirement is spec'd here; adding one later must not change the L1 label contract.
6. **Executor identity for `sandbox-unavailable`.** proposal.md lists the reason; ADR-022 says DevWeft "says so and offers L0". Who surfaces the offer (CLI/TUI prompt vs scheduler event) is a presentation decision outside this change; the spec requires the reporting and the label, not the surface.
