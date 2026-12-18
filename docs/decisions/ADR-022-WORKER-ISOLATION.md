# ADR-022 — Worker isolation: per-task shared clones, whole-process OS sandbox, layered by platform

Date: 2026-12-08 | Status: **Accepted** (resolves the sandbox part of DW-ADR-011; replaces the per-task Git worktree assumption in EXECUTION.md, ARCHITECTURE.md and DW-ADR-008) | Decision owner: DevWeft product owner.

> **Amended 2026-12-09 by [ADR-038](ADR-038-INTEGRATION-FIRST.md)** (integration-first). Where this record conflicts with ADR-038, ADR-038 applies.
>
> **Reaffirmed 2026-12-18 by the owner (F2):** L1 worker network egress stays open by default. Real agents need egress to reach model providers. An egress allowlist is future work and is not required for 0.1. L2 remains sealed with no network. Residual risk is accepted and recorded in `docs/research/evidence/production-readiness-2026-12-18/PILOT-FIXES.md`.

## Context

SKILLS-AND-SECURITY.md requires least privilege per worker, command/file/network scopes, isolated credentials and states that human approval is not a substitute for isolation. EXECUTION.md requires one isolated checkout and branch per task with human-controlled merges. DW-002 requires honest per-OS support (Windows native or labelled WSL2); DW-016 forbids installing containers without asking. Coding agents edit files from their own process, not only through their shell.

## Evidence

- Ordewell (pinned, ADR-014): `SandboxBackend` seam with bubblewrap (Linux, `bwrap` only from absolute system paths) and deny-by-default Seatbelt (macOS); used for the planner shell (its ADR-0011), sealed runs with read-only workspace, no home, no network, stripped environment and process/memory/time limits (its ADR-0036), and optionally an agent's own shell via `CLAUDE_CODE_SHELL_PREFIX` or OpenCode's shell setting. Workers are isolated only by a Git worktree (its ADR-0013). Docker containers with egress sidecar and credential broker are experimental and off in releases. Windows: no sandbox.
- Shell-only wrapping does not confine files an agent writes with its own edit tools; that needs the whole agent process inside the sandbox.
- Test host: Ubuntu 26.04.1, kernel 7.0, cgroup v2 with `cpu memory pids` delegated to the user manager, Landlock active, `apparmor_restrict_unprivileged_userns=1` with bubblewrap 0.11.1 working; Docker 29.10.1 present.
- [Sandbox gate](../research/evidence/sandbox_gate.mjs), 2026-12-08, Node v24.21.0, no installs, no model calls, network only on loopback: 19/19 checks, 7/7 mutants killed (home hiding, read-only root, environment clearing, die-with-parent, cgroup limits, sealed network, checkout model).
  - Whole worker process: writes inside the task checkout work; writes to the parent repository, another project and a fake `~/.ssh` refused, also from nested shells; fake SSH key and real `~/.ssh` invisible; foreign API keys absent, only the account's variable present; account sign-in folder writable; sandbox died when its launcher was SIGKILLed.
  - systemd user scope: `TasksMax=64` stopped a fork bomb at 60 processes; `MemoryMax=256M`, `MemorySwapMax=0` OOM-killed a 1 GB allocation in about 0.1 s.
  - Worker reaches a loopback service; sealed run cannot and cannot write the workspace.
  - Claude Code 2.1.339, codex-cli 0.174.0 and opencode v2.4.4 start inside the worker profile (`--version`).
  - Finding: a Git worktree cannot commit with only its checkout writable (its metadata lives in the main `.git`); with the main `.git` writable, the sandboxed process moved `main` with `git update-ref`.
  - Finding: a `git clone --shared` checkout commits with only its own folder writable plus the main object store bound read-only (it borrows objects via `alternates`); moving `main` inside it left the real `main` untouched; the controller fetched the task branch back.
- Inference (not tested): a plain local clone hard-links object files, so a writable sandbox could alter the main repository's objects in place.

## Alternatives

A. **Per-task shared clone + whole-process OS sandbox, layered by platform. Chosen.**
B. Per-task Git worktree (Ordewell ADR-0013). Rejected for sandboxed workers: needs the main `.git` writable, which lets a worker move protected refs.
C. Sandbox only the agent's shell (Ordewell native shell launcher). Rejected as the main boundary: agent edit tools write outside it. Kept as an extra layer where the whole-process sandbox is unavailable.
D. Containers for every task. Rejected as default: Docker/Podman not installed everywhere (DW-016), heavier on low-end hardware, Ordewell's path is experimental. Kept as an opt-in layer.
E. Rely on each agent's own sandbox and permission modes. Rejected as the boundary: inconsistent across agents and outside DevWeft's control; kept as defence in depth.

## Decision

- **Task checkout:** each task gets its own `git clone --shared` of the project on its task branch. The sandbox mounts the clone read-write and the main object store read-only; the main repository's refs and working tree are never mounted. The controller (the single writer, ADR-017) fetches the task branch back for review; only it updates integration branches, and humans merge protected targets.
- **L0, always (all OSes):** per-task shared clone; environment cleared to an allowlist plus the selected account's variables (ADR-021); process-group kill on Linux and macOS, job objects on Windows; cgroup v2 limits through `systemd-run --user --scope` (`TasksMax`, `MemoryMax`, `MemorySwapMax`) where available.
- **L1, default where available:** the whole worker process runs in Ordewell's `SandboxBackend` extended to workers — root read-only, real home and other projects hidden, task clone and the account's own sign-in folder writable, network allowed, die-with-parent. bubblewrap on Linux; Seatbelt on macOS.
- **L2, sealed:** no network, workspace read-only, no home — for quarantined skills, untrusted repositories and commands the classifier would refuse.
- **L3, opt-in:** containers (Docker or Podman), only after asking (DW-016); separate decision when implemented.
- **Windows:** L0 only, labelled "reduced isolation" in the UI and docs; L1/L2 via an opt-in, disclosed WSL2 setup.
- Where L1 cannot start (missing `bwrap`, blocked user namespaces), DevWeft says so and offers L0 with the label or WSL2/containers; it never silently runs unsandboxed under an L1 label.

## Consequences

- Per-task clones cost disk for checkouts but share objects; cleanup and `alternates` integrity (no `git gc --prune` on the main repository while clones borrow objects) must be handled by the controller.
- Network egress from workers is open in L1; an egress allowlist (for example Ordewell's sidecar approach) is future work.
- Not verified: a real agent task with model calls inside L1, Ordewell's Seatbelt profile with whole agents on macOS, Windows and WSL2, other distributions' AppArmor/user-namespace policies, containers, egress allowlists, hard-link clone risk.

## Reversal

Isolation sits behind the `SandboxBackend` seam and a checkout-provider interface; worktrees, containers or microVMs can be added as further implementations without changing the scheduler or store.
