# Pack Manifest and Compatibility

## Purpose

Defines the `pack.json` contract every DevWeft pack (mission, course, lab, locale, tool, …)
ships: one validated envelope, semver and core/runtime compatibility, schema-major refusal,
dependency and conflict rules, a reproducible lock record, declared permissions and
field-path validation errors — with no new dependency and no network.

## ADDED Requirements

### Requirement: Every pack ships a validated JSON envelope

The system SHALL accept a pack only when its root `pack.json` is a JSON object passing the
envelope validator: `schemaVersion`, namespaced `id`, semver `version`, `name`, closed-enum
`type`, `publisher`, non-empty `license`, `compatibility.core`, pack-relative `entrypoint`,
declared `permissionsRequested` and `offline` flags. Unknown fields SHALL be rejected.
Import is folder-only for now; an archive container is deferred until OA-32.
(DW-026; ECO-03, ECO-06; ADR-028)

#### Scenario: Minimal valid mission pack

- **WHEN** a `pack.json` with `schemaVersion: 1`, id `official.apartment-management`, version
  `1.0.0`, type `mission` and core range `>=0.1.0 <1.0.0` is validated
- **THEN** it is accepted with every envelope field typed and bounded

#### Scenario: Unknown field is refused

- **WHEN** the manifest adds a top-level `verified: true`
- **THEN** validation fails at path `verified` and nothing is registered

#### Scenario: Self-assigned trust is refused

- **WHEN** the manifest declares review state, measured size or a digest
- **THEN** those fields are unknown-field errors, because they are host metadata, not author facts

#### Scenario: Archive container is not an import form

- **WHEN** a candidate pack arrives as a single archive file instead of a folder
- **THEN** it is refused for now: import is folder-only until OA-32 freezes a container

### Requirement: Pack kinds are a closed, versioned enum

`type` SHALL be one of `mission`, `course`, `path`, `curriculum`, `challenge`,
`question-bank`, `lab`, `playground`, `simulation`, `incident`, `assessment`, `locale`,
`template`, `dataset`, `asset`, `design`, `skill`, `integration`, `tool`. A `locale` pack SHALL
declare `baseId` and `locale`. A `skill`/`integration`/`tool` pack SHALL carry metadata only and
never self-declare trust. (DW-025, DW-026; ECO-09; ADR-013)

#### Scenario: Unknown kind

- **WHEN** `type` is `hackathon`
- **THEN** validation fails at `type`, listing the allowed kinds

#### Scenario: Locale overlay references its base

- **WHEN** a `locale` pack names `baseId: official.git-fundamentals` and `locale: bn`
- **THEN** it validates as an overlay on that base id, with the base's own ids unchanged

#### Scenario: Path references courses instead of copying them

- **WHEN** a `path` pack lists courses under `dependencies`
- **THEN** the shared courses stay single immutable versions referenced by the path

### Requirement: Unsupported schema majors are refused before interpretation

The host SHALL refuse any pack whose `schemaVersion` major is not the supported major (v1),
missing or non-integer, reporting the declared and supported values, and SHALL interpret no
other field of such a pack. (DW-026; AC-05; ADR-034 precedent)

#### Scenario: Future schema

- **WHEN** a pack declares `schemaVersion: 2`
- **THEN** it is refused with "unsupported pack schema major 2 (host supports 1)" and no field
  beyond `schemaVersion` is read

#### Scenario: Missing schema version

- **WHEN** `schemaVersion` is absent
- **THEN** validation fails at `schemaVersion` before any other rule runs

### Requirement: Semver versions and declared ranges are strict

Pack `version` SHALL be strict `x.y.z` semver. `compatibility.core` SHALL be a bounded range in
the supported grammar (`>=`, `>`, `<=`, `<`, `=`, bare exact, `^`); `compatibility.learningRuntime`
is the same grammar, enforced once the runtime exists. Core, runtime, schema and pack versions
are four independent axes. (DW-026; ECO-03; ADR-028)

#### Scenario: Non-semver pack version

- **WHEN** `version` is `1.2` or `v1.2.3`
- **THEN** validation fails at `version` requiring `x.y.z`

#### Scenario: Core range excludes the host

- **WHEN** a pack declares `core: >=2.0.0` on host core `0.1.0`
- **THEN** the pack is refused naming the declared range and the host version, and not activated

#### Scenario: Malformed range

- **WHEN** `compatibility.core` is `~latest`
- **THEN** validation fails at `compatibility.core` as an unparseable range

### Requirement: Dependencies resolve to one pinned version per id, or fail reported

Each dependency SHALL declare `{ id, version range, optional }`. Resolution SHALL detect
missing ids, cycles, conflicts and excessive depth, and SHALL pin exactly one version per id
for the whole graph. An unsatisfiable graph SHALL fail with every problem listed; resolution
SHALL never silently downgrade or substitute a paid dependency. (DW-026; ECO-04, ECO-10;
AC-04, AC-05; ADR-021)

#### Scenario: Shared dependency pinned once

- **WHEN** two missions depend on `official.git-fundamentals` with overlapping ranges
- **THEN** one exact version is pinned and both reference it (AC-04)

#### Scenario: Cycle reported, nothing pinned

- **WHEN** packs A→B→A form a cycle
- **THEN** resolution fails naming the cycle, and no lock record is produced

#### Scenario: Missing optional dependency is skipped, not fatal

- **WHEN** an `optional: true` dependency is absent from the graph
- **THEN** that dependency is reported skipped and the required graph still resolves

#### Scenario: Conflicting ranges are a conflict, not a downgrade

- **WHEN** two ranges for one id have no common version
- **THEN** resolution fails at that id naming both ranges and the requirers

### Requirement: The lock record pins exact versions and digests reproducibly

Resolution SHALL emit a portable lock record: per pack `{ id, version, digest }`, the resolved
dependency map, and the core/runtime versions resolved against. It SHALL contain no credentials
or private data, SHALL be stored in the existing Store, and SHALL pin active instances so an
update never mutates in-progress work. It SHALL be serialised canonically — sorted keys and
packs, no timestamps, no host paths — so the same graph is byte-identical anywhere.
(DW-026; ECO-05; AC-11, AC-16; ADR-013)

#### Scenario: Reproducible offline install

- **WHEN** the lock record is exported and re-imported on an offline host
- **THEN** the same exact versions and digests resolve without any network call

#### Scenario: Pinned instance survives a new release

- **WHEN** v2 of a pack is published while an instance is pinned to v1
- **THEN** the instance keeps v1's version and digest until an explicit migration

#### Scenario: Lock record carries no secrets

- **WHEN** a lock record is inspected for storage or export
- **THEN** it contains only ids, versions, digests and compatibility facts

#### Scenario: Same graph, byte-identical record

- **WHEN** the same dependency graph is resolved twice, on different hosts or at different times
- **THEN** both lock records are byte-identical: sorted keys, packs sorted by id, and neither
  timestamps nor host paths present

#### Scenario: Digest comes from the installer, not the pack

- **WHEN** a pack is installed
- **THEN** its digest is computed by the installer (R-Q02), is never in `pack.json`, and is
  recorded in the Store's `pack_installations`/`pack_references` and the lock record

### Requirement: Permissions are requested, never granted by the pack

`permissionsRequested` SHALL be a closed object (`network`, `shell`, `externalWrite`,
`modelUse: none|eligible-only`). A data-oriented pack declaring `shell: true` or any
install-hook field SHALL be rejected. Declared values are display-and-input facts for host
approval; they grant nothing. (DW-025, DW-026; ECO-04, ECO-09; AC-03, AC-18, AC-40; ADR-021, ADR-022)

#### Scenario: Data pack requesting a shell

- **WHEN** a `mission` pack declares `permissionsRequested.shell: true`
- **THEN** validation fails at `permissionsRequested.shell` and the pack is refused

#### Scenario: Model use is eligible-only

- **WHEN** a pack declares `modelUse: eligible-only` and no eligible free model exists
- **THEN** the pack still validates, but any mentor activity fails closed with no paid fallback

#### Scenario: Unknown permission key

- **WHEN** `permissionsRequested` adds `credentials: true`
- **THEN** validation fails at that key path as an unknown field

### Requirement: Oversized or hostile manifests fail safely within bounds

The validator SHALL enforce bounds — manifest size, array lengths, string and path lengths,
dependency-graph depth and node count, pack-relative paths without `..` or absolute segments —
before any graph work, reporting the offending field path. (DW-026; ECO-09; AC-05, AC-07; ADR-022)

#### Scenario: Path escaping the pack

- **WHEN** `entrypoint` is `../outside.md` or an absolute path
- **THEN** validation fails at `entrypoint` and no file outside the pack is ever addressed

#### Scenario: Graph beyond the depth bound

- **WHEN** a dependency chain exceeds the depth cap
- **THEN** resolution fails at the dependency path instead of recursing unboundedly

#### Scenario: Oversized manifest

- **WHEN** `pack.json` exceeds the size bound
- **THEN** validation fails at `$` before parsing fields, with the bound named

### Requirement: Validation reports every issue with its field path

Validation SHALL collect all issues as `{ path, reason }` pairs with dotted JSON paths
(`$`, `compatibility.core`, `dependencies[2].version`), SHALL name the rule each issue broke,
and SHALL register nothing on any failure. (DW-025, DW-026; ECO-06; ADR-013)

#### Scenario: Multiple faults, multiple issues

- **WHEN** a manifest has a bad `version` and an unknown field
- **THEN** both issues are reported in one pass, each at its own path

#### Scenario: Non-object manifest

- **WHEN** `pack.json` contains a JSON array or a scalar
- **THEN** a single issue at `$` reports that the manifest must be a JSON object

### Requirement: Author facts are separated from host-measured metadata

The manifest SHALL contain only author declarations. Measured size, digests, compatibility of
the installed artifact, review/trust state and provenance SHALL be host or registry metadata,
bound to the artifact by the host, and SHALL be rejected when present in `pack.json`.
(DW-025, DW-026; ECO-04, ECO-09; ADR-013)

#### Scenario: Declared size is not trusted

- **WHEN** a manifest declares its own installed size
- **THEN** validation fails at that field; sizes shown to users are measured by the host

#### Scenario: Digest is never a pack-declared field

- **WHEN** a manifest declares a `digest`
- **THEN** validation fails at `digest`: the installer (R-Q02) computes it and records it in the
  Store's `pack_installations`/`pack_references` and the lock record

#### Scenario: Free-only is preserved at plan time

- **WHEN** a pack requires a paid or unknown-eligibility service
- **THEN** planning fails closed in free-only mode (ADR-021) and names the alternative
