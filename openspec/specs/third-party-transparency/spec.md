# third-party-transparency Specification

## Purpose
Makes DevWeft's third-party obligations visible: a notices file and licence view for bundled components, a CI licence gate and release SBOM, and licence/terms acceptance recorded before any optional external install.

## Requirements

### Requirement: Notices file lists every bundled component

DevWeft SHALL ship a third-party notices file in which every bundled component appears exactly once, with its name, version, SPDX licence id, source and bundled flag. (DW-001; ADR-028)

#### Scenario: Every bundled component is listed

- **WHEN** a fixture dependency tree lists three bundled components and the notices file is generated
- **THEN** each of the three appears once with name, version, licence id, source and bundled=true

#### Scenario: A bundled component missing from the notices file fails completeness

- **WHEN** a bundled component is present in the fixture tree but missing from the notices file
- **THEN** the notices completeness check fails naming that component

### Requirement: NOTICE text is carried where required

Where an Apache-2.0 component carries NOTICE text, that text SHALL appear in the component's notices entry; components without a NOTICE obligation omit the field. (DW-001; ADR-030; ADR-019)

#### Scenario: NOTICE text present for an Apache-2.0 component that carries one

- **WHEN** a fixture Apache-2.0 component has NOTICE text
- **THEN** its notices entry contains that text verbatim

#### Scenario: NOTICE text is detected on Windows

- **WHEN** the release gate reads a component tree on Windows and the component carries a `NOTICE`, `NOTICE.md` or `NOTICE.txt` file inside the workspace root
- **THEN** the default reader finds the file using the platform path rules, returns its text, and still refuses a path or symlink outside the workspace root

#### Scenario: No NOTICE text where none is required

- **WHEN** a fixture component has no NOTICE obligation
- **THEN** its entry is still listed with licence and source and carries no notice text

### Requirement: Licence view on CLI and web UI

Users SHALL be able to read the notices through `devweft about --licences` and the web UI About view, showing the same entries as the notices file — including from the packaged single executable, which SHALL carry the notices file embedded. (DW-001)

#### Scenario: CLI licence view lists the notices entries

- **WHEN** `devweft about --licences` runs against a fixture notices file of two entries
- **THEN** the output lists both entries with name, version and licence

#### Scenario: Web UI About view lists the same entries

- **WHEN** the web UI About view is opened with the same fixture notices file
- **THEN** it lists the same two entries with name, version and licence

#### Scenario: Packaged executable serves licence entries
- **WHEN** a user runs the SEA-built executable's `about --licences` from an arbitrary working directory with no notices file beside the binary
- **THEN** it prints the same name/version/licence entries as the shipped notices file and exits 0

#### Scenario: Packaged executable About view loads
- **WHEN** a user opens About in the UI served by the packaged executable
- **THEN** `GET /v1/about/licences` answers 200 with the licence entries and the view lists them, never a 501

### Requirement: CI refuses a disallowed or undetectable licence

The CI licence check SHALL refuse a new dependency whose licence is not on the ADR-028 allowlist (MIT, Apache-2.0, BSD, ISC, MPL-2.0) or whose licence cannot be detected. A licence expression is evaluated as SPDX: an `OR` expression passes when at least one option is on the allowlist, an `AND` expression passes only when every part is, and brackets group sub-expressions. (DW-001; ADR-028)

#### Scenario: A disallowed licence fails the check

- **WHEN** a fixture manifest adds a dependency licensed GPL-3.0-only
- **THEN** the check fails and names the dependency and its licence

#### Scenario: An undetectable licence fails the check

- **WHEN** a fixture manifest adds a dependency with no detectable licence
- **THEN** the check fails naming that dependency

#### Scenario: An allowed licence passes the check

- **WHEN** a fixture manifest adds a dependency licensed MIT
- **THEN** the check passes for that dependency

#### Scenario: CI runs the licence gate on every pull request

- **WHEN** a pull request adds an exact-pinned devDependency and CI runs
- **THEN** the licence check runs as a required gate and the new dependency's licence is recorded in the change design

#### Scenario: A dual licence with one allowed option passes

- **WHEN** a fixture manifest adds a dependency licensed `(MIT OR CC0-1.0)`
- **THEN** the check passes for that dependency

#### Scenario: A dual licence with no allowed option fails

- **WHEN** a fixture manifest adds a dependency licensed `EPL-2.0 OR GPL-3.0-or-later`
- **THEN** the check fails and names the dependency and its licence

#### Scenario: A conjunction needs every part allowed

- **WHEN** a fixture manifest adds a dependency licensed `MIT AND GPL-3.0-only`
- **THEN** the check fails and names the dependency and its licence

### Requirement: Owner-reviewed licence exception

The CI licence check SHALL pass a dependency outside the ADR-028 allowlist only when a recorded owner exception names that package, version, licence, reason and date; only the local owner SHALL record an exception, and no agent SHALL record one. (DW-001; ADR-028)

#### Scenario: A recorded owner exception passes for exactly that package and version

- **WHEN** a fixture manifest adds package `pkg-x` version 1.0.0 licensed GPL-3.0-only and a recorded owner exception names `pkg-x`, version 1.0.0, that licence, a reason and a date
- **THEN** the check passes for that dependency and version only

#### Scenario: The same package at a new version fails again until re-reviewed

- **WHEN** the recorded owner exception names `pkg-x` version 1.0.0 and the fixture manifest adds `pkg-x` version 2.0.0 licensed GPL-3.0-only
- **THEN** the check fails naming `pkg-x` version 2.0.0 until a new owner exception is recorded for that version

### Requirement: Release SBOM matches the notices file

Each release SHALL publish an SBOM whose component list matches the notices file; an SBOM/notices mismatch SHALL fail the release gate. (DW-001; ADR-028)

#### Scenario: Matching SBOM passes and is published

- **WHEN** a fixture SBOM and the notices file list the same components and versions
- **THEN** the release gate passes and the SBOM is published with the release

#### Scenario: An SBOM/notices mismatch fails the release gate

- **WHEN** the fixture SBOM lists a component absent from the notices file
- **THEN** the release gate fails naming the unmatched component

### Requirement: Terms are shown before every optional install

Before any optional external install or download (browser engine, scanner, model runtime, model, plugin), the offer SHALL show the item's licence and terms link, through the existing consent prompts in `browser-manager` ("No engine installed, no silent install"), `local-models` ("Downloading a model or runtime needs approval showing size and licence") and the intake approvals in `plugin-intake` and `skill-intake`. (DW-001; DW-023)

#### Scenario: Terms shown before a browser engine install

- **WHEN** a fixture offer proposes installing a browser engine
- **THEN** the offer shows its licence and terms link before any download starts

#### Scenario: Terms shown before a local model download

- **WHEN** a fixture offer proposes downloading a local model
- **THEN** the offer shows the model's licence and terms link alongside its size

### Requirement: Acceptance is recorded with the version before install

An optional install SHALL start only after the user's acceptance is recorded as a terms acceptance record holding the item, version, licence, terms URL, acceptance time and principal, stored as an event. (DW-001; DW-023)

#### Scenario: Acceptance recorded before the install starts

- **WHEN** the user accepts the terms for fixture item `scanner-x` version 1.2.0
- **THEN** an acceptance record for that item and version is stored before the install starts

#### Scenario: No acceptance, no install

- **WHEN** an install is requested with no acceptance record for that item and version
- **THEN** nothing is installed or downloaded

### Requirement: Declining the terms changes nothing

If the user declines the terms, nothing SHALL be downloaded or installed and no acceptance SHALL be recorded for that item and version. (DW-001; DW-023)

#### Scenario: The user declines a model download

- **WHEN** the user declines the terms for a fixture model download
- **THEN** nothing is downloaded, no acceptance record is written, and the model remains not installed

### Requirement: A new version needs fresh acceptance

Acceptance applies only to the accepted version; offering a new version of the same item SHALL show the terms again and SHALL require fresh acceptance before that version is installed. (DW-001; DW-023)

#### Scenario: A new version asks again

- **WHEN** acceptance is recorded for `model-y` 1.0 and version 2.0 is later offered
- **THEN** the terms are shown again and version 2.0 is not installed until fresh acceptance is recorded

### Requirement: Lightpanda stays an external binary while its licence is parked

Until the owner decides Lightpanda's AGPL position, Lightpanda SHALL be offered only as an external unmodified binary with its licence shown, and SHALL NOT be bundled into DevWeft. (DW-001; ADR-026)

#### Scenario: Lightpanda offered as an external binary only

- **WHEN** a fixture catalogue offers Lightpanda
- **THEN** it is offered as an external binary download showing the AGPL licence, and it does not appear as a bundled component in the notices file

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
