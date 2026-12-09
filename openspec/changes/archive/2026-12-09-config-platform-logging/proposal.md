# Proposal

## Why

Every other module reads settings, resolves folders and writes logs. ADR-031, ADR-032, ADR-033 and ADR-035 fixed how, but no testable functional specification exists yet. The other Point 3 changes in this batch consume three contracts defined here: `Config`, `Platform` and the redactor. They must be fixed first, in one place.

## What Changes

- **configuration:** user file `<config>/config.json` and optional project file `.devweft/config.json`, both JSON with a published `$schema`. Precedence is built-in defaults < user < project. Project files may only tighten trust settings. Widening values are ignored and reported until approved locally. The schema rejects secrets, tokens and remote-access settings. `devweft config get|set|unset [--project]` validates before writing. Errors name the file and key path.
- **platform:** per-OS roots `<config>`, `<data>`, `<logs>` and `<cache>`. `DEVWEFT_HOME` and `--home` place all four under one folder. XDG variables are honoured only when absolute. Folders are created user-only (0700, or an owner-only ACL on Windows). `<cache>` is always deletable. `devweft doctor` lists the resolved paths, warns about WSL2 `/mnt` and network filesystems, and lists every configured outbound destination (ADR-035).
- **logging:** JSON-lines records (`ts`, `level`, `module`, `project`, `task`, `attempt`, `msg`, fields) in `<logs>/devweft.log` and `<logs>/tasks/<task>/<attempt>.log`.
  - One shared redactor runs before anything reaches disk, evidence or a client stream.
  - Rotation is 10 MB × 5 files. Retention is 14 days for the controller log and 30 days for worker logs, both configurable.
  - Logs are local only. `devweft logs [-f] [--task]` reads them. `doctor --bundle` runs only on request and lists its contents first.
  - A logging failure never stops a task.
- No telemetry and no automatic network calls (ADR-035).

## Capabilities

### New Capabilities

- `configuration`: settings files, schema validation, precedence, tighten-only rule, config commands.
- `platform`: data roots, folder permissions, `doctor` checks and outbound-destination listing.
- `logging`: log format, files, rotation and retention, the shared redactor, log commands, support bundle.

### Modified Capabilities

- (none)

## Shared contracts

Owned here. Other changes consume them by name and must not redefine them:

- `Config.get(key) -> value`: the effective value after precedence and the tighten-only rule. `Config.explain(key) -> { value, source: default|user|project, ignoredWidening? }`.
- `Platform.paths() -> { config, data, logs, cache }`. `Platform.registerDoctorCheck({ id, run() -> { status: ok|warn|fail, detail } })` lets any module add `doctor` checks.
- `redact(text) -> text`. It is pure given the registered secrets. `registerSecret(value)` adds an exact-match secret. Built-in token shapes are listed in ADR-033. Every write to disk, evidence or client stream passes through it.
- `log(level, module, msg, fields?)` writes one JSON-lines record after redaction.

Consumed: the `events` table (capability `task-lifecycle`). This change writes no events.

## Impact

- Future `packages/devweft` modules `Config`, `Platform` and `Log` (ADR-029). No dependency (ADR-032), no network.
- M0: documentation only. Implementation is a later M1 change.

## Traceability

- PRD: DW-002 (cross-platform), DW-022 (professional quality, audit trail), DW-023 (cost and privacy, redaction), DW-024 (observability).
- ADRs: ADR-023, ADR-031, ADR-032, ADR-033, ADR-035; contracts consumed by ADR-018, ADR-022 and ADR-024.
- GitHub issue: #6.
- EXECUTION.md scenarios: 5 (multi-project isolation of settings), 9 (restart reads the same roots).

## Out of scope

Keychain access method (ADR-021, still open). Remote-access settings (stored outside config files, ADR-027). Web and TUI screens.

## Owner approval required

None: no new dependency, ADR change, spending or install.

## Acceptance criteria

1. Every ADR-031/032/033/035 decision bullet maps to at least one requirement with a deterministic scenario.
2. A tighten-only scenario per trust setting class (runners, egress, budgets, approvals), plus a widening-ignored-and-reported scenario.
3. Path resolution scenarios for Linux (XDG absolute and relative), macOS, Windows and `DEVWEFT_HOME`.
4. Redactor scenarios cover a registered exact secret, each built-in token shape, and redaction on all three sinks.
5. The four shared contracts appear verbatim in design.md.
6. `openspec validate config-platform-logging --strict` passes.
