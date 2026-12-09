# Design: Configuration, platform and logging

## Context

This change fixes, in one place, the three contracts every other Point 3 module consumes: settings (`Config`, ADR-031), per-OS folders and `doctor` (`Platform`, ADR-032, ADR-023), and local logs with the shared redactor (`Log`, ADR-033), under the no-telemetry rule (ADR-035). See proposal.md for motivation; the delta specs in `specs/configuration/`, `specs/platform/` and `specs/logging/` state the required behaviour. This design records how the behaviour is to be built in M1 and where the accepted decisions leave mechanics open. Per TECHNICAL-ARCHITECTURE.md §2/§3/§6, `Config`, `Platform` and `Log` are DevWeft-owned ports in the future `packages/devweft` workspace (ADR-029), with no new dependency. This change writes no `events` rows; that capability (`task-lifecycle`) is consumed, not produced here.

## Goals / Non-Goals

**Goals:**

- One authoritative resolution path for settings, one for paths, one redactor for all sinks — so a fix or a rule change lands in exactly one module.
- Mechanical tighten-only enforcement: the schema declares the wider direction per trust setting, so widening detection needs no per-project judgement.
- Deterministic, model-free testability: every scenario in the delta specs can be exercised with fixture files, fake environments and a fake clock, on all three operating systems.

**Non-Goals:**

- Implementation. M0 is documentation only; code lands in a later M1 change.
- Keychain access method (ADR-021, still open), remote-access settings (ADR-027), web/TUI screens, and any `events` writing (see proposal.md Out of scope).
- Migrating an existing installation between roots; setting `DEVWEFT_HOME` and moving folders is the documented path, no automatic migration before 1.0 (ADR-032).

## Shared contracts

Owned here. Other changes consume them by name and must not redefine them:

- `Config.get(key) -> value`: the effective value after precedence and the tighten-only rule. `Config.explain(key) -> { value, source: default|user|project, ignoredWidening? }`.
- `Platform.paths() -> { config, data, logs, cache }`. `Platform.registerDoctorCheck({ id, run() -> { status: ok|warn|fail, detail } })` lets any module add `doctor` checks.
- `redact(text) -> text`. It is pure given the registered secrets. `registerSecret(value)` adds an exact-match secret. Built-in token shapes are listed in ADR-033. Every write to disk, evidence or client stream passes through it.
- `log(level, module, msg, fields?)` writes one JSON-lines record after redaction.

## Decisions

### D1. Resolution order and layering (ADR-031)

Built-in defaults, then the user file, then the project file, then one-invocation flags. `Config.get` returns the effective value; `Config.explain` additionally returns the source layer and, for a widening project value, `ignoredWidening`. Project settings are read from the repository root of the project being worked on, so one project's file can never affect another (EXECUTION scenario 5); restart stability follows from resolving the same roots from the same environment (EXECUTION scenario 9).

Alternatives considered: resolving at each call site from raw files (rejected — duplicates precedence and tighten-only logic and invites drift, the exact failure this change exists to prevent).

### D2. Tighten-only is schema-driven and mechanical (ADR-031)

The published JSON Schema declares, per trust setting, which direction is wider: runner and egress sets widen by growing, budgets widen by increasing, approval modes widen by tier order. A project value wider than the effective user-layer value is ignored, reported via `ignoredWidening`, and becomes effective only when a local approval exists in the main store bound to the project and to a hash of the widening values; any change to those values changes the hash and asks again. Cloning a repository therefore grants no more than the user's own settings allow.

Alternatives considered: per-check hand-written comparisons in code (rejected — new trust settings would silently lack a rule; the ADR requires the direction to be declared in the schema so the check stays mechanical). Storing approvals in a config file (rejected — ADR-031 places the approval in the main store, outside the repository).

### D3. Secrets never enter config; validation fails closed (ADR-031, ADR-027)

The schema rejects secret, token, remote-access, pairing and runtime-state keys everywhere; unknown keys and invalid values are errors naming the file and key path, never silently dropped. `devweft config get|set|unset [--project]` and the web UI write through the same validate-before-write path, so a rejected write leaves the target file byte-identical.

Alternatives considered: warn-and-continue on unknown keys (rejected — ADR-031 says errors, never silently ignored; a typo such as `budget_celing` must not quietly fall back to a default).

### D4. One `Platform.paths()` resolution, per-OS defaults, one-folder override (ADR-032, ADR-023)

| Kind | Linux | macOS | Windows |
|---|---|---|---|
| `<config>` | `$XDG_CONFIG_HOME/devweft` else `~/.config/devweft` | `~/Library/Application Support/DevWeft/Config` | `%LOCALAPPDATA%\DevWeft\Config` |
| `<data>` | `$XDG_DATA_HOME/devweft` else `~/.local/share/devweft` | `~/Library/Application Support/DevWeft/Data` | `%LOCALAPPDATA%\DevWeft\Data` |
| `<logs>` | `$XDG_STATE_HOME/devweft/logs` else `~/.local/state/devweft/logs` | `~/Library/Logs/DevWeft` | `%LOCALAPPDATA%\DevWeft\Logs` |
| `<cache>` | `$XDG_CACHE_HOME/devweft` else `~/.cache/devweft` | `~/Library/Caches/DevWeft` | `%LOCALAPPDATA%\DevWeft\Cache` |

`DEVWEFT_HOME`, or `--home <dir>` for one invocation, overrides all four to `<home>/{config,data,logs,cache}` and wins over XDG values. XDG variables are honoured only when absolute, per the XDG Base Directory spec; relative values are ignored and the home-relative default applies. No caller constructs these paths directly.

Alternatives considered: one `~/.devweft` everywhere (rejected in ADR-032 — backups would include disposable caches and checkouts, and platform conventions would be ignored).

### D5. User-only folders; cache is disposable; the token stays tighter (ADR-032, ADR-018)

The four roots are created 0700 on Linux/macOS and with an owner-only ACL on Windows. The bearer-token file inside `<config>` stays 0600 / owner-only per ADR-018 — the folder mode is not a substitute for the file mode. Everything under `<cache>` is rebuildable on demand (catalogue snapshot, browser binaries) and may be deleted at any time; nothing irreplaceable is written there.

Alternatives considered: relying on the OS default home-folder permissions (rejected — shared or group-readable home directories exist, notably on student machines targeted by DW-002).

### D6. `doctor` is a registry, not a hard-coded list (ADR-023, ADR-032, ADR-035)

`devweft doctor` prints the four resolved paths, runs every check registered via `Platform.registerDoctorCheck({ id, run() })`, reports each as `ok|warn|fail` with detail, warns when `<data>` or a repository sits on a WSL2 `/mnt/<drive>` mount (slow) or on a network filesystem (SQLite WAL unsafe), refuses unsupported platforms per ADR-023 tiers with a clear message, and lists every outbound destination DevWeft is configured to contact. `doctor` is read-only with respect to settings and files. The outbound list is assembled from registrations made by the modules that own those destinations (providers, catalogue refresh, browser, git remotes, manual update check), so the list cannot drift from configuration.

Alternatives considered: `doctor` hard-coding each subsystem's checks (rejected — every new module would need a `doctor` edit, and the outbound list would silently miss destinations added elsewhere).

### D7. Own JSON-lines writer; no logger dependency (ADR-033)

One JSON object per line in `<logs>/devweft.log` (controller) and `<logs>/tasks/<task>/<attempt>.log` (worker stdout/stderr wrapped with `ts` and `stream`), behind a small `Log` port so a later switch to `pino` changes one module. Default level `info`; `debug|info|warn|error`. Rotation is by size at 10 MB keeping 5 files for the controller log; retention deletes controller files older than 14 days and worker logs at 30 days or on task archive, whichever is first; both retentions are user-configurable via ADR-031 config.

Alternatives considered: `pino` now (rejected in ADR-033 — dependency and transport setup not needed at this volume) and plain-text logs (rejected — harder to filter, redaction cannot rely on fields).

### D8. One redactor, applied at the sink boundary, fail-closed for content and fail-open for tasks (ADR-033, DW-023)

`redact(text)` is pure given the registered secrets and replaces (a) every exact secret DevWeft holds (keychain entries, bearer and session tokens) registered via `registerSecret(value)`, and (b) the built-in ADR-033 token shapes — `sk-…`, `ghp_…`, `github_pat_…`, `xox…`, `AKIA…`, `Authorization: Bearer …`, private-key blocks — with `[REDACTED:<kind>]`. It runs before anything reaches disk, evidence storage, or a client stream (SSE/UI), including structured field values and field names, and inside `doctor --bundle` output. Redaction is best effort for unknown secret shapes (ADR-033 consequence); it is not a guarantee against secrets in formats nobody listed.

Logging itself is append-only and best effort: a disk or permission failure never stops or fails a task, and is surfaced once through `doctor`. This asymmetry is deliberate — a leaked secret is a privacy failure, a lost log line is only a diagnostic gap.

Alternatives considered: redacting only at log-write time (rejected — evidence and streams would leak the same bytes through a different door); failing the task on a logging error (rejected in ADR-033 — diagnosis must never block the work it diagnoses).

### D9. Logs stay local; the bundle is explicit, listed first, redacted (ADR-033, ADR-035)

`devweft logs [-f] [--task <id>]` reads local files only. `devweft doctor --bundle` writes a redacted support archive only when the user passes the flag, lists its contents before writing, and never uploads anything itself; the user attaches it to a GitHub issue after reviewing it. No usage statistics, crash reports or identifiers are sent anywhere, there is no telemetry SDK, update checks are manual (`devweft update --check`), and no destination is contacted that the user did not configure or request.

Alternatives considered: opt-in anonymous telemetry (rejected in ADR-035 for now — needs a collector, privacy policy and hosting; any future telemetry needs a new ADR).

### D10. Platform differences that change behaviour (ADR-023)

- **Paths:** Linux honours absolute XDG variables; macOS uses `Library` locations; Windows uses `%LOCALAPPDATA%`. `DEVWEFT_HOME`/`--home` behave identically everywhere.
- **Permissions:** mode 0700/0600 on Linux and macOS; owner-only ACLs on Windows (folder creation and the token file).
- **Warnings:** the WSL2 `/mnt/<drive>` warning only applies on Linux under WSL2; the network-filesystem warning (SQLite WAL unsafe) applies on all three.
- **Support tiers:** unsupported platforms (32-bit, armv7, Windows <10, macOS <13.5, per ADR-023) are refused by `doctor` with a clear message instead of being reported as healthy.

## Risks / Trade-offs

- [Unknown secret shapes leak into logs/evidence] → Exact-match registered secrets and the ADR-033 shape list cover known formats; unknown shapes remain possible (accepted consequence in ADR-033). The shared redactor means one fix covers every sink.
- [A silently too-permissive default in the schema's wider-direction declaration] → Trust settings must declare a wider direction or they get no tighten-only protection; the schema review checklist in the M1 change must enumerate every trust setting class (runners, egress, budgets, approvals).
- [Network-filesystem or WSL2 detection misses a layout] → `doctor` warnings are advisory; a missed warning degrades performance/safety guidance but does not corrupt data by itself. Detection mechanics are an open question below.
- [Windows ACL APIs without a dependency are awkward in Node] → If no dependency-free owner-only ACL mechanism proves sufficient at M1, escalate for a reviewed dependency (ADR-028) rather than silently creating group-readable folders.
- [`doctor` outbound list drifts from real configuration] → Destinations are listed from the owning modules' registrations, not from a hand-maintained list; the M1 tests assert equality between configured endpoints and the listed set.

## Migration Plan

Not applicable to this change: M0 is documentation only, there is no shipped installation to migrate, and implementation is a later M1 change. For that future change, rollback is per-module (each of `Config`, `Platform`, `Log` sits behind its port) and path changes need a one-time manual move step documented in ADR-032; no automatic migration before 1.0.

## Open Questions

These do not change the delta specs, but the M1 implementation change must settle them; none contradicts an accepted ADR — where an ADR is silent, the question is recorded rather than decided here.

1. **Widening-approval storage shape (ADR-031):** the approval lives in the main store bound to project + hash of widening values, but the table/row shape is not fixed by ADR-031 or by the `task-lifecycle` spec. M1 must define it without writing `events` rows owned by another capability. Relatedly, the approval *flow* (which command or screen records it, and how the user sees pending widenings) is not specified here.
2. **Trust-setting inventory (ADR-031):** the catalogue of trust settings and their wider directions (runners, egress allowlist, budgets incl. per-account spend policy, approval tiers) must be enumerated in the published schema at M1; until then, "tighter" for a setting not yet listed is undefined.
3. **Redaction kind labels (ADR-033):** ADR-033 fixes the `[REDACTED:<kind>]` form but not the kind vocabulary. M1 should fix the set (e.g. per-shape kinds plus `secret`) so tests and users see stable labels.
4. **Registered-secret source (ADR-021/ADR-033):** `registerSecret` needs the list of secret values DevWeft holds, but the keychain access method is still open (proposal Out of scope). The redactor contract is deliberately independent of that choice; M1 wires whichever `SecretStore` lands.
5. **Network-filesystem and WSL2 detection without a dependency (ADR-032):** no dependency-free, cross-platform detection method is specified. M1 must pick per-OS checks (mount-type inspection on Linux/macOS, drive-type on Windows) or escalate.
6. **Windows owner-only ACL mechanism (ADR-032):** Node has no built-in ACL API. Whether a dependency-free mechanism (e.g. invoking a platform tool) is acceptable, or a reviewed dependency is needed (ADR-028), is open.
7. **Support-bundle destination and format (ADR-033):** ADR-033 requires listing contents first and writing only on request, but does not fix the archive path, name or format. M1 must choose (local file under `<data>` or the working directory) and keep it upload-free.
8. **Logging-failure reporting persistence (ADR-033):** "reported once through doctor" — whether the once-flag is in-memory or persisted (so a restart does not re-report, or does) is unspecified. M1 must choose; persisting needs a store slot outside config files.
9. **`DEVWEFT_HOME` relative values (ADR-032):** ADR-032 pins the absolute-only rule to XDG variables; whether a relative `DEVWEFT_HOME`/`--home` value is honoured relative to the working directory, resolved, or ignored is unstated. The delta spec only requires behaviour for an absolute directory.
10. **Outbound-destination registrations (ADR-035):** which modules register which destinations (live model listing, catalogue refresh, git remotes, browser binaries download, manual update check) is enumerated by those modules' own specs, not here; completeness of the `doctor` list depends on those registrations existing.
11. **Schema identifier (ADR-031):** both files declare `"$schema"`, but the published URI string (and its versioning when the schema changes) is not fixed. M1 must choose a stable identifier; editor autocompletion depends on it.
