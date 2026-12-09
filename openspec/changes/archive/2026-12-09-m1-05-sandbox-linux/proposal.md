# Change: M1-05 SandboxBackend on Linux

## Why

M1 has no process isolation yet: nothing starts a worker inside bubblewrap, clears its
environment, bounds its resources, or kills its whole tree. ADR-022 and the archived
`worker-execution-sandbox` change define the `SandboxBackend` port, isolation levels L0–L2
and honest labelling; the Point 1 gate (`docs/research/evidence/sandbox_gate.mjs`) proved
the Linux L1/L0 properties on this machine. This change implements that port for Linux so
later M1 tasks (execution adapter, checkout cloning, doctor) can build on a real backend.

## What Changes

- New module `packages/devweft/src/sandbox/` implementing `SandboxBackend`:
  - `levels()` → per-level availability with reasons, probed honestly (bwrap present and a
    trial sandbox starts; no silent downgrade).
  - `run(spec, level)` → L0 (cleared environment, own process group, whole-group kill,
    `prlimit` resource limits, cgroup limits via `systemd-run --user --scope` when that
    needs no root, otherwise reported) and L1 (bubblewrap 0.11: read-only root, home and
    other projects hidden, only listed paths writable, `--die-with-parent`, network per
    spec). Handles expose `stop()` (whole-tree kill, idempotent).
  - Windows and macOS return `unavailable` with a reason in this task (ADR-023 Tier 2/3);
    L2 sealed runs, checkout cloning and doctor rendering are later tasks.
- Delta specs against `worker-sandbox` (and `worker-execution` where it names
  `SandboxBackend`) settling the archived open questions this task touches: macOS limits,
  limit values, and executor identity for `sandbox-unavailable`.

## Impact

- Affected specs: `worker-sandbox`, `worker-execution` (delta only; living specs unchanged).
- Affected code: new `packages/devweft/src/sandbox/**`. No other module, no new packages,
  Node built-ins only.
- Affected PRD: DW-002 (honest per-OS support), DW-009 (isolated task execution),
  DW-022 (sandboxed process starts).

## Traceability

- PRD: DW-002, DW-009, DW-022.
- ADRs: ADR-022 (worker isolation), ADR-023 (OS support matrix), ADR-038
  (integration-first; amended execution boundary), ADR-039 (development operations).
- GitHub issue: #21 (M1-05).
- EXECUTION.md scenarios affected: none directly (sandbox is a mechanism under the
  task-execution scenario; the worker-execution exit reasons are consumed later).

## Out of scope

- L2 sealed runs (no network + read-only workspace), macOS Seatbelt, Windows job objects
  and WSL2 (M6), checkout cloning (M1-09), doctor rendering (M1-11), egress allowlist.

## Owner approval required

None. No new dependency, no ADR change, no spend, no install. `systemd-run`, `prlimit`
and `bwrap` already exist on the host; Node built-ins only.
