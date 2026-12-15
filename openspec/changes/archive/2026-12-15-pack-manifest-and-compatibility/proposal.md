# Proposal

## Why

Phase Q (§3 of the modular-learning & community-ecosystem brief) needs one common, versioned,
validated pack contract before storage, the learning runtime and any registry can be built. Today
there is no pack manifest at all: the closest code is the plugin manifest validator in
`packages/devweft/src/plugins/manifest.ts` (ADR-034) and the hand-written config validator in
`packages/devweft/src/config/validate.ts` (ADR-031). This change specifies the `pack.json` envelope,
its kinds, semver and compatibility rules, dependency/conflict resolution, the lock record, declared
permissions and validation errors, so that R-Q02–R-Q09 build on one frozen contract instead of
inventing their own. Owner decisions: manifests are JSON (`pack.json`), never YAML (2026-12-14);
no new dependency; no network by default; no publishing.

## What Changes

- **Common envelope.** Every pack is a directory whose `pack.json` carries a validated envelope:
  schema version, namespaced stable id, semver version, kind, publisher, license, entrypoint,
  locales, level, estimated minutes, declared resources and offline capabilities. Type-specific
  content is validated per kind; registry-measured metadata (size, digest, review state) is never
  trusted from the author manifest.
- **Pack kinds.** `mission`, `course`, `path`, `curriculum`, `challenge`, `question-bank`, `lab`,
  `playground`, `simulation`, `incident`, `assessment`, `locale`, `template`, `dataset`, `asset`,
  `design`, `skill`, `integration`, `tool` — one closed enum, extensible only by a schema-major bump.
- **Semver and compatibility.** Pack versions are strict `x.y.z` semver; `compatibility.core`
  declares a bounded range of DevWeft core versions and `compatibility.learningRuntime` a range for
  the optional runtime. Core, runtime, pack schema and pack versions are four distinct axes.
- **Unknown major refusal.** A pack whose `schemaVersion` major is not supported by the host is
  refused before any other field is trusted (mirrors ADR-034's protocol-major refusal).
- **Dependencies and conflicts.** Declared dependencies carry a semver range and an `optional`
  flag; a bounded resolver detects missing dependencies, cycles, conflicts and excessive graph
  depth, and fails closed — never silently downgrading or installing paid dependencies.
- **Lock record.** Resolution pins exact versions and digests into a portable, canonically
  serialised lock record (sorted keys, packs sorted by id, no timestamps, no host paths), so the
  same graph yields byte-identical output on any host. Digests are computed by the installer
  (R-Q02) and recorded in the Store and the lock record — never declared in `pack.json`.
- **Declared permissions.** `permissionsRequested` is a closed list (`network`, `shell`,
  `externalWrite`, model/provider use). A pack requests permissions; it never grants them, and a
  data-only pack declaring an executable hook is rejected.
- **Validation errors with field paths.** All issues are collected and reported with JSON field
  paths (e.g. `compatibility.core`), following the plugin-manifest and config-validator precedents;
  an invalid manifest registers nothing and partially loads nothing.
- **Bounds.** Path, array, nesting, text and graph-complexity bounds are part of the contract, so a
  hostile or corrupt manifest fails safely without unbounded work.

Out of scope (later R-Q changes): install/storage lifecycle (R-Q02), trust boundaries and signing
(R-Q03, OA-31), learning-runtime primitives (R-Q04), registry/discovery/publishing (R-Q06/R-Q07,
OA-29/OA-35/OA-36), authoring SDK (R-Q07), offline bundle format (R-Q07/R-Q08).

## Capabilities

### New Capabilities
- `pack-manifest`: the `pack.json` envelope, pack kinds, semver and core/runtime compatibility,
  schema-major refusal, dependency rules, lock record, declared permissions, bounds and
  field-path validation errors.

### Modified Capabilities
- (none)

## Impact

- **Code (later apply):** a new `packs/` module in `packages/devweft` next to `plugins/manifest.ts`,
  reusing its pure-validator style and the `config/validate.ts` issue shape; lock records are
  stored via R-Q02's `pack_installations`/`pack_references` tables (no third table name here).
- **Traceability:** PRD DW-025 (specialist/pack extensibility) and DW-026 (learning packs);
  ADRs ADR-013 (modular reuse), ADR-021 (free-only/no paid fallback), ADR-022 (worker isolation),
  ADR-028 (no unreviewed dependency), ADR-041 (presets/presentation are not permissions).
  Brief ids: ECO-01..ECO-12 where applicable, EDU-02/EDU-22/EDU-25 (pack-expressible features),
  AC-03, AC-04, AC-05, AC-11, AC-15, AC-18, AC-30, AC-40.
- **GitHub issue:** none yet. **EXECUTION.md scenarios:** none yet (new capability).
- **Owner actions:** OA-32 (freeze the format in an ADR once reviewed) gates the R-Q02+ builds;
  OA-29..OA-36 items the spec cannot settle (registry repos, signing, hosting, licenses, disk
  budgets, runtime packaging) are recorded as open decisions in design.md, not decided here.
