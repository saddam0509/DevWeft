# test-evidence Specification

## Purpose
Records trustable, replayable evidence for browser checks — hashed artefacts linked to task and attempt, with honest passed, failed or unsupported outcomes. (DW-017, DW-022, ADR-026)

## Requirements

### Requirement: Evidence stored by content hash

Screenshots, traces, HAR files and logs SHALL be stored by SHA-256 content hash, so identical content is one stored file and each record names its hash. (DW-017, ADR-026, ADR-017)

#### Scenario: Recording evidence returns its hash

- **WHEN** a screenshot file is recorded for a task
- **THEN** the record returns the SHA-256 of that file's content

#### Scenario: Identical content is stored once

- **WHEN** the same content is recorded twice for a task
- **THEN** both records name the same hash and only one stored file holds that content

### Requirement: Evidence linked to task and attempt

Each evidence record SHALL be linked to its task and attempt as an event in the `events` table (capability `task-lifecycle`), so a reviewer can find every artefact a check produced. (DW-022, DW-024, ADR-026)

#### Scenario: Evidence is findable by task and attempt

- **WHEN** a reviewer queries the events for a task attempt
- **THEN** every artefact recorded for that attempt is listed with its hash

#### Scenario: Evidence not linked to the attempt is not claimed

- **WHEN** a file exists on disk but was never recorded for the attempt
- **THEN** it is not listed as evidence for that attempt

### Requirement: Evidence verification detects tampering

Verifying evidence SHALL recompute the content hash and compare it with the recorded hash; a mismatch SHALL be reported as tampered and SHALL NOT be accepted as the recorded evidence. (DW-022, ADR-026)

#### Scenario: Unchanged file verifies

- **WHEN** a recorded evidence file is verified without any change to its content
- **THEN** verification passes and matches the recorded hash

#### Scenario: Changed file fails verification

- **WHEN** a recorded evidence file's content is altered after recording
- **THEN** verification reports a hash mismatch and the file is not accepted as that evidence

#### Scenario: Missing file fails verification

- **WHEN** a recorded evidence file is missing at verification time
- **THEN** verification fails and reports the evidence as missing

### Requirement: Check results are passed, failed or unsupported

Each check SHALL end as exactly one of `passed`, `failed` or `unsupported`, each with a reason when not passed and the evidence hashes it relied on. (DW-017, DW-024, ADR-026)

#### Scenario: Passing visual check

- **WHEN** a visual check completes on a full engine and its assertion holds
- **THEN** the result is `passed` and lists the screenshot hash as evidence

#### Scenario: Failing check with evidence

- **WHEN** a check's assertion does not hold
- **THEN** the result is `failed`, carries a reason, and lists any evidence hashes produced

#### Scenario: Unsupported check with reason

- **WHEN** no engine qualifies for a check
- **THEN** the result is `unsupported` with a reason naming the missing capability or engine

### Requirement: Textual evidence passes through the redactor

Where evidence is text (logs and trace or HAR text), it SHALL pass through the shared redactor (capability `logging`, ADR-033) before hashing and storage, so the recorded SHA-256 is of the stored, redacted bytes, and SHALL NOT store secret values in clear. (DW-023, ADR-033)

#### Scenario: Secret in a log is redacted before storage

- **WHEN** a log containing a registered secret value is recorded as evidence
- **THEN** the stored copy contains the redaction marker instead of the secret value, and the recorded hash matches the stored bytes

#### Scenario: HAR header secrets are redacted and the hash verifies

- **WHEN** a HAR file containing `Authorization` and `Cookie` header values of a registered secret is recorded as evidence
- **THEN** the stored HAR has those header values redacted, and its recorded hash verifies against the stored file

#### Scenario: Binary screenshot is stored unchanged

- **WHEN** a screenshot PNG is recorded as evidence
- **THEN** its stored content hashes to the recorded screenshot hash

### Requirement: Evidence survives attempt failure

Evidence recorded during an attempt SHALL remain available after that attempt fails or its engine crashes, for review and diagnosis. (DW-024, ADR-026, ADR-017)

#### Scenario: Evidence kept after a failed check

- **WHEN** a check fails after producing a screenshot
- **THEN** the screenshot remains stored and linked to the failed attempt

#### Scenario: Evidence kept after an engine crash

- **WHEN** an engine crashes after evidence was recorded for an attempt
- **THEN** the recorded evidence remains stored, verifiable, and linked to that attempt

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
