# repository-build Specification Delta

## MODIFIED Requirements

### Requirement: SEA build embeds the built web UI assets
`npm run sea` SHALL build the web UI with the existing approved build and embed every file of its output directory into the single executable at build time, so the artefact needs no sibling files to serve the UI; it SHALL also embed the shipped `THIRD-PARTY-NOTICES.md` under a stable asset key so licence views work from the binary alone; a build that cannot produce those assets SHALL fail without writing a partial executable (DW-001; DW-003; ADR-019; ADR-020).

#### Scenario: SEA build refuses when the web build cannot run
- **WHEN** `npm run sea` runs without the web UI build tooling available and with no previously built web output to embed
- **THEN** it exits non-zero naming the missing prerequisite, and writes no executable and no checksums

#### Scenario: Embedded assets are the approved web build output
- **WHEN** the SEA build embeds assets
- **THEN** the embedded files are exactly the output of the normal `web:build` step (index page plus its hashed assets), with no added, substituted, or stale files

#### Scenario: SEA build refuses when notices cannot be embedded
- **WHEN** `npm run sea` runs where the notices file cannot be located
- **THEN** it exits non-zero naming the missing input, and writes no executable and no checksums
