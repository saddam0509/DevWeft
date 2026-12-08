# ADR-033 — Logging: own JSON-lines writer with redaction, rotation and local-only retention

Date: 2026-12-08 | Status: **Accepted** (owner: "Go with option 1" on 2026-12-08; resolves TECHNICAL-ARCHITECTURE §7 question 5) | Decision owner: DevWeft product owner.

## Context

- The event table in the main store (ADR-017) is the durable audit history of tasks; logs are for diagnosis only.
- Two log kinds: controller diagnostics, and worker output (agent CLI stdout/stderr), which can be large.
- Agents can print secrets by mistake; worker output is written to disk and streamed to clients over SSE (ADR-018).
- Node has no built-in structured logger; `pino` (MIT) is the common choice.
- Log folder: `<logs>` (ADR-032).

## Alternatives

A. **Own JSON-lines writer. Chosen:** small, no dependency, sufficient for DevWeft's volume.
B. `pino` with the same rules. Rejected: extra dependency and transport/worker-thread setup not needed at this volume.
C. Plain-text logs. Rejected: harder to filter; redaction cannot rely on fields.

## Decision

- **Format:** one JSON object per line: `ts` (ISO 8601 UTC), `level` (`debug|info|warn|error`), `module`, optional `project`, `task`, `attempt`, `msg`, optional structured fields. Default level `info`.
- **Files:** `<logs>/devweft.log` for the controller; `<logs>/tasks/<task>/<attempt>.log` for worker output (raw lines wrapped with `ts` and `stream`).
- **Redaction (one shared redactor):** applied before anything is written to disk, stored as evidence, or sent to a client stream. It removes (a) every secret value DevWeft holds (keychain entries, bearer and session tokens), matched exactly, and (b) known token shapes (`sk-…`, `ghp_…`, `github_pat_…`, `xox…`, `AKIA…`, `Authorization: Bearer …`, private-key blocks). Replaced with `[REDACTED:<kind>]`. The redactor has its own evidence gate with mutants.
- **Rotation and retention (configurable, ADR-031):** controller log rotates at 10 MB, 5 files kept, files older than 14 days deleted; worker logs kept 30 days or until the task is archived, whichever is first.
- **Local only:** logs never leave the machine. `devweft logs [-f] [--task <id>]` reads them; `devweft doctor --bundle` writes a redacted support archive only on the user's request, listing its contents first.
- Writes are append-only and best effort: a logging failure never stops a task; it is reported once through `doctor`.

## Consequences

- Redaction is best effort for unknown secret shapes; secrets DevWeft does not hold can still appear if an agent prints them in an unknown format.
- One redactor covers logs, evidence and UI streams, so a fix applies everywhere.

## Reversal

The writer sits behind a small `Log` interface; switching to `pino` later changes one module.
