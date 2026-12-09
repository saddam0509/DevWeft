# Proposal: Logging module (M1-03c)

## Why

The walking skeleton needs the `Log` port (ADR-033): a JSON-lines writer, per-controller and per-worker-attempt files, size rotation and retention, and the one shared redactor that runs before disk, evidence and client streams. The living `logging` spec already states the required behaviour; this change implements it in `packages/devweft/src/log/` and settles the mechanics the archived design left open (redaction kind labels, logging-failure reporting, registered-secret source).

## What Changes

- **JSON-lines writer:** one JSON object per line (`ts` ISO 8601 UTC, `level`, `module`, `msg`, optional `project`/`task`/`attempt` and structured fields); default level `info`; below-level records are not written.
- **Files:** controller records append to a path passed in (platform resolves `<logs>/devweft.log`); worker stdout/stderr lines are wrapped with `ts` and `stream` into `<logs>/tasks/<task>/<attempt>.log`, paths passed in. No caller-side path construction beyond the passed-in roots.
- **One redactor before every sink:** exact-match registered secrets via `registerSecret`, plus the ADR-033 built-in token shapes, replaced with `[REDACTED:<kind>]`; applied to messages, structured field values and field names, worker lines, and any text destined for evidence or a client stream (exported pure functions).
- **Rotation and retention from options:** controller log rotates at a configured size (default 10 MB) keeping a configured number of rotated files (default 5); a retention pass deletes aged controller files (default 14 days) and aged worker logs (default 30 days); a task's worker logs are deleted on archive.
- **Best-effort writes:** a write failure never throws to the caller; the module counts failures and exposes a consume-once failure report for `doctor` (wiring deferred to M1-11).

## Capabilities

### Modified Capabilities

- `logging`: kind-label vocabulary and the failure-counting/reporting mechanism are fixed; all other requirements are implemented as already specified.

## Impact

- New module `packages/devweft/src/log/` (`index.ts` port, redactor, writer, tests). Node built-ins only; no new dependency; no network calls.
- No other module is touched; platform path resolution and the `doctor`/`logs` commands remain M1-11/M1-03a work.

## Traceability

- PRD: DW-023 (privacy; redaction), DW-024 (observability).
- ADRs: ADR-033 (logging decision), ADR-038 (integration-first), ADR-039 (development operations). Consumes the `logging` living spec and the shared contracts in the archived `config-platform-logging` design (D7/D8).
- GitHub issue: #19.
- EXECUTION.md scenarios: none directly; restart stability uses the same passed-in paths (scenario 9 pattern from the archived change).

## Out of scope

- The `devweft logs` command and the `doctor` support bundle (M1-11 or later).
- Wiring `registerSecret` to a keychain-backed secret store (ADR-021 still open; the redactor contract is independent of that choice).
- Uploading or transmitting logs anywhere (ADR-035: logs stay local).

## Owner approval required

None: no new dependency, ADR change, spending, install or GitHub settings change.
