# Proposal: M6-03 third-party transparency completion

## Why

The living `third-party-transparency` spec (DW-001; DW-023; ADR-028, ADR-030,
ADR-019, ADR-026) is approved and partially implemented from M1: the committed
notices file, `devweft about --licences`, and the deterministic CycloneDX SBOM
plus `SHA256SUMS` in `scripts/release.ts`. What is missing: the ADR-028 licence
allowlist gate and its owner-review exception path, NOTICE text carried from a
published component, a standalone SBOM module, and the optional-install terms
module that shows terms before any install and records acceptance as a store
event. This change finishes the spec's own requirements; it adds none.

## What Changes

- NOTICE text is carried verbatim in a component's notices entry where an
  Apache-2.0 component carries NOTICE text, and read from the component's own
  `NOTICE` file when the lockfile names one.
- The release check refuses a bundled dependency whose licence is outside the
  ADR-028 allowlist (MIT, Apache-2.0, BSD, ISC, MPL-2.0) or undetectable. A
  recorded owner exception in `docs/licensing/EXCEPTIONS.json` (package,
  version, licence, reason, date) passes exactly that package and version; no
  agent records an exception.
- The SBOM lives in `scripts/sbom.ts` (CycloneDX JSON, zero dependencies,
  generated from `package-lock.json`), must match `THIRD-PARTY-NOTICES.md`, and
  the release gate writes deterministic, checksummed artefacts.
- A new `transparency` module (`packages/devweft/src/transparency/`) shows an
  optional item's name, version, size, source, licence and terms link before
  any optional install, records acceptance with the version as a store event
  through the controller seam (no migration), changes nothing on decline, and
  requires fresh acceptance for a new version. Lightpanda stays an external
  binary, never bundled.
- The web UI licence view is a later web-ui slice (M5), noted in the design;
  this change does not wire serve/api.

## Capabilities

### New Capabilities

- (none)

### Modified Capabilities

- (none) — `skip_specs: true`: every requirement of the living
  `third-party-transparency` spec already exists; this change implements them.
  Consent prompts in `browser-manager`, `local-models`, `plugin-intake` and
  `skill-intake` are consumed, not changed.

## Impact

- `scripts/release.ts` and its tests; new `scripts/sbom.ts` and test;
  `THIRD-PARTY-NOTICES.md`; new `docs/licensing/`; new
  `packages/devweft/src/transparency/`; `packages/devweft/src/cli/about.ts`
  and its test. No other files, no serve/api wiring, no new dependency.
- Parallel landings (M1-02 devDependencies and CI, M3-10 Playwright optional
  dependency, M5-01 `packages/web`) are handled by the same lockfile-driven
  generation: dev-only entries stay excluded, any newly bundled component
  appears in the notices file and SBOM or the gate fails.

## Traceability

- PRD: DW-001, DW-023.
- ADRs: ADR-028 (allowlist, SBOM, checksums), ADR-030 and ADR-019 (NOTICE),
  ADR-026 (Lightpanda external binary), ADR-017 (single-writer store),
  ADR-018 (admitted Principal), ADR-029 (module layout).
- GitHub issue: #58.
- EXECUTION.md scenarios: none directly; supports scenario 6.

## Out of scope

The web UI About view (later web-ui slice), any serve/api route wiring, the
owner's Lightpanda AGPL decision, and legal review of any licence.

## Owner approval required

None: no new dependency, no ADR change, no spend, no install. Recording an
exception in `docs/licensing/EXCEPTIONS.json` is the owner's act alone; this
change ships the empty file only.

## Acceptance criteria

1. Every scenario of the living spec has a named test or a design note naming
   why and where it is deferred.
2. `npm run check` green; `openspec validate m6-03-transparency --strict` green;
   `tasks.md` ticked except the architect review item.
