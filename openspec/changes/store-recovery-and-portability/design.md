# Design

## Context

The pre-migration snapshot (`store-pre-migration-snapshot`) writes a verified
copy before a store migrates. This change gives operators and surfaces a way to
rehearse, list, prune, verify, compact, recover and export, and adds the
guards that make an upgrade safe on a real machine.

## Decisions

### D1. Rehearsal works on a throwaway copy

`rehearseMigration` copies the store with `createBackup` into a temp directory
beside the store, migrates the copy with the full migration list, checks it and
deletes the directory in `finally`. The live file is opened read-only for the
copy. This proves a migration before the real open without risking data.

### D2. Recovery preserves what is replaced

`recoverStoreFromSnapshot` copies the damaged file to
`<store>.damaged-<ISO time>.db` before restoring. Nothing is deleted, so a
wrong diagnosis costs disk, not data. The newest snapshot that passes integrity
and checksum wins; a damaged snapshot is skipped.

### D3. Restore is never offered while the controller runs

Web and TUI read `GET /v1/recovery` and show the restore command. An in-process
restore would replace the file under the live SQLite connection. The surfaces
state the command instead (`devweft backup verify …` then `devweft backup
restore … --force`), and the CLI requires `--yes` for `backup recover`.

### D4. Export is JSON Lines plus a manifest

Every table (except `schema_version`) is written to `data/<table>.jsonl` with
one JSON object per row; BLOBs are `{ "$blob": "<base64>" }`. The manifest names
format `devweft-store-export`, version 1, the source schema version and row
counts. Import builds the schema with the current migrations and inserts what
the schema knows. A table the schema lacks is skipped and named; unknown columns
are dropped and named. `INSERT OR REPLACE` lets restored rows win over rows a
migration seeded (built-in install profiles), with foreign keys off for the
import so no replace cascades a delete into user rows.

### D5. The lock is a file with a pid

`<data>/controller.lock` holds `{pid, startedAt, role}`. A live pid refuses a
second `serve`; a dead pid is replaced, so a crash never leaves the home
permanently locked. `process.kill(pid, 0)` works on Windows, macOS and Linux
(`EPERM` counts as alive). A hard kill leaves the file and the next start
replaces it.

### D6. One report, three surfaces

`checkStore` is the single source: `devweft store check`, `devweft doctor`'s
Recovery section, `GET /v1/recovery`, the Web panel and the TUI overlay all read
its shape. Each surface renders facts and uses `unknown` for a missing value.

### D7. Performance gate remembers OA-34

Measurements are recorded; no limit is invented. `comparePerf` enforces a
metric only when a budget number is present.

### D9. No snapshot ledger table; the files are the truth

A `store_snapshots` table was considered and rejected. A snapshot can be
copied away, deleted or restored over by hand, so a table would drift from the
disk and need reconciliation in the exact moment a user needs certainty. The
listing reads the files and verifies each one; that answer is always current
and costs one directory scan plus a checksum per file. `checkStore` reports the
same list.

### D8. Platform differences

- Windows: `chmod` is skipped (existing rule); `VACUUM INTO` needs free space;
  the lock pid check uses `process.kill(pid, 0)`; path rules use `node:path`.
- macOS: bubblewrap is absent, so the macOS job runs store suites only; the
  sandbox suite already has its Seatbelt arm.
- Linux: the isolation job installs bubblewrap, closing the known container gap.

## Risks / Trade-offs

- Rehearsal doubles disk I/O for a large store for the few seconds it runs.
- Export of a very large store is one file per table; no streaming yet.
- The lock is advisory: a process that ignores the file can still open the
  store. The store itself remains single-writer through SQLite.

## Migration Plan

No schema change. Behaviour applies on the next release.

## Open Questions

Archive import stays blocked by OA-32 (ADR-043); not part of this change.
