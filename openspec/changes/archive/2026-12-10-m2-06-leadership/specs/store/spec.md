## MODIFIED Requirements

### Requirement: Forward-only numbered migrations

Migrations SHALL be numbered and forward-only, recorded in a `schema_version` table and mirrored to `PRAGMA user_version`; opening a database newer than the code knows SHALL be refused. (ADR-017; PRD DW-009)

#### Scenario: Fresh database migrates to the latest version

- **WHEN** the store opens an empty file
- **THEN** `schema_version` and `user_version` both report version 2 and all tables exist

#### Scenario: Reopening an up-to-date database is a no-op

- **WHEN** the store reopens a database already at the latest version
- **THEN** the version is unchanged and no migration runs again

#### Scenario: Newer database is refused

- **WHEN** the store opens a database whose recorded version exceeds the latest known migration
- **THEN** opening is refused with an error and the version is unchanged

#### Scenario: A failed migration leaves the previous version

- **WHEN** a migration throws part-way through
- **THEN** its changes roll back and the recorded version stays at the previous number

## ADDED Requirements

### Requirement: Leadership tables in the store

The store SHALL keep one leadership lease row and one leadership configuration row per project, with `project_id` NOT NULL on both, created by migration 6. (ADR-017; DW-007, DW-010)

#### Scenario: Migration 6 creates the leadership tables

- **WHEN** the store opens a fresh database
- **THEN** `schema_version` reports 6 and `leadership_leases` and `leadership_configs` exist

#### Scenario: Leadership rows require project_id

- **WHEN** a leadership lease or configuration row is inserted without `project_id`
- **THEN** the insert fails

### Requirement: Fenced leadership lease accessors

Leadership acquisition SHALL be compare-and-set with a per-project token that strictly increases and is never reused; renewal with the current token extends expiry; a stale, released or expired leadership token SHALL be refused, counted, and recorded as a `stale-writer` event. (ADR-017; DW-010)

#### Scenario: Leadership acquire is compare-and-set

- **WHEN** a second candidate tries to acquire leadership while a live lease exists
- **THEN** acquisition returns no lease and the current token is unchanged

#### Scenario: Leadership tokens strictly increase

- **WHEN** leadership is acquired, transferred, and acquired again
- **THEN** each new token is strictly greater than every earlier token for that project

#### Scenario: Leadership renewal keeps the token

- **WHEN** the holder renews before expiry with the current token
- **THEN** expiry moves later and the token is unchanged

#### Scenario: Stale leadership token write is refused

- **WHEN** a leadership-guarded write carries an older token
- **THEN** the write is refused, the refusal counter increases by one, and a `stale-writer` event is recorded
