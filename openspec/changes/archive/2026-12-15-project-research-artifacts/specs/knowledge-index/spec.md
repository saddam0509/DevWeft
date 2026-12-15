## ADDED Requirements

### Requirement: Research imports join the indexed content classes

The system SHALL index imported Markdown, text and CSV research artefacts for their project; an imported image SHALL be stored as an artefact without OCR and SHALL NOT be text-indexed. (DW-013, DW-026; ADR-025; LX-04)

#### Scenario: Text and CSV imports are searchable

- **WHEN** a Markdown note, a text file and a CSV file with unique markers are imported into one project
- **THEN** each marker returns its artefact in that project's search

#### Scenario: Image import is stored without OCR

- **WHEN** an image with embedded text is imported
- **THEN** the image is stored as a retrievable artefact, its embedded text returns no text-search result, and no OCR is run

#### Scenario: PDF and URL imports wait for a supported parser

- **WHEN** a PDF or a URL is offered for import before a supported parser exists
- **THEN** the import is refused with the reason, and nothing is stored or indexed

### Requirement: Every import carries provenance and verification labels

Each research import SHALL record its source, date, confidence, assumptions and verification state — exactly one of `unverified`, `learner-verified` or `tool-verified` — shown with the artefact wherever it is listed or cited. (DW-013, DW-026; ADR-025; LX-04)

#### Scenario: Labels travel with the artefact

- **WHEN** a note imported with source, date, confidence and assumptions is later listed in search results
- **THEN** its labels and verification state are shown with it, and an `unverified` state is never displayed as verified

#### Scenario: Verification state changes only on verification

- **WHEN** the state is `unverified` and no learner or tool verification has run
- **THEN** the state stays `unverified` through re-indexing and restart

### Requirement: Research indexing is local only

Research artefacts SHALL be indexed only by the built-in local index; no artefact content SHALL be sent to a remote index or embedding service by default. (DW-023, DW-026; ADR-025, ADR-035; LX-04)

#### Scenario: No remote indexing by default

- **WHEN** a research import completes and indexing runs with networking disabled
- **THEN** the artefact is searchable locally and no network request was made

### Requirement: Unsafe or oversized imports are rejected before indexing

An import whose file is oversized, executable, matches a secret pattern, or escapes the project SHALL be rejected with the reason before storage or indexing, and no partial artefact SHALL remain. (DW-023, DW-026; ADR-025; QA-04)

#### Scenario: Unsafe import leaves nothing behind

- **WHEN** an executable or secret-pattern file is offered for import
- **THEN** the import is refused with the reason, no artefact is stored, and its marker returns no search result
