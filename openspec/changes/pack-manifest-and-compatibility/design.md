# Design

## Context

Phase Q builds on the "Modular Learning & Community Ecosystem" brief §3 (pack model). The brief's
§3.2 example showed `pack.yaml`; the owner decided on 2026-12-14 that manifests are JSON
(`pack.json`) so no YAML parser dependency is needed (LEARNING-EXPANSION-PLAN §2.4, §3a). Two
existing validators set the house style and are reused, not duplicated:

- `packages/devweft/src/plugins/manifest.ts` (ADR-034): a pure function over `unknown` input;
  closed `ALLOWED_FIELDS` set; issues collected as `{ path, reason }`; semver `^\d+\.\d+\.\d+$`;
  `checkProtocol` refuses an unsupported protocol major.
- `packages/devweft/src/config/validate.ts` (ADR-031): hand-written schema validation, no
  dependency; every issue names the file and key path; secret-shaped keys are rejected
  structurally because the schema declares `additionalProperties: false`.

The Store is `node:sqlite` behind a port (ADR-017); `VERSION` in `packages/devweft/src/index.ts`
is the core version (`0.1.0`). The optional learning runtime does not exist yet (R-Q04) and its
packaging is an open owner decision (OA-30); this spec therefore declares a
`compatibility.learningRuntime` range whose enforcement activates with R-Q04/R-Q05.

## Goals / Non-Goals

**Goals:**

- One envelope + per-kind validation for every pack kind in brief §3.1, in JSON, with no new
  dependency (ADR-028).
- Deterministic, bounded validation whose errors carry field paths and never partially register
  a pack.
- A compatibility and dependency contract (bounded resolver, explicit conflicts, lock record)
  that R-Q02 (storage), R-Q04 (runtime) and R-Q06 (registry) can consume unchanged.
- Author declarations kept strictly separate from host-measured/registry metadata.

**Non-Goals:**

- Installing, fetching, extracting or activating packs (R-Q02), signing/trust tiers (R-Q03),
  running the learning runtime (R-Q04), any registry, network call or publishing (OA-29/35/36).
- Freezing the format: per OA-32 the owner freezes `pack.json` in an ADR after this spec is
  reviewed; numeric bounds below are starting values the reviewer may tighten.

## Decisions

### D1. `pack.json` envelope, one validator per kind

The manifest is a single JSON object at the pack root. Common envelope fields (all required
unless noted): `schemaVersion` (integer, starts at `1`), `id` (namespaced
`<publisher>.<slug>`, lowercase), `version` (strict semver `x.y.z`), `name`, `type` (closed kind
enum, D2), `publisher`, `license` (SPDX expression where applicable; required, non-empty),
`compatibility` (`core` range required; `learningRuntime` range optional), `locales` (array of
language tags, may be empty), `level` (closed set `beginner|intermediate|advanced`, optional),
`estimatedMinutes` (positive integer, optional), `entrypoint` (pack-relative path, no `..`, no
absolute path), `dependencies` (array, may be empty), `conflicts` (array, may be empty),
`requiresCapabilities` (array of capability ids), `permissionsRequested` (closed object, D5),
`resources` (array of `{ id, path }` pack-relative entries), `offline` (object of booleans:
`reading`, `deterministicExercises`, `remoteAI`).

Unknown top-level or nested fields are rejected, exactly like `ALLOWED_FIELDS` in the plugin
validator. A `locale`-kind pack additionally declares `baseId` (the pack it localises) and its
`locale`; a `path`/`curriculum` is expected to reference courses via `dependencies` rather than
copy content (brief §3.1). Kind-specific required fields beyond the envelope are deliberately
minimal in v1: the runtime primitives change (R-Q04) owns chapter/challenge/lab body schemas;
this change fixes only the envelope so those schemas can be added per kind without breaking
`schemaVersion: 1` packs. Rationale: freezing body schemas now would guess at R-Q04's design;
the envelope is the part R-Q02/R-Q06 depend on.

### D2. Closed pack-kind enum

`mission | course | path | curriculum | challenge | question-bank | lab | playground |
simulation | incident | assessment | locale | template | dataset | asset | design | skill |
integration | tool` (brief §3.1). An unknown kind is a validation error at `type`. Adding a kind
is a `schemaVersion` major bump, so old hosts refuse new kinds instead of misinterpreting them.
`skill`/`integration`/`tool` packs carry metadata only here: their activation stays governed by
the existing plugin/skill contracts (ADR-034, `specialist-integrations`), and a pack can never
declare itself trusted or override policy (brief §3.1, ECO-09).

### D3. Schema-major refusal before anything else

`SUPPORTED_PACK_SCHEMA_MAJOR = 1`. The validator first parses `schemaVersion`: missing,
non-integer or a major other than `1` → refusal carrying the declared value and the supported
major, and no other field is interpreted. This mirrors `checkProtocol`/`parseProtocolMajor`
(ADR-034) and satisfies AC-05's "unsupported schema" arm. Rationale: interpreting a newer schema
with older code is how silent corruption starts; refusal is the safe default (fail closed).

### D4. Semver, compatibility ranges, bounded resolver, lock record

- **Pack version:** strict `x.y.z` (same regex as the plugin validator). No prerelease/build
  suffixes in v1 — they complicate ordering without a demonstrated need.
- **Ranges:** `core` and `learningRuntime` are semver range strings supporting `>=`, `>`, `<=`,
  `<`, `=`/`==`, bare exact versions and `^` (caret = compatible within the leftmost non-zero
  component). The host's core version is `VERSION` (`packages/devweft/src/index.ts`); an
  out-of-range `core` refuses the pack with the declared range and the host version in the
  message (AC-05). Range-syntax errors are validation errors at `compatibility.core`.
- **Dependencies:** each entry is `{ id, version (range), optional }`. The resolver walks the
  graph with a depth cap (D6), detects missing ids, cycles and pairwise conflicts
  (`conflicts` entries in either direction), and reports every problem it finds rather than
  stopping at the first. Optional dependencies that cannot resolve are reported as skipped,
  never as failures. One exact version per id is pinned across the whole resolution (AC-04:
  two missions sharing a course share one immutable version); if two ranges for one id cannot
  both be satisfied, that is a conflict, reported, not silently resolved by downgrade
  (ADR-021: a resolution that would need a paid or downgraded dependency fails; ECO-10).
- **Lock record:** resolution output is `{ id, version, digest }` per pack plus the resolved
  dependency map and the host `core`/`learningRuntime` versions it was resolved against.
  Digests are never in `pack.json`: the installer (R-Q02 pack-storage-lifecycle) computes them
  and records them in the Store's `pack_installations`/`pack_references` tables and in this
  record. The record is serialised canonically — sorted keys, packs sorted by id, no timestamps,
  no host paths — so the same graph yields byte-identical output on any host or at any time.
  It contains no credentials or private data and is stored as JSON in the existing Store
  (ADR-017, via R-Q02's tables; no third table name is invented here) and exportable verbatim
  (AC-11 pinning, AC-16 bundle base). Active learning instances pin pack+version+digest through
  this record; updates never mutate a pinned instance.

### D5. Declared permissions: request, never grant

`permissionsRequested` is a closed object: `network` (boolean), `shell` (boolean),
`externalWrite` (boolean), `modelUse` (`none|eligible-only`, default `none`). Unknown keys are
rejected. These are *requests displayed before install* (ECO-04, AC-03); granting stays with the
existing policy/admission path (ADR-021, ADR-022). A data-oriented pack (`mission`, `course`,
`challenge`, …) declaring `shell: true` or any install-hook-like field is rejected at validation
(AC-18): v1 supports no executable hooks at all (brief §3.1: first public MVP is data-only plus
curated deterministic runners governed elsewhere). `network: true` does not create network
access; it declares a need the host may refuse.

### D6. Bounds (fail safe on hostile input)

Checked before any graph work: manifest file ≤ 256 KiB; `dependencies`/`conflicts`/`resources`/
`locales`/`requiresCapabilities` each ≤ 256 entries; `estimatedMinutes` ≤ 100 800 (one week);
dependency graph depth ≤ 16 and total nodes ≤ 1024; entrypoint/resource paths are pack-relative
(no absolute path, no `..` segment, no backslash escapes) and ≤ 512 chars; string fields ≤ 512
chars unless they are paths. Bounds are validator errors at the offending field path. These
values are starting points for reviewer tightening under OA-32, not measured product limits.

### D7. Validation-error shape

One `PackValidation` result type mirroring `ManifestValidation`: `{ ok: true, pack }` or
`{ ok: false, issues: [{ path, reason }] }` with **all** issues collected (never stop at the
first), where `path` is a dotted JSON path (`$`, `compatibility.core`,
`dependencies[2].version`). A non-object manifest yields a single `$` issue. Nothing is
registered, stored or partially loaded on failure. The same shape is reused by the CLI/TUI/Web
surfaces later so authors see one diagnostic format (brief §3.2: "human-readable diagnostics").

### D8. Author-declared vs host-measured separation

The manifest may only declare author facts. Measured size, digest, review/trust state and
provenance are host/registry metadata (brief §3.2) and are **rejected if present in
`pack.json`** (unknown-field rule): a pack cannot self-assign "verified". The digest is never
in `pack.json` — the installer (R-Q02) computes it and records it in the Store
(`pack_installations`/`pack_references`) and the lock record (D4). When R-Q06 exists, the
registry entry binds its own metadata to the artifact digest; until then there is no registry and
no fetching, so nothing here trusts a network-supplied manifest. Import is folder-only for now;
an archive container is deferred until OA-32.

### D9. No new dependency; reuse the hand-written validators

The brief suggests evaluating JSON Schema. The codebase has no JSON-Schema library and two
proven hand-written validators (ADR-031 config, ADR-034 plugins) with exactly the needed shape
(pure, field-path issues, closed fields). Adding a schema library would be a new dependency
requiring owner approval (ADR-028/OA-33-adjacent) for no demonstrated gain; the design reuses
the established pattern in a new `packages/devweft/src/packs/` module behind its `index.ts`,
next to `plugins/`. If a future change needs full JSON-Schema features, that is its own proposal
with licence review. [Note: the pack field is spelled `license`, matching the brief, npm and
SPDX, even though the plugin/config code uses `licence` — pack authors will expect `license`.]

## Risks / Trade-offs

- [Schema v1 guesses wrong about per-kind bodies] → Envelope-only v1 (D1); body schemas arrive
  with R-Q04 per kind. Cost: R-Q04 may need a `schemaVersion: 2` for body fields if the envelope
  cannot absorb them; the major-refusal rule makes that safe, not silent.
- [Hand-written validator drifts from the config/plugin validators] → Shared issue shape (D7) and
  tests mirroring `manifest.test.ts` conventions; one module per concern, no copy-paste of logic
  beyond the small predicates already duplicated in this codebase.
- [Range language too small for real packs] → Deliberately subset (D4) with explicit errors;
  widening the grammar is backward-compatible within `schemaVersion: 1` only if old hosts can
  still parse it — otherwise it is a major bump. Simplicity beats npm-semver completeness here.
- [Bounds rejected as too tight/loose by reviewers] → All bounds are in one constants block
  (D6) so OA-32 review can tighten them in one place.
- [Packed metadata later needs registry fields in the same file] → Separation is enforced now
  (D8); the registry entry is a different document bound by digest (R-Q06).

## Open Questions (owner decisions — not decided here)

- **OA-32:** freeze this format in an ADR once reviewed; gates R-Q02..R-Q07 builds. The bounds
  in D6 and the range grammar in D4 are proposed values for that review.
- **OA-36:** license set for first-party/community packs (affects only the `license` field's
  allowed values; v1 requires non-empty SPDX-style string, no closed list).
- **OA-30 / OA-34:** runtime packaging and per-profile disk budgets affect when
  `compatibility.learningRuntime` and storage estimates become enforceable (R-Q05), not the
  manifest fields themselves.
- **OA-29 / OA-31 / OA-35:** registry repositories, signing (TUF/Sigstore) and hosting gate
  R-Q06; this spec defines no registry entry, signature field or download URL. A vestigial
  author-supplied URL field is intentionally absent.
- **OA-33:** third-party runtimes (Pyodide, Blockly, …) needed by `playground`/`lab` kinds are
  separate installs; v1 packs declare them via `requiresCapabilities` only.
