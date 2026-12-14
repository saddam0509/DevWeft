## ADDED Requirements

### Requirement: Research artefacts are stored by content hash with licence and provenance

Each research artefact SHALL be stored by its SHA-256 content hash and SHALL record its licence, provenance and verification state; identical content imported twice SHALL be one stored artefact with both provenance records naming it. (DW-013, DW-026; ADR-026; DX-05)

#### Scenario: Import returns its hash, licence and provenance

- **WHEN** a document is imported as a research artefact
- **THEN** the record returns its hash and shows its licence, provenance and verification state

#### Scenario: Identical content is stored once

- **WHEN** the same content is imported twice with different sources
- **THEN** both records name the same hash and only one stored artefact holds the content

### Requirement: Artefact versions are retained and addressed exactly

Every imported version SHALL be retained and addressable by its exact content hash; a link SHALL name the version it cites and SHALL NOT silently follow a newer import of the same name. (DW-013, DW-026; ADR-026; DX-05)

#### Scenario: Links stay pinned to the cited version

- **WHEN** a note is imported, linked, and then a changed version with the same filename is imported
- **THEN** the link still resolves to the first version's hash and the new version is stored separately

#### Scenario: Tampered artefact fails verification

- **WHEN** a stored artefact's content is altered after import
- **THEN** verification reports a hash mismatch and the file is not accepted as the recorded artefact

### Requirement: Rejected imports store nothing

An import rejected for size, safety, secret-pattern or path-escape reasons SHALL store no artefact bytes and SHALL create no version, hash record or index row for it. (DW-023, DW-026; ADR-026, ADR-025; QA-04)

#### Scenario: Oversized import is refused whole

- **WHEN** a file larger than the project import cap is offered
- **THEN** the import is refused with the reason and no stored artefact or index row exists for it
