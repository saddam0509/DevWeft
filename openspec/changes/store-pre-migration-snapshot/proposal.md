# Proposal

## Why

The store is the user's only copy of their tasks, packs, evidence and learning
record (ADR-017). Migrations are forward-only and transactional, so a failed
migration rolls back. But a migration that *succeeds* and then proves wrong
cannot be undone: the previous binary refuses a store it does not know, and the
operator runbook only says "take a backup before an upgrade"
([BACKUP-RESTORE.md](../../docs/operations/BACKUP-RESTORE.md)), which depends on
a human remembering. A forgotten backup loses user work for good. This change
makes the recovery copy automatic, so no upgrade runs without one.

## What Changes

- **Automatic snapshot before migration.** When `openStore` opens an existing
  file store whose schema version is older than the latest known migration, it
  writes a verified copy of the store first, then migrates.
- **Snapshot location.** `<store>.pre-migration-v<N>.db` beside the store, with a
  `<snapshot>.sha256` sidecar, where `N` is the schema version being left.
  For the default home this is `<data>/devweft.db.pre-migration-v25.db`.
- **Fail closed.** If the snapshot cannot be written or verified, `openStore`
  throws `StoreError` and runs no migration. The store stays at its old version.
- **One snapshot per source version.** An intact snapshot for that version is
  reused; a damaged one (failed checksum) is replaced. Repeated opens do not
  multiply files.
- **Scope.** File stores only, never `:memory:`. A fresh store (version 0) writes
  nothing. `openStore({ preMigrationSnapshot: false })` is the explicit escape
  hatch for tooling and tests.
- **Restore path.** The snapshot is an ordinary backup, so the existing
  `devweft backup verify` and `devweft backup restore` commands restore it. The
  runbook gains the location and the exact restore commands.

No new dependency (ADR-028): the change reuses the store's own backup code
(`VACUUM INTO`, integrity check, SHA-256 sidecar).

## Capabilities

### New Capabilities

- None.

### Modified Capabilities

- `store`: one added requirement, "Pre-migration snapshot before a forward
  upgrade", with its scenarios.

## Impact

- **Code:** `packages/devweft/src/store/backup.ts` (snapshot helpers, tolerant
  row counts for old schemas), `store.ts` (`runMigrations` snapshots first),
  `types.ts` (`OpenStoreOptions.preMigrationSnapshot`), `index.ts` (exports).
  Tests in `packages/devweft/src/store/migrations.test.ts`.
- **Docs:** the "Upgrade and rollback" section of
  `docs/operations/BACKUP-RESTORE.md`.
- **Disk:** one extra copy of the store per schema version crossed. A store that
  is small (megabytes) costs little; the runbook tells the operator when to
  delete old snapshots.
- **No behaviour change** to migrations themselves, to the data written, or to
  the schema. No network, no publishing, no owner-only item.

## Traceability

- **PRD:** DW-009 (durable local store), DW-024 (project-scoped durable data).
- **ADRs:** ADR-017 (durable store, forward-only migrations), ADR-032 (data
  roots: the snapshot sits beside the store), ADR-028 (no new dependency).
- **GitHub issue:** none yet.
- **EXECUTION.md scenarios:** upgrade from an older version with user data
  present; upgrade failure recovery.
- **Programme:** production-readiness finding F3 (backup/restore), follow-up to
  the 2026-12-18 review.

## Owner approval

None required. No new dependency, no spend, no install, no protected setting, no
publishing. Routine proposal; the lease holder may approve and apply it.

## Out of scope

- Encrypting snapshots (the store itself is plaintext today).
- Copying `evidence/`, `checkouts/` or `<config>/` into the snapshot; the
  runbook keeps its existing advice to copy those separately.
- Snapshot retention policy and automatic deletion; the runbook states the
  manual rule and the owner may set a policy later.
- Downgrade support. Older binaries still refuse a migrated store; the snapshot
  is the recovery path.
