# Design: Logging module (M1-03c)

## Context

ADR-033 and the living `logging` spec fix the format, files, rotation/retention defaults and the one-redactor rule. The archived `config-platform-logging` design (D7/D8) adds the shared contracts: `redact(text)`, `registerSecret(value)`, `log(level, module, msg, fields?)`. This change implements the `Log` port in `packages/devweft/src/log/` behind `index.ts`, using Node built-ins only (ADR-029 layout; erasable TypeScript).

## Goals / Non-Goals

**Goals:** every in-scope `logging` scenario covered by a test with `node:test`; deterministic testability via injected clock, filesystem adapter and options (no real clock, no assumed home directory); one redactor implementation for all sinks.

**Non-Goals:** the `devweft logs` command, `doctor` rendering and the support bundle (M1-11); keychain wiring (ADR-021 open); any network transmission of logs (ADR-035).

## Shared contracts (owned here)

- `redact(text) -> text`: pure given the registered secrets; replaces exact-match registered secrets and the built-in ADR-033 token shapes with `[REDACTED:<kind>]`.
- `registerSecret(value)`: adds an exact-match secret value to the redactor held by a `Logger` instance.
- `log record`: `{ ts, level, module, msg, project?, task?, attempt?, ...fields }`, one JSON object per line, redacted before serialization.
- `writeWorkerLine(stream, text)`: wraps one raw worker line as `{ ts, stream, text }` (text redacted) and appends it to the attempt file.

## Decisions

### D1. Redaction kind labels (settles archived open question 3)

ADR-033 fixes the `[REDACTED:<kind>]` form but not the vocabulary. Fixed set:

| Match | Kind label |
|---|---|
| registered exact secret | `secret` |
| `sk-…` (OpenAI-style) | `openai-key` |
| `ghp_…` | `github-token` |
| `github_pat_…` | `github-token` |
| `xox…` (Slack) | `slack-token` |
| `AKIA…` (AWS access key id) | `aws-access-key` |
| `Authorization: Bearer …` | `bearer` |
| PEM private-key block | `private-key` |

Shape rules (deterministic, anchored on word boundaries so clean text passes through unchanged):

- `sk-` followed by at least 10 `[A-Za-z0-9_-]` characters.
- `ghp_` followed by at least 20 `[A-Za-z0-9]` characters; `github_pat_` followed by at least 20 `[A-Za-z0-9_]` characters.
- `xox` followed by at least 10 `[A-Za-z0-9-]`.
- `AKIA` followed by exactly 16 `[A-Z0-9]` characters.
- `Authorization: Bearer <value>`: the whole header value (prefix included) is replaced by `[REDACTED:bearer]`, so the secret never survives inside a reproduced header.
- PEM block: from `-----BEGIN ... PRIVATE KEY-----` through the matching `-----END ... PRIVATE KEY-----` line, replaced whole.

### D2. One redactor, applied at the sink boundary (ADR-033, DW-023)

`redact` runs inside the logger before serialization and inside the worker-line writer; the same exported `redactText` (bound to the logger's registered secrets) is what evidence/stream callers use. Redaction covers `msg`, structured field values **and field names** (keys are redacted too, so a secret used as a key cannot leak). Registered secrets are matched exactly (longest first, so overlapping secrets redact deterministically) and are replaced before shape matching, so a registered value that also matches a shape reports kind `secret`.

Redaction is best effort for unknown shapes (ADR-033 consequence): unlisted formats are not guaranteed redacted; listed shapes and registered values are.

### D3. Writer and files; paths passed in (ADR-033, ADR-032)

The logger is constructed with options: `filePath` (controller log), `level` (default `info`), `maxBytes` (default 10 MB), `maxFiles` (default 5), `retentionDays` (default 14), `workerRetentionDays` (default 30), an injectable `now()` clock (default real time), and an injectable filesystem adapter (default `node:fs`).<br>
Worker-attempt paths are passed in as `tasksRoot` (platform resolves `<logs>/tasks`); the logger builds `<tasksRoot>/<task>/<attempt>.log` from the task/attempt arguments (sanitised: no path separators) — the spec layout, with resolution owned by the caller.

Writes are synchronous appends (`appendFileSync` semantics via the adapter). Synchronous append keeps rotation accounting exact and ordering deterministic for tests; the volume is diagnostic, not hot-path (ADR-033).

### D4. Rotation and retention from options (ADR-033, ADR-031)

Before appending a line, if `currentSize + lineBytes > maxBytes` and the file is non-empty, the controller log rotates: `devweft.log.1` → `.2` … up to `maxFiles` rotated files kept; the oldest beyond `maxFiles` is deleted; the live file restarts empty. Rotation is size-driven only (no time-based rotation in this task).

`runRetentionPass(now)` deletes: controller files (live + rotated) whose mtime is older than `retentionDays`, and worker log files older than `workerRetentionDays` whose task is not archived. `deleteWorkerLogs(task)` deletes one task's worker folder immediately (archive path). Both defaults come from options; config wiring (ADR-031) is later — the module takes numbers, not config keys.

### D5. Best-effort writes and failure reporting (settles archived open question 8)

A write failure (unwritable folder, rotation failure, retention failure) **never throws** to the caller. The logger counts failures, remembers the most recent error, and exposes `takeFailureReport() -> { count, lastError } | null`, which returns the accumulated report once and resets it — the consume-once mechanism `doctor` (M1-11) reports through. The report is in-memory for the process lifetime: a restart starts fresh (a pre-restart failure is not re-reported; a post-restart failure is reported once). Persisting the flag would need a store slot outside config files; the in-memory choice is recorded here rather than decided silently.

### D6. Registered-secret source (settles archived open question 4)

`registerSecret(value)` is the contract; where DevWeft holds the values (keychain per ADR-021, bearer/session tokens per ADR-018) is wired by later tasks. Registration is idempotent, empty/short strings are ignored (a 1-character secret would redact half the alphabet), and secrets live only in the logger instance's memory — never written anywhere.

### D7. Level filtering

`debug < info < warn < error`. Records below the configured level are dropped before redaction and writing (the below-level scenario asserts no line is appended). Default level `info` (ADR-033).

## Platform differences

- **Paths:** all filesystem locations are parameters (controller file path, tasks root); the platform module (M1-03a) resolves per-OS roots. No platform branching in this module.
- **Permissions:** folder creation mode is a platform concern (ADR-032); this module creates parent directories with the adapter's defaults and never assumes a mode.
- **Rotation/retention/redaction:** identical on Linux, macOS and Windows; filesystem adapter abstracts the only OS-dependent operations (stat, rename, unlink).

## Risks / Trade-offs

- [Unknown secret shapes leak] → accepted ADR-033 consequence; one redactor means one fix covers every sink.
- [Synchronous writes block the caller briefly] → acceptable at diagnostic volume; the failure path is counted, never thrown.
- [In-memory failure report lost on restart] → recorded trade-off in D5; `doctor` re-derives current writability on each run (M1-11).

## Deferred to later tasks

- `devweft logs [-f] [--task <id>]` and `doctor --bundle` (M1-11): reading, following and bundling are out of scope here; their scenarios are listed in the delta spec as deferred.
- Keychain-backed `registerSecret` wiring (ADR-021, still open).

## Open questions settled by this design

- Archived Q3 (kind labels) → D1 vocabulary.
- Archived Q4 (secret source) → D6: `registerSecret` contract now; keychain wiring later.
- Archived Q8 (failure reporting persistence) → D5: in-memory consume-once report.

Deferred (unchanged): archived Q1, Q2, Q5, Q6, Q7, Q9, Q10, Q11 belong to configuration/platform/doctor changes, not this module.
