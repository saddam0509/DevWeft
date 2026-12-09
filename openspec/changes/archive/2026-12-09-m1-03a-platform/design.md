# Design: M1-03a Platform module

## Context

Implements the living `platform` spec (`openspec/specs/platform/spec.md`, ADR-032/ADR-035/ADR-023) as the `platform` module of `packages/devweft` (ADR-029). The archived `2026-12-09-config-platform-logging` design fixed the shared contracts — `Platform.paths() -> { config, data, logs, cache }` and `Platform.registerDoctorCheck({ id, run() -> { status: ok|warn|fail, detail } })` — and left open questions Q5 (network-filesystem/WSL2 detection), Q6 (Windows ACL mechanism), Q9 (relative `DEVWEFT_HOME`) and Q10 (outbound-destination registrations). This design settles those four for the platform module. Task M1-03a, GitHub #19.

## Goals / Non-Goals

**Goals:**

- One pure resolution function for the four roots, per OS, driven only by injected platform/env/home values, so Linux CI tests macOS and Windows layouts exactly.
- `ensureRoots` creating user-only folders on POSIX; cache always recreatable.
- A doctor registry and report (`paths`, `warnings`, `checks`, `outboundDestinations`, support gate) that M1-11 renders without re-implementing logic.
- Explicit, honest handling of what cannot be done dependency-free (Windows ACLs, macOS/Windows network-FS detection) instead of silent defaults.

**Non-Goals:**

- The `devweft doctor` CLI command, rendering, exit codes, and `--home` flag parsing (M1-11).
- Any network check or call; no telemetry (ADR-035).
- Migrating an existing installation between roots (ADR-032: set `DEVWEFT_HOME`, move folders).

## Shared contracts (owned here)

Module port is `packages/devweft/src/platform/index.ts` (ADR-029). Other modules import only that file.

- `Platform.paths(input?) -> { config, data, logs, cache }` (`DataRoots`). `input` may inject `platform`, `env`, `homeDir`, `home` (the `--home` value for one invocation) and `cwd`; omitted values default to `os.platform()`, `process.env`, `os.homedir()`, `process.cwd()`.
- `Platform.ensureRoots(roots) -> void`: creates the four root folders (POSIX mode 0700), idempotent.
- `Platform.registerDoctorCheck({ id, run() }) -> unregister`: `run()` returns `{ status: 'ok'|'warn'|'fail', detail }`. Duplicate ids throw.
- `Platform.registerOutboundDestination(destination) -> unregister`: registers one configured outbound destination.
- `Platform.doctor(input?) -> DoctorReport`: `{ supported, refusal?, paths, warnings, checks, outboundDestinations }`, read-only (creates/modifies nothing).

## Decisions

### D1. Resolution is a pure function of injected inputs (ADR-032, ADR-023)

| Kind | Linux | macOS | Windows |
|---|---|---|---|
| `<config>` | `$XDG_CONFIG_HOME/devweft` else `~/.config/devweft` | `~/Library/Application Support/DevWeft/Config` | `%LOCALAPPDATA%\DevWeft\Config` else `~/AppData/Local/DevWeft\Config` |
| `<data>` | `$XDG_DATA_HOME/devweft` else `~/.local/share/devweft` | `~/Library/Application Support/DevWeft/Data` | `%LOCALAPPDATA%\DevWeft\Data` |
| `<logs>` | `$XDG_STATE_HOME/devweft/logs` else `~/.local/state/devweft/logs` | `~/Library/Logs/DevWeft` | `%LOCALAPPDATA%\DevWeft\Logs` |
| `<cache>` | `$XDG_CACHE_HOME/devweft` else `~/.cache/devweft` | `~/Library/Caches/DevWeft` | `%LOCALAPPDATA%\DevWeft\Cache` |

- Path joining is platform-aware (`node:path` `win32` when the injected platform is `win32`, `posix` otherwise), so Windows layouts are computed correctly on a Linux test host.
- Overrides in order: explicit `home` input (the `--home` value M1-11 passes) wins over `DEVWEFT_HOME`, which wins over native roots (including XDG). All four roots become `<home>/{config,data,logs,cache}`.
- Any other platform string follows the Linux/XDG rules; `doctor()` separately flags support (D4). No caller constructs these paths (living spec).
- Resolution never reads the host OS beyond the defaults above and never mutates its input; identical inputs give identical roots (restart scenario, EXECUTION 9).

Alternatives considered: reading `process.env`/`os.platform()` directly inside resolution (rejected — macOS/Windows layouts could not be tested on Linux CI), and a platform library such as `env-paths` (rejected — ADR-032 requires no dependency).

### D2. Absolute-only and empty override values (settles Q9; ADR-032)

- XDG variables are honoured only when absolute (XDG spec); relative values are ignored per-root and the home-relative default applies.
- **`DEVWEFT_HOME` follows the same rule: a relative value is ignored and native roots are used.** Rationale: cwd-relative roots would break restart determinism (same env, different working directory → different roots) and surprise users. Empty-string values (`DEVWEFT_HOME=''`, XDG `''`) are treated as unset everywhere.
- Symmetrically, a relative `%LOCALAPPDATA%` is ignored in favour of `<homeDir>\AppData\Local`.
- A relative explicit `home` input (already parsed by the future CLI) is resolved against the injected `cwd`; the platform module itself never silently anchors to the real cwd when `cwd` is injected.

### D3. Folder creation: 0700 on POSIX; Windows ACL deferred (settles Q6; ADR-032)

- `ensureRoots` creates each root with `mkdirSync(..., { recursive: true, mode: 0o700 })` on POSIX. It is idempotent and does not chmod pre-existing folders (creation-time guarantee; silently tightening existing folders we do not own is out of scope — `doctor` must stay read-only and this function is the only writer).
- Deleting `<cache>` loses nothing irreplaceable: the next `ensureRoots` recreates it empty; config/data/logs are untouched. Rebuilding cached artefacts (catalogue snapshot etc.) is the owning module's job on demand.
- **Windows:** Node has no ACL API and no dependency is approved (ADR-028). In M1-03a `ensureRoots` creates the folders with OS-default (inherited) ACLs on win32. Enforcing an owner-only ACL needs either invoking `icacls.exe` (a platform tool — needs security review) or a reviewed dependency, and verification needs a Windows host. This is recorded here rather than silently claimed: the living-spec scenario "Windows roots get an owner-only ACL" is **deferred** until that mechanism is chosen and verified (owner item for the architect; see Risks).

Alternatives considered: invoking `icacls` unverified from Linux CI (rejected — untestable here and a security-sensitive command to get wrong), relying on profile inheritance without recording it (rejected — silent divergence from ADR-032).

### D4. Support gate in `doctor()` (ADR-023)

`doctor()` first evaluates support from injected `platform`/`arch`/`release` (defaults `os.platform()`/`os.arch()`/`os.release()`):

- Unsupported: 32-bit arches (`ia32`, `arm`), `ppc64`, `s390`/`s390x`; Windows release major `< 10`; macOS (Darwin) major `< 22`, or major `22` with minor `< 6` (macOS < 13.5, approximate kernel mapping).
- Unknown/empty release means "not proven unsupported" — never refused on missing data.
- When unsupported, the report has `supported: false`, a `refusal` message naming the platform/arch, resolved `paths` (still useful), and **no checks run and no destinations listed** — never reported as passing (living spec).

### D5. Doctor registry semantics (ADR-023, ADR-032; settles the report shape)

- `registerDoctorCheck({ id, run })` throws on an empty id, a non-function `run`, or a duplicate id (wiring bugs fail fast at startup, not silently at doctor time). It returns an unregister function.
- Checks are synchronous: platform checks are local and sync; an async check can be added later without changing the report type.
- In the report, checks are sorted by id (deterministic regardless of module load order) and carry `{ id, status, detail }` with `detail` always a string.
- A check whose `run()` throws is reported as `fail` with the error message as detail; `doctor()` itself never throws because of a check, and remaining checks still run.
- `doctor()` is read-only: it creates no folders and modifies no file (living-spec scenario). Rendering and exit codes belong to M1-11.

### D6. Warnings: WSL2 paths and network filesystems (settles Q5; ADR-032)

- **WSL2:** on Linux, any of the four roots — or a repository path passed as `extraPaths` (M1-11 will pass repositories; the platform module does not know them) — under `/mnt/<drive>/` produces a warning naming the path. Pure path-prefix logic, exactly testable. On macOS/Windows `/mnt/...` is meaningless, so no warning.
- **Network filesystem:** a probe seam. `doctor()` accepts `isNetworkFilesystem(path)`; when omitted, the default probe on Linux parses `/proc/mounts` (longest matching mountpoint; fstypes `nfs`, `nfs4`, `cifs`, `smbfs`, `afp` count as network) and returns `false` elsewhere/unreadable. The warning names the path and states SQLite WAL is unsafe there. macOS/Windows mount-table parsing is **deferred**: no dependency-free cross-platform method exists, these warnings are advisory (a missed warning degrades guidance, it does not corrupt data — archived design risk), and guessing wrong (false warnings on healthy installs) is worse than the seam with a false default. `mountsText` is injectable for tests.

### D7. Outbound-destination registry (settles Q10; ADR-035)

- `registerOutboundDestination(destination)` returns an unregister function. Registration is set-based: registering the same destination twice lists it once. The report lists destinations sorted, exactly equal to the registered set — no more, no fewer.
- The platform module registers nothing itself. Owning modules register their destinations when they land (provider endpoints, catalogue refresh, git remotes, manual update check — each per its own spec). Until then the list is empty, which is itself the ADR-035 guarantee: no telemetry collector, no update check, nothing contacted before configuration.
- The module contains no network code at all (no `node:http`/`https`/`net` imports, no `fetch`); a source-scan test enforces this and the no-dependency requirement.

## Platform differences (ADR-023)

- **Paths:** Linux honours absolute XDG; macOS uses `Library` locations; Windows uses `%LOCALAPPDATA%` with backslash joins. `DEVWEFT_HOME`/`--home` behave identically everywhere.
- **Permissions:** mode 0700 on Linux/macOS; Windows folder ACLs are OS defaults pending the D3 mechanism.
- **Warnings:** WSL2 `/mnt` warning is Linux-only; network-FS default probe is Linux-only (`/proc/mounts`), seam available everywhere.
- **Support:** 32-bit arches refused everywhere; Windows <10 and macOS <13.5 refused (D4).

## Deferred to M1-11 (CLI-only scenarios from the living spec)

These need the `devweft doctor` command/rendering rather than the platform module; the module-level behaviour behind each is already covered by tests here:

1. "Doctor prints the resolved paths" — rendering of `report.paths`.
2. "Module-registered check appears in doctor output" — rendering of `report.checks` (registry + report covered now).
3. "Unsupported platform is refused with a clear message" — CLI exit/message from `report.supported`/`refusal` (gate covered now).
4. "--home overrides for one invocation only" — flag parsing (the `home` input wins over `DEVWEFT_HOME` and persists nothing; covered now).
5. Passing repository paths for the WSL2 warning — via `doctor({ extraPaths })` (warning logic covered now).

Also deferred beyond M1-11: Windows owner-only ACL enforcement (D3) and macOS/Windows network-filesystem detection mechanics (D6).

## Risks / Trade-offs

- [Windows folders created with inherited ACLs until D3 lands] → Recorded, not silent. Inherited profile ACLs are usually owner-scoped, but a shared parent folder could expose roots. Mitigation: architect to raise an owner item (icacls review vs dependency, ADR-028) before any Windows release claim (DW-002 honesty).
- [Network-FS detection misses layouts on macOS/Windows] → Advisory only; seam exists so a later task adds mechanics without API change.
- [Darwin kernel→macOS version mapping is approximate at the 13.5 boundary] → Fuzziness affects only the refusal edge; documented in D4.
- [Module-global registries accumulate across tests in one process] → Registration returns unregister handles; tests unregister. Duplicate-id throws catch real wiring collisions.

## Migration Plan

Not applicable: no shipped installation exists. Moving roots later means setting `DEVWEFT_HOME` and moving folders (ADR-032); no automatic migration before 1.0.

## Open Questions

Settled by this design (from the archived `config-platform-logging` design):

- **Q5 (detection without a dependency):** WSL2 by `/mnt/<drive>/` path prefix on Linux; network FS via injected probe seam, default Linux `/proc/mounts` fstype parse, macOS/Windows deferred (D6).
- **Q6 (Windows ACL):** deferred — folders created with defaults in M1-03a; mechanism (icacls vs reviewed dependency) needs review + a Windows host (D3).
- **Q9 (relative `DEVWEFT_HOME`):** ignored, like relative XDG; empty treated as unset (D2).
- **Q10 (outbound registrations):** platform provides the registry; owning modules register theirs as they land; doctor lists exactly the registered set (D7).

No other platform open questions are touched. No ADR conflict: D3 defers an ADR-032 mechanism without changing its decision, and is flagged for the architect/owner above rather than silently diverging.
