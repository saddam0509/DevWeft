# Store delta

## ADDED Requirements

### Requirement: Rehearse pending migrations on a copy

The store SHALL provide a rehearsal that copies the live store with the backup
code, runs the pending migrations on the copy, verifies the copy and reports the
result. The live store SHALL NOT be migrated, written or left with a snapshot by
a rehearsal, and the copy SHALL be removed afterwards. (ADR-017; PRD DW-009)

#### Scenario: Rehearsal upgrades only the copy

- **WHEN** a rehearsal runs on an older store
- **THEN** it reports the source and target versions, the copy's counts and a
  clean verdict, and the live store's bytes are unchanged

#### Scenario: Rehearsal failure is reported

- **WHEN** the rehearsal copy cannot be made or migrated
- **THEN** the report is not ok and names the problem, and nothing is deleted
  from the live store

### Requirement: Recover a damaged store from the newest verified snapshot

The store SHALL restore the newest verified pre-migration snapshot in place and
SHALL first copy the damaged file aside as `<store>.damaged-<timestamp>.db`.
With no verified snapshot it SHALL refuse and change nothing. (ADR-017; DW-009)

#### Scenario: Damaged store is recovered

- **WHEN** the live store is damaged and a verified snapshot exists
- **THEN** the snapshot replaces the store, the damaged bytes are kept beside it
  and the restored counts match the snapshot

#### Scenario: No verified snapshot refuses recovery

- **WHEN** no snapshot verifies
- **THEN** recovery refuses with an error and the store is untouched

### Requirement: Start-up falls back to a verified snapshot

When the controller cannot open an existing store and a verified snapshot
sits beside it, start-up SHALL restore that snapshot (keeping the damaged
file) and continue, printing both paths. With no verified snapshot the
original open error SHALL be reported unchanged. `DEVWEFT_AUTO_RECOVER=0`
SHALL disable the fallback. (ADR-017; DW-009)

#### Scenario: A damaged store does not block start-up

- **WHEN** the store will not open and one snapshot verifies
- **THEN** start-up restores the snapshot, reports the snapshot and damaged
  file paths, and serves the restored store

#### Scenario: No fallback invents data

- **WHEN** the store will not open and no snapshot verifies
- **THEN** start-up fails with the original open error and no snapshot exists
  afterwards

### Requirement: Snapshot inventory and bounded pruning

The store SHALL list the pre-migration snapshots beside it with their version,
size, time and verification verdict, newest version first. Pruning SHALL keep
the newest `n` and delete the rest with their checksum sidecars, and SHALL refuse
`n` below one. (ADR-017; DW-009)

#### Scenario: Listing shows verdicts

- **WHEN** one intact and one damaged snapshot exist
- **THEN** the list marks the intact one verified and the damaged one not,
  newest version first

#### Scenario: Pruning keeps the newest and refuses zero

- **WHEN** pruning runs with `keep` at least 1
- **THEN** the newest snapshots stay and the rest are removed, and a keep below
  one is refused with nothing deleted

### Requirement: Read-only store health check

The store SHALL produce a read-only health report: schema version against the
latest known, integrity, foreign-key violations, file and WAL sizes, row counts,
evidence rows without a file, evidence files without a row, and the snapshots
beside it. Each problem SHALL be named in plain words. (ADR-017; DW-002)

#### Scenario: Healthy store reports ok

- **WHEN** an intact store is checked
- **THEN** integrity is empty, violations are zero, the report is ok and the
  snapshot list is included

#### Scenario: Missing evidence file is named

- **WHEN** an evidence row has no file in the evidence directory
- **THEN** the report names the missing hash and is not ok

### Requirement: Compaction keeps the data

The store SHALL compact on request by truncating the write-ahead log and running
`VACUUM`, and SHALL report the size before and after. Row counts SHALL be
unchanged afterwards. (ADR-017; DW-009)

#### Scenario: Compact shrinks without losing rows

- **WHEN** a store is compacted
- **THEN** the reported size is not larger, the projects and tasks still read
  back, and the schema version is unchanged

### Requirement: Portable export and import in an open text format

The store SHALL export every table as JSON Lines beside a manifest naming the
format, version, schema version and table row counts. Import SHALL build the
schema with the current migrations, insert the exported rows in one transaction,
and refuse an existing target without explicit force. A failed import SHALL leave
no partial store. (ADR-017, ADR-028; DW-009)

#### Scenario: Round trip keeps user data

- **WHEN** a store with a project, a task and an event is exported and imported
  into a fresh path
- **THEN** the import reports the same row total and the restored store reads
  the same project and task

#### Scenario: Bad input is refused

- **WHEN** the folder is not an export, or the target exists without force
- **THEN** the import refuses and writes nothing

#### Scenario: Schema seed rows do not block a restore

- **WHEN** an export contains a table whose rows the fresh schema also seeded
- **THEN** the imported row wins, the import completes and no duplicate key
  error is raised

### Requirement: One controller per data root

The CLI SHALL take a controller lock in the data root before opening the store
for `serve`, recording the pid and start time. A lock held by a live process
SHALL refuse the start with a clear message; a lock left by a dead process SHALL
be replaced. (ADR-017; DW-010)

#### Scenario: Second controller is refused

- **WHEN** a controller lock is held by a live process and another start runs
- **THEN** the start is refused, names the holder and leaves the store closed

#### Scenario: Stale lock is replaced

- **WHEN** the recorded pid is no longer alive
- **THEN** the new start replaces the lock and owns it

