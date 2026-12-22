# Tasks

## 1. Snapshot helpers

- [x] 1.1 `packages/devweft/src/store/backup.ts`: `preMigrationSnapshotPath(storeFile, fromVersion)` and `snapshotBeforeMigration(storeFile, fromVersion)` reusing `createBackup`/`verifyBackup`; reuse an intact snapshot, replace a damaged one, assert the copied version (design D1–D3)
- [x] 1.2 `inspectStoreFile` reports zero rows for a counted table an older schema lacks, instead of throwing (design D6)
- [x] 1.3 `packages/devweft/src/store/index.ts` exports both helpers

## 2. Open path

- [x] 2.1 `packages/devweft/src/store/store.ts`: `runMigrations` snapshots before the first pending migration on a file store at version > 0, and turns a snapshot failure into a `StoreError` naming the store and the expected path with no migration run (design D4); `:memory:` skipped
- [x] 2.2 `packages/devweft/src/store/types.ts`: `OpenStoreOptions.preMigrationSnapshot?: boolean` (default on; `false` is the opt-out)

## 3. Tests

- [x] 3.1 `packages/devweft/src/store/migrations.test.ts`: a pending-migration open writes the snapshot and sidecar at schema version N, then migrates
- [x] 3.2 Restore test: the snapshot restores into a fresh home and the task, event and evidence counts match the pre-upgrade store
- [x] 3.3 Reopen reuses one snapshot per version; a damaged snapshot is replaced
- [x] 3.4 A failing migration leaves the snapshot restorable with the original data
- [x] 3.5 Fresh store, `:memory:` and `preMigrationSnapshot: false` write no snapshot file
- [x] 3.6 Store tests: `node --test --test-concurrency=1 "packages/devweft/src/store/*.test.ts"` → 157 tests, 157 pass, 0 fail (~106 s)

## 4. Docs

- [x] 4.1 `docs/operations/BACKUP-RESTORE.md`: new "Pre-migration snapshots" section with the path pattern, when one is written, the fail-closed rule, the exact verify/restore commands, and the cleanup note; the upgrade steps now name the automatic snapshot

## 5. Verification

- [x] 5.1 `npm run typecheck` → exit 0; `npm run lint` on the changed files → 0 warnings, 0 errors
- [x] 5.2 `openspec validate store-pre-migration-snapshot --strict` and `openspec validate --all --strict`
- [x] 5.3 Record results in PROJECT-STATUS.md and SESSION-HANDOVER.md at integration (pushed in the docs commit on `docs/foundation`)

## Workflow follow-up

- Archive after review, then `openspec validate --all --strict` must be clean.
