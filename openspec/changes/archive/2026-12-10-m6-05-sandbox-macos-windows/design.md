# Design: M6-05 macOS and Windows sandbox backends and OS CI

## Context

See proposal.md. Authority: `openspec/specs/worker-sandbox/spec.md`
(requirements: L0 always available; L1 confined where available including
Seatbelt; Windows L0 only labelled reduced isolation; unavailable L1
reported, never silent; doctor reports levels with reasons; all processes
through `SandboxBackend`), ADR-022 (isolation levels, Seatbelt deny-by-default,
Windows job objects, L0 process-group kill on Linux/macOS), ADR-023 (tiers,
unsupported refusal, CI-verified claims), and the archived
`worker-execution-sandbox` design open question 1 (macOS limits: kill-only
until a later decision). The M1-05 backend (`packages/devweft/src/sandbox/index.ts`)
already implements Linux L0/L1 with injected `platform`, `which`, `bwrapTrial`,
`systemdScope` and `prlimitAvailable` seams; this change extends the same
seams and never weakens Linux.

## Goals / Non-Goals

**Goals:** macOS L0 + Seatbelt L1, Windows L0-only reduced isolation,
unsupported-version refusal, doctor tier/level/prerequisite lines, and a
`sandbox-os` CI job proving the claims on real hosted runners. Every
platform branch unit-testable on Linux; the generated Seatbelt profile
unit-tested as text.

**Non-Goals:** L2 sealed on any OS; native Job Object FFI; WSL2 launch
mechanics; macOS limit enforcement; egress allowlists; per-adapter matrix.

## Decisions

### Platform matrix

| Platform | L0 | L1 | L2 |
|---|---|---|---|
| Linux (Tier 1) | Unchanged (M1-05) | Unchanged bubblewrap | Unavailable, reason names later task |
| macOS (Tier 1) | Cleared env, own process group, whole-group kill; limits reported unenforced | Seatbelt via `/usr/bin/sandbox-exec` (probed) | Unavailable, same reason |
| Windows (Tier 2) | Cleared env, labelled reduced isolation; whole-tree kill via `taskkill /T`; limits reported unenforced | Unavailable: native Windows offers L0 only; opt-in WSL2 is future work | Unavailable, same reason |

Unsupported per ADR-023 (Windows below 10, macOS below 13.5, 32-bit/legacy
arch) reports every level unavailable with the platform reason and starts
no process. The sandbox module mirrors the ADR-023 gate itself (with
injectable `release`/`arch`, defaulting to `os.release()`/`os.arch()`)
because `platform/index.ts` does not export its gate and `platform/**` is
outside this task's files; the two implementations must agree, and a test
pins the sandbox's verdicts against the platform doctor's refusal for the
same inputs via `Platform.doctor()`.

### macOS L0

Identical shape to Linux L0: `spawn(command, args, { detached: true, env: spec.env })`
(own process group), whole-group SIGTERM then SIGKILL after the existing
grace period, second `stop()` a no-op. No `systemd-run`/`prlimit` exists on
macOS, so caller limits are reported unenforced in `handle.detail` (settles
archived open question 1's interim answer: kill-only, honestly labelled, no
setrlimit layer in this task). Writable/read-only paths are advisory at L0,
as on Linux.

### macOS L1 — Seatbelt profile

`/usr/bin/sandbox-exec -p <profile> <command> [args...]`, spawned detached
with `env: spec.env` (the profile, not spawn options, does confinement;
the environment is still cleared to the spec map at spawn). The binary is
resolved only at the absolute system path `/usr/bin/sandbox-exec` (never
PATH lookup, mirroring the bwrap rule); `levels()` probes existence plus a
trial run (`sandbox-exec -p '(version 1) (allow default)' /usr/bin/true`,
injected as `seatbeltTrial` for tests). Missing binary or failed trial →
L1 unavailable with the reason; L0 is offered under its reduced-isolation
label; a run at L1 exits `sandbox-unavailable` and starts no process.

Generated profile (SBPL), deny-by-default:

```
(version 1)
(deny default)
(allow file-read*)                       ; read-only root made visible
(allow file-read* (subpath "<ro>")) ... ; each readOnlyPath
(allow file-write* (subpath "<w>")) ... ; each writablePath only
(allow process-exec (subpath "/bin") (subpath "/usr/bin") ...) ; exec of system binaries
(allow process-fork)
(allow sysctl-read (sysctl-prefix "hw."))  ; Node/libc startup probes
(allow mach-lookup) ... system services Node needs
(allow network*)                          ; only when spec.network !== false
```

Exact system allowances are settled against the real macOS CI runner: the
profile starts minimal-but-working for `/bin/true`, `/bin/sh`, `node` and
`env` probes, and tests assert the load-bearing lines (deny default first,
writes only under listed writable paths, no network line unless allowed,
no write allowance for read-only paths or home). Paths are SBPL-escaped
(backslash and quote) so a checkout path cannot break out of its literal.
The profile string is built by a pure exported function
(`seatbeltProfile(spec)`) so it is unit-testable as text on Linux.
Children inherit Seatbelt confinement (the policy attaches to the process
tree), matching the Linux scenario. Die-with-parent: Seatbelt has no
direct equivalent; `stop()` kills the whole process group (sandbox-exec is
spawned detached), and a `sandbox-exec` child dies with its group — the
real-OS test asserts group kill; parent-death on macOS is recorded as a
deferral (see tasks) rather than claimed.

### Windows L0

`spawn(command, args, { env: spec.env, stdio pipes })` — no `detached`
process group exists on Windows. Whole-tree kill runs
`taskkill /PID <pid> /T /F` (force) through `node:child_process` only,
injected as `treeKill` for tests; Node's own `child.kill()` is the
fallback when `taskkill` is absent or fails. This satisfies the task's
"a Job Object or `taskkill /T` … via node:child_process only" option
without native FFI or packages. Limits are reported unenforced. L1/L2 are
unavailable with reasons naming native-Windows L0-only (ADR-022) and the
opt-in WSL2 future path. The L0 label is `L0 (reduced isolation)`.

### Unsupported refusal

`createSandboxBackend` gains injectable `release` (default `os.release()`)
and `arch` (default `os.arch()`). `levels()` checks the ADR-023 gate
before any probe, for every platform: Windows major `< 10`, Darwin below
13.5 (kernel major `< 22`, or 22 with minor `< 6` — the exact rule in
`platform/doctor.ts`), and 32-bit/legacy arch (`ia32`, `arm`, `ppc64`,
`s390`, `s390x`). Refusal text names the platform, arch and release.
`doctor` already refuses unsupported platforms before calling the sandbox
(ADR-023 scenario), so this is defence in depth with identical verdicts.

### Doctor lines (sandbox lines only)

`runDoctor` already prints `Sandbox levels:` from `backend.levels()`. This
change adds, in the text report only: a tier line (`Tier 1 (Linux/macOS)`,
`Tier 2 (Windows, reduced isolation)` per ADR-023, computed from
`process.platform`/`os.release()`), and — when a level is unavailable for a
missing prerequisite — the prerequisite is already named in that level's
reason (`bwrap`, `sandbox-exec`, `taskkill`); doctor additionally prints a
`Sandbox prerequisites:` line naming the binary each platform needs
(`bwrap`+`systemd-run`/`prlimit` on Linux, `sandbox-exec` on macOS,
`taskkill` on Windows). JSON output gains `platformTier` alongside the
existing `sandboxLevels`; existing fields are unchanged. Unsupported
platforms keep the existing refusal path and exit 1.

### CI job `sandbox-os`

New job in `.github/workflows/ci.yml`, matrix `os: [macos-latest,
windows-latest]`, `fail-fast: false`, steps: checkout + setup-node pinned
by the SHAs already in the file, `npm ci`, then the sandbox suite. The
task's literal command `node --test packages/devweft/src/sandbox/` does
not work on Node 24 (a trailing-slash directory is treated as a module,
`ERR_MODULE_NOT_FOUND`); the job therefore runs the equivalent quoted
glob `node --test "packages/devweft/src/sandbox/*.test.ts"`, which runs
exactly the sandbox tests and was verified green locally. Recorded as a
deviation in tasks.md for the architect.

### Test strategy

- Injected-platform unit tests (run anywhere): macOS levels (L0 available,
  L1 probed via injected `which`/`seatbeltTrial`, L2 unavailable), Windows
  levels (L0 only, reduced-isolation label, L1/L2 reasons), unsupported
  refusals (injected release/arch), Seatbelt profile text (deny default,
  writes only under writable paths, read-only paths never writable,
  network line present only when allowed, path escaping), Windows
  `treeKill` argv via injected runner, unenforced-limits detail on
  macOS/Windows, unavailable-level handles start no process.
- Real-OS tests guarded by `process.platform` with skip reasons: macOS L0
  env clearing + group kill, Seatbelt confinement (write inside writable
  path succeeds, write outside refused, network per spec), trial-probe
  agreement; Windows L0 env clearing + `taskkill /T` tree kill.
- The M1-05 test "`win32` and `darwin` report every level unavailable" is
  replaced by the new per-platform expectations (its interim behaviour is
  exactly what this change removes).
- Scenario coverage: every macOS/Windows scenario in the living spec maps
  to a named test below or an explicit deferral note in tasks.md
  (parent-death on macOS; WSL2 availability — reported, not launched;
  enforced limits off Linux — reported unenforced).

## Risks / Trade-offs

- [Seatbelt profile too tight/loose on real macOS] → deny-default plus
  minimal allowances; CI on `macos-latest` is the evidence; profile-text
  unit tests pin the security-relevant lines so loosening is visible in
  review.
- [`sandbox-exec` is deprecated by Apple] → still shipped and functional;
  ADR-022 chooses Seatbelt. If Apple removes it, `levels()` reports L1
  unavailable with the reason — honest degradation, never a false L1.
- [`taskkill /T` misses detached grandchildren] → documented limit of the
  chosen mechanism; Node fallback kill still runs; CI proves the
  spawned-tree case.
- [Sandbox gate duplicated from platform doctor] → pinned by a test
  comparing verdicts; single-sourcing belongs to a platform task (outside
  this task's files).

## Open questions settled by this change

1. (Archived Q1) macOS limits: kill-only at L0/L1 in this task; limits
   reported unenforced in `handle.detail`, never silent. No setrlimit
   layer.
2. Windows whole-tree kill without packages: `taskkill /PID <pid> /T /F`
   via `node:child_process` (injected `treeKill`), Node kill as fallback.
3. macOS die-with-parent: no Seatbelt equivalent claimed; process-group
   kill via `stop()` is the contract, parent-death deferred to evidence
   on the CI runner.
4. `doctor` tier naming: Tier 1 = Linux + macOS, Tier 2 = native Windows
   (ADR-023 table); printed from the host platform, JSON `platformTier`.

## Architect review (2026-12-10)

Reviewed the diff. Windows: L0 only, labelled reduced isolation, tree kill through `taskkill /PID <pid> /T /F` with arguments as an array; unsupported versions refused. macOS: L0 kill-only (limits reported unenforced, never silent), L1 through `/usr/bin/sandbox-exec` (absolute path) with a generated deny-default profile; paths escaped for SBPL strings. The first review found three profile defects: writable paths not readable, the sandboxed command itself not executable, and unrestricted signals. Corrected: writable paths are readable, `process-exec*` is limited to system subpaths and listed paths, and signals are limited to `same-sandbox`. Network follows the spec (allowed unless `network: false`), matching Linux and ADR-022. Real-macOS tests (worktree read/write, outside write refused, non-listed read refused, `network:false` connect refused) run in the `sandbox-os` job on macos-latest and windows-latest. Merged docs/foundation: kept both the `sea` and `sandbox-os` CI jobs. Reran: lint clean; `tsc` 0 errors; `npm run check` (CI=true) 1482 pass / 0 fail / 14 skipped; `openspec validate --strict` valid.
