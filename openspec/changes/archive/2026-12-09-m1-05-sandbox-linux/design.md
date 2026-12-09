# Design: M1-05 SandboxBackend on Linux

## Context

See proposal.md. Authority: `openspec/specs/worker-sandbox/spec.md`,
`openspec/specs/worker-execution/spec.md`, ADR-022 (isolation), ADR-023 (OS tiers),
ADR-038 (amended boundary), and the archived `worker-execution-sandbox` design
(`openspec/changes/archive/2026-12-09-worker-execution-sandbox/design.md`), whose open
questions 1, 2 and 6 this change touches. Evidence: `docs/research/evidence/sandbox_gate.mjs`
(19/19, 7/7 mutants) on this machine — bubblewrap 0.11.1, cgroup v2 delegated to the user
manager, `prlimit`, `systemd-run --user`.

## Goals / Non-Goals

**Goals:** a real Linux `SandboxBackend`: `levels()` with probe reasons, `run(spec, level)`
for L0 and L1, whole-tree kill, resource limits, honest `unavailable` reporting, and a
handle whose `stop()` is idempotent. Tests run for real on this host (bwrap 0.11.1).

**Non-Goals:** L2 sealed, macOS Seatbelt, Windows job objects/WSL2, checkout cloning
(M1-09), doctor rendering (M1-11), egress allowlist, config defaults beyond the sandbox
spec fields (ADR-031 later).

## Decisions

### Port shape (settles archived open question 6)

`SandboxBackend.run(spec, level)` resolves to a `SandboxHandle` — never a raw `ChildProcess`:

- `pid` — the spawned process id (the `bwrap` or limiter process at L1/L0-cgroup).
- `level` / `label` — the level actually reached and its honest label. L0 is labelled
  `reduced isolation` wherever it is offered (living spec: unavailable-L1 requirement).
- `exit` — a promise resolving exactly once with `{ code, signal, reason }`, where reason
  is one of the worker-execution exit reasons this backend can produce: `completed`
  (natural exit), `crashed` (unexpected death), `killed` (stop requested), `limit`
  (resource-limit death), `sandbox-unavailable` (no process started; `pid` undefined).
- `stop(reason?)` — whole-tree kill; idempotent; resolves when the tree is gone.

`run` at an unavailable level does **not** throw and does **not** fall back silently: it
resolves to a handle already exited with `sandbox-unavailable` and the reason in its
`exit`/`detail`. Who surfaces the offer (log line, event, CLI) is a presentation decision
for the execution task; this backend only reports honestly (settles question 6).

### Isolation levels on Linux

| Level | Mechanism | Labelled |
|---|---|---|
| L0 | `prlimit` limits on the child, own process group, cleared env; `systemd-run --user --scope` cgroup v2 limits when user-scope probing works without root; whole-group kill. Read/write paths are advisory only (no mount confinement) and the handle says so via `level`. | reduced isolation |
| L1 | bubblewrap 0.11: `--ro-bind / /`, home and `/tmp` hidden with tmpfs, `--dev /dev --proc /proc`, only `writablePaths` bound writable, `readOnlyPaths` bound read-only, `--clearenv` + spec env, `--unshare-pid --unshare-ipc --unshare-uts --unshare-cgroup-try --new-session --die-with-parent`, network namespace only when `spec.network` is false. Children inherit confinement (mount namespace). | L1 |
| L2 | Not in this task: reported `unavailable` with reason "L2 sealed runs land in a later task" (M1 scope; living spec requirement kept, implementation deferred). | — |

Where the command binary lives outside the read-only root (e.g. an nvm Node), its prefix
dir is auto-bound read-only so the command can start; guessing shell paths is not done —
callers pass absolute commands.

### Resource limits (settles archived open question 2)

Records, not magic: `spec.limits` is `{ tasksMax?, memoryMaxBytes?, cpuSeconds? }` built
by the caller. This backend never invents defaults. Enforcement, in order:

1. `systemd-run --user --scope -p TasksMax=… -p MemoryMax=… -p MemorySwapMax=0` when
   `systemd-run` probes usable (no root needed on this host; probed once, cached).
2. `prlimit --nproc=… --rss=… --cpu=…` wrapping the child — `setrlimit`-equivalent for a
   spawned child; Node has no spawn-time rlimit option.
3. Otherwise limits are reported in `handle.detail` as unenforced — never silently dropped.

An exit killed by a limit reports reason `limit`. cgroup-group kills are reported as
`killed`. (Question 2's *defaults* belong to config/ADR-031; this change settles only that
limits are caller-supplied records, applied when available, reported otherwise.)

### Level detection (`levels()`)

Honest probes, cached per backend instance, injectable for tests:

- L1: `bwrap` found at an absolute system path (`/usr/bin/bwrap`, …) **and** a trial
  `bwrap --ro-bind / / --proc /proc --dev /dev true` (the gate's profile reduced to a
  liveness check) exits 0. Otherwise `available:false` with the reason (missing binary,
  trial failed, blocked user namespaces).
- L0: always available on Linux. Labelled `reduced isolation` when L1 is reported
  unavailable (living spec), and always returned with `label: 'L0 (reduced isolation)'`.
- `levels()` lists L0, L1, L2 in order; unavailable entries carry `reason`.
- Windows/macOS: every level `unavailable` with a platform reason in this task. macOS
  Seatbelt and Windows job objects/WSL2 are later tasks (ADR-023 Tier 2/3).

### Stop and kill

- L0: the child is spawned `detached:true` (own process group); `stop()` signals
  `-pid` (whole group) SIGTERM, then SIGKILL after a grace period if still alive.
  Idempotent: a second `stop()` is a no-op; stopping an exited handle resolves.
- L1: `stop()` signals the bwrap process group the same way; `--die-with-parent` covers
  a dead launcher. cgroup scope processes get the same group kill.
- `stop()` never touches the checkout or checkpoints (living spec: stop kills tree only).

### Platform differences

| Platform | This task |
|---|---|
| Linux (Tier 1) | L0 + L1 real; L2 unavailable with reason. |
| macOS (Tier 1) | All levels unavailable with reason; Seatbelt is a later task. Settles archived question 1's interim: macOS reports unavailable rather than a kill-only L0. |
| Windows (Tier 2) | All levels unavailable with reason; reduced-isolation L0/job objects and WSL2 are M6. |

No other module spawns processes for M1-05 (living spec: "All processes start only
through SandboxBackend"); this module is the only spawner in its folder, and the boundary
check enforces imports stay behind `index.ts`.

## Risks / Trade-offs

- [Toolchains outside `/usr` (nvm Node, `~/.local/bin`)] → prefix dirs of the command are
  auto-bound read-only at L1; if the command still cannot start, the exit reason is
  `crashed` with the bwrap stderr in `detail`, never a silent L0 fallback.
- [`systemd-run --user` absent or root-hungry on another host] → probed; falls back to
  `prlimit`; if both are absent the limit is reported unenforced in `detail`.
- [User namespaces blocked (AppArmor policies vary, ADR-022)] → trial probe reports the
  reason; L0 offered under its label; never a false L1.
- [L0 has no mount confinement] → paths in `spec` are advisory at L0; the label says
  `reduced isolation`; callers that need confinement must request L1.

## Open questions settled by this change

1. (Archived Q1) macOS limits: interim answer — macOS reports every level unavailable in
   this task; Seatbelt + its limit mechanism are a later task. A `setrlimit`-style macOS
   Limiter may still be added then; nothing here precludes it.
2. (Archived Q2) Limit values: limits are caller-supplied `spec.limits` records; this
   backend applies them (systemd scope, else `prlimit`) or reports them unenforced.
   Config defaults (ADR-031) are out of scope.
3. (Archived Q6) `sandbox-unavailable` executor identity: the backend reports it on the
   handle (`exit.reason`, `detail`); surfacing (event/CLI) is the execution task's choice.

## Architect review corrections (2026-12-09)

- **Command binding.** L1 binds only the command file, not its folder. Binding a command that sits directly in the home folder would re-expose the hidden home.
- **Hidden `/run/user`.** L1 mounts a tmpfs over `/run/user`. The session D-Bus and systemd user-manager sockets were reachable inside the sandbox (verified), and a worker could have used them to start processes outside it.
- **Limits.**
  - L1 applies limits through a `systemd-run --user --scope` wrapper. Only the wrapper receives `XDG_RUNTIME_DIR`; bwrap `--clearenv` strips it for the worker.
  - L0 uses prlimit only, so the worker's environment stays exactly the given map.
- **Known limit.** With the network allowed (L1 default), abstract Unix sockets on the host remain reachable. Hiding them needs `--unshare-net`, which L1 does not use. Recorded for the M3 sandbox hardening review.
