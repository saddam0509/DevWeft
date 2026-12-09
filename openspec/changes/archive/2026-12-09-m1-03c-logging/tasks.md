# Tasks

Implementation of the `Log` port (ADR-033) in `packages/devweft/src/log/`. Tests first (`node:test`, `*.test.ts` next to the code); Node built-ins only; erasable TypeScript; relative imports with `.ts`.

## 1. Redactor (one redactor before every sink)

- [x] 1.1 `createRedactor()` with `registerSecret(value)` and `redact(text)`; exact-match registered secrets replaced first (longest-first), then the ADR-033 built-in shapes (`sk-…`, `ghp_…`, `github_pat_…`, `xox…`, `AKIA…`, `Authorization: Bearer …`, PEM private-key blocks) with the design D1 kind labels; clean text passes through unchanged. Prove with `redactor.test.ts` covering every built-in shape, exact-match, near-miss, and clean passthrough.
- [x] 1.2 Redaction of structured field values **and keys**; `redactValue` for evidence/stream callers. Prove with `logger.test.ts` (record-level) and `redactor.test.ts` (value-level).

## 2. JSON-lines writer and files

- [x] 2.1 Controller logger: `log(level, module, msg, fields?)` appends one JSON object per line with `ts` (ISO 8601 UTC), `level`, `module`, `msg`, optional `project`/`task`/`attempt` and structured fields; default level `info`; below-level records are not written. Prove with `logger.test.ts` (required fields, optional fields, level filter, injected clock).
- [x] 2.2 Worker lines: `writeWorkerLine(stream, text)` wraps raw stdout/stderr lines with `ts` and `stream` into `<tasksRoot>/<task>/<attempt>.log` (paths passed in), redacted before writing. Prove with `logger.test.ts` (stdout vs stderr, per-attempt file, redaction).

## 3. Rotation and retention

- [x] 3.1 Size rotation: rotate before an append that would exceed `maxBytes` (default 10 MB), keeping at most `maxFiles` rotated files (default 5). Prove with `logger.test.ts` (small-limit rotation, cap enforced).
- [x] 3.2 Retention pass: delete controller files older than `retentionDays` (default 14) and worker logs older than `workerRetentionDays` (default 30); `deleteWorkerLogs(task)` deletes a task's worker folder at archive. Prove with `logger.test.ts` (aged deletion with injected clock/filesystem, archive deletion, configured override).

## 4. Best-effort writes

- [x] 4.1 A write/rotation/retention failure never throws; it is counted and exposed once via `takeFailureReport()`. Prove with `logger.test.ts` (failing filesystem adapter: no throw, count increments, report consumed once).

## 5. Validation

- [x] 5.1 `npm run check` passes (boundary check + full test suite).
- [x] 5.2 `openspec validate m1-03c-logging --strict` passes.

Deferred (later tasks, listed in design.md): `devweft logs` command, `doctor --bundle`, keychain-backed secret wiring.
