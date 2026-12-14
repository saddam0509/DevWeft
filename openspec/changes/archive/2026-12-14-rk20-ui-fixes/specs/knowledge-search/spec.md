## MODIFIED Requirements

### Requirement: Empty or corrupt index fails safe
Search against an empty, missing, or corrupt index SHALL return an empty result or a rebuild prompt, never rows from another project and never a crash; a known project that has never synced SHALL be reported as not-yet-indexed (`synced: false`, `documents: 0`) so surfaces show "Nothing indexed yet" instead of "No matches". (DW-004, DW-013; ADR-025, ADR-017)

#### Scenario: Search before first sync
- **WHEN** a project has never been synced and is searched
- **THEN** the result is empty with `synced: false` reported (surfaces render "Nothing indexed yet"), no error crosses projects, and no rows are invented (F5)

#### Scenario: Search after corruption triggers rebuild
- **WHEN** the index file is corrupt and a search is attempted
- **THEN** search reports the index needs rebuilding and returns no rows until the rebuild completes

#### Scenario: Synced-empty is distinguishable
- **WHEN** a synced project is searched for an absent term
- **THEN** the result is an empty list with `synced: true` and the document count, so "No matches" is only ever claimed for a synced index (F5)
