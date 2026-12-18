# cli delta

## ADDED Requirements

### Requirement: Store backup and verify commands

The CLI SHALL provide `devweft backup create [<file>]` and `devweft backup verify <file>`. `create` SHALL use SQLite `VACUUM INTO` so it is safe while the controller runs, write a mode-`0600` file plus a `<file>.sha256` sidecar, run an integrity check, refuse an existing target and print file, checksum and counts. `verify` SHALL run the integrity check and compare the sidecar when present. `--json` SHALL emit one JSON object. (DW-003, DW-022; ADR-017, ADR-032; F3)

#### Scenario: Backup and restore round-trip through the CLI

- **WHEN** the operator runs `devweft backup create <file>`, then `devweft --home <fresh> backup restore <file>`
- **THEN** create reports the file, SHA-256 and counts, and restore reports the same task, event and evidence counts in the fresh home

#### Scenario: A tampered backup is refused

- **WHEN** a backup's bytes do not match its `.sha256` sidecar or fail `PRAGMA integrity_check`
- **THEN** `backup verify` exits 1 and `backup restore` refuses without writing the target

### Requirement: Store restore command

The CLI SHALL provide `devweft backup restore <file> [--force]`. It SHALL verify the backup before writing, refuse an existing store without `--force`, write under the selected `--home` with mode `0600`, check integrity again and report row counts. `--json` SHALL emit one JSON object. (DW-003, DW-022; ADR-017, ADR-032; F3)

#### Scenario: Restore refuses an existing store without force

- **WHEN** the target home already has a store and the operator runs `backup restore <file>` without `--force`
- **THEN** the command exits 1, names the existing target, and leaves it unchanged

### Requirement: Event prune command

The CLI SHALL provide `devweft events prune --older-than-days <days> --yes [--json]`. It SHALL require a positive whole day count and `--yes`; without them it exits 2 and deletes nothing. With them it SHALL call `Store.pruneEvents` with `now - days × 86,400,000` and print the deleted count. (DW-003; ADR-017; F11)

#### Scenario: Prune without confirmation does nothing

- **WHEN** `devweft events prune --older-than-days 1` runs without `--yes`
- **THEN** the command exits 2 and no event is deleted

#### Scenario: Prune deletes only old events

- **WHEN** `devweft events prune --older-than-days 3650 --yes` runs against a store with recent events
- **THEN** it exits 0, reports zero deleted events and leaves the event log unchanged
