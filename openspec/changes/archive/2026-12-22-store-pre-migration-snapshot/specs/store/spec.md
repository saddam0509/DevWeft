# Store delta

## ADDED Requirements

### Requirement: Pre-migration snapshot before a forward upgrade

When opening an existing file store whose recorded schema version is lower than
the latest known migration, the store SHALL write a verified snapshot of that file
before the first pending migration runs, at `<store>.pre-migration-v<N>.db` with a
`<snapshot>.sha256` sidecar, where `N` is the version being left. If the snapshot
cannot be written or verified, opening SHALL fail with a `StoreError` and no
migration SHALL run. (ADR-017, ADR-032; PRD DW-009, DW-024)

#### Scenario: Upgrade writes a snapshot before migrating

- **WHEN** an older store at version N is opened and pending migrations exist
- **THEN** `<store>.pre-migration-v<N>.db` and its `.sha256` sidecar exist before
  any migration runs, the snapshot reports schema version N, and the store then
  reaches the latest version

#### Scenario: Snapshot restores the pre-upgrade data

- **WHEN** the snapshot is restored into a fresh home with the restore command
- **THEN** the task, event and evidence counts match the pre-upgrade store and
  the restored schema version is N

#### Scenario: Failed snapshot refuses the upgrade

- **WHEN** the snapshot cannot be written or fails its integrity check
- **THEN** opening throws a `StoreError` naming the store and the expected
  snapshot path, no migration runs, and the store keeps version N

### Requirement: One snapshot per source version, file stores only

One snapshot SHALL exist per source schema version. An existing snapshot for that
version SHALL be reused when its checksum verifies and replaced when it does not.
No snapshot SHALL be written for a fresh store at version 0 or for an in-memory
store, and `preMigrationSnapshot: false` SHALL be the only way to skip it. The
change SHALL add no dependency and SHALL reuse the existing backup code. (ADR-017,
ADR-032, ADR-028; PRD DW-009)

#### Scenario: Reopening reuses one snapshot per version

- **WHEN** a store without pending migrations is opened again, or an upgraded
  store later crosses the next version
- **THEN** an intact snapshot for the version being left is reused, and a
  damaged snapshot is replaced, so exactly one snapshot file exists per version

#### Scenario: Fresh store and opted-out open write no snapshot

- **WHEN** a new empty file store is created, or an existing store is opened with
  `preMigrationSnapshot: false`, or an in-memory store is opened
- **THEN** no `.pre-migration-*` file is written beside any store path
