## ADDED Requirements

### Requirement: Release artefacts are deterministic and checksummed
The release gate SHALL generate the notices file and a CycloneDX SBOM from the same component tree with no timestamp or random serial, so the same tree yields identical bytes, and SHALL write a sorted `SHA256SUMS` covering every release artefact. A workspace declaring external dependencies without a lockfile SHALL fail the gate. (DW-001; ADR-028)

#### Scenario: Same tree gives identical artefacts
- **WHEN** the notices file and SBOM are generated twice from the same fixture tree
- **THEN** both runs produce byte-identical files

#### Scenario: Checksums cover every artefact
- **WHEN** the release build writes the package tarball and the SBOM
- **THEN** `SHA256SUMS` lists each artefact once, sorted by name, with its SHA-256 digest

#### Scenario: Undetectable tree fails the gate
- **WHEN** a workspace manifest declares an external dependency and no lockfile exists
- **THEN** the gate fails and names the undeclared tree
