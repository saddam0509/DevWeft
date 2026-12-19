# Design

## Context

`openStore` validates the recorded `schema_version`, refuses a store newer than
the code knows, then runs the pending migrations inside a transaction
(`packages/devweft/src/store/store.ts`). The backup code in `backup.ts` already
makes a consistent copy with `VACUUM INTO`, writes mode `0600`, checks
`PRAGMA integrity_check` and writes a `.sha256` sidecar. `restoreBackup` verifies
and replaces a target store. This change composes those pieces at the moment a
migration is about to run.

The gap is not rollback. A migration that throws already rolls back. The gap is
a migration that succeeds and is then found wrong: the new schema is committed,
the old binary refuses the store, and the user's data moves forward with no way
back. A snapshot taken before the first migration closes that gap.

## Goals / Non-Goals

- **Goal:** every forward upgrade of a file store is preceded by a verified,
  restorable copy at a predictable path.
- **Goal:** no new dependency, no new command, no schema change.
- **Non-goal:** automatic retention, encryption, or downgrade support.
- **Non-goal:** snapshotting `evidence/`, `checkouts/` or `<config>/`.

## Decisions

### D1. The snapshot sits beside the store, named by the version left behind

Path: `<store>.pre-migration-v<N>.db` with `<snapshot>.sha256`. `N` is the
version being left. So the default home gets
`<data>/devweft.db.pre-migration-v25.db`.

Beside the store, not under `backups/`, because the file must be next to the data
it protects, on the same volume, and discoverable without the controller. Naming
by source version makes the file self-explaining and lets a later open of the
same version reuse it. ADR-032 data roots mean the path follows `--home`
automatically.

### D2. Reuse the backup code; do not write a second copy path

`snapshotBeforeMigration` calls `createBackup`, so the snapshot has the same
guarantees as an operator backup: consistent copy while `serve` runs, mode
`0600`, integrity check, SHA-256 sidecar, no overwrite. It then asserts the copy
reports the expected source version, so a snapshot of the wrong file is a
failure rather than a surprise.

### D3. One snapshot per source version, verified before reuse

An intact existing snapshot is reused and the function returns `null`. A
snapshot whose sidecar does not verify is removed and rewritten. A concurrent
open that wins the race leaves one valid file; the loser detects it and reuses
it instead of failing. This keeps disk use bounded to one copy per version
crossed, not one per process start.

### D4. Fail closed: no snapshot, no migration

`store.ts` wraps the call and converts any failure into a `StoreError` that
names the store, the target paths and the fact that no migration ran.
Migrating without a recovery copy is the failure this change exists to prevent,
so a read-only data directory or a full disk stops the upgrade instead of
risking the data. The operator gets a clear message: free space or fix
permissions, or pass `preMigrationSnapshot: false` if they have taken their own
backup.

### D5. Restore is the existing backup restore

The snapshot is an ordinary backup file, so:
`devweft backup verify <data>/devweft.db.pre-migration-v25.db` then
`devweft --home <home> backup restore <snapshot> --force` with `serve` stopped.
No new verb, no new parser path, no new tests for restore logic: the existing
`restoreBackup` and its tests already cover it. The new tests check that a
snapshot taken before a failing migration restores into a fresh home with the
original counts.

### D6. Old schemas have missing tables; row counts must tolerate that

`inspectStoreFile` counted `tasks`, `events`, `evidence` and `projects`
unconditionally. Genuine old schemas lack `events` (added later) and the store
tests use partial schemas, so counting a missing table threw and blocked the
snapshot. The fix checks `sqlite_master` first and reports zero for an absent
table. A snapshot of an older store is still valid; the report must say "no
rows" rather than fail.

## Platform differences (ADR-023)

- Path names use no reserved characters, so Windows, macOS and Linux all accept
  them. On Windows the `.sha256` sidecar and the `.db` file are ordinary files.
- Mode `0600` is POSIX only; Windows inherits `%LOCALAPPDATA%` ACLs, as the
  store itself does today. No new Windows-specific behaviour.
- `VACUUM INTO` needs free space on the target volume. On Windows, a locked store
  file (another process holding it) makes the snapshot fail, which correctly
  refuses the upgrade.
- Tests are POSIX-run in CI; the Windows path is not exercised yet.

## Risks / Trade-offs

- **Disk use:** one store copy per version crossed. A 100 MB store costs 100 MB
  per upgrade. The runbook tells the operator to delete old snapshots once the
  upgrade is proven good.
- **Slower first start after an upgrade:** one `VACUUM INTO` on a store of that
  size. One-time only; later opens reuse the snapshot.
- **Snapshot of an unprotected store:** the snapshot is as sensitive as the
  store. It sits in the same data root with the same permissions.
- **Concurrent opens:** handled by reuse-on-race in D3; the loser does not fail.

## Migration Plan

No data migration. The behaviour takes effect for the next version-crossing open
after the release ships. Existing stores upgrade normally and gain the snapshot on
that open.

## Open Questions

None for implementation. Snapshot retention limits are a possible owner policy
later; the runbook states the manual rule and no limit is invented here.
