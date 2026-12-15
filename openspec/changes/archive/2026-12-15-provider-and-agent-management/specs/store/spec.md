# store Specification

## ADDED Requirements

### Requirement: Registered providers and agents are metadata-only store rows

The system SHALL persist provider and agent records in append-only `providers` and `agents` tables holding metadata only (id, kind, display name, base URL, command argv, sandbox level, enabled flag, timestamps); no column SHALL hold a credential or secret. (UF-07, UF-08; DW-005, DW-006, DW-023; ADR-017, ADR-021, ADR-041)

#### Scenario: Record round-trips through the store

- **WHEN** a custom provider with a base URL and an enabled flag is upserted and re-read
- **THEN** every field returns unchanged, and the schema contains no secret-bearing column

#### Scenario: Migration adds tables without touching existing rows

- **WHEN** the store migrates to the new schema version on an existing database
- **THEN** all prior tables and rows are unchanged and the two new tables exist and are empty
