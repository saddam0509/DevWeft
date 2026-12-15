# ADR-043: Freeze the `pack.json` envelope (v1) and folder-only import

Status: **Proposed** — draft for owner decision (OA-32, 2026-12-16). Nothing in this ADR takes effect until the owner accepts it. Extends the living `pack-manifest` spec (archived from `pack-manifest-and-compatibility`, R-Q01) and ADR-028/034.

## Context

R-Q01 implemented and tested the pack contract (`packages/devweft/src/packs/manifest.ts`, `resolve.ts`, `semver.ts`, fixtures): a validated JSON envelope, semver + core/runtime compatibility, schema-major refusal, dependency/conflict rules, a reproducible lock record, declared permissions, and field-path validation errors — no new dependency, no network. The change was archived with §0.1–0.5 deliberately unchecked: R-Q02 (installer) and R-Q03 (trust boundaries) were held so they would not be built against an unfrozen format. The owner chose JSON for `pack.json` on 2026-12-14.

## Decision proposed

1. **Freeze the v1 envelope exactly as implemented and specified:** root `pack.json` is a JSON object with closed fields — `schemaVersion` (integer, supported major **1**), namespaced `id`, semver `version`, `name`, closed-enum `type` (the 19 kinds in the living spec), `publisher`, non-empty `license`, `compatibility.core` (and runtime range where declared), pack-relative `entrypoint`, declared `permissionsRequested`, `offline` flag, plus kind-specific required fields (`baseId`/`locale` for locale overlays). Unknown top-level fields are rejected; review state, measured size and digests are host metadata and are refused as author-declared fields.
2. **Freeze folder-only import for v1.** A pack is imported as a folder containing `pack.json`; a single archive file is refused. Any archive container format needs its own later ADR.
3. **Compatibility rules freeze with it:** unsupported schema majors are refused before any other field is interpreted; dependency/conflict resolution and the lock record behave as specified and tested in R-Q01.
4. **Any envelope change is a new `schemaVersion` major** under a new ADR; v1 packs keep validating unchanged.

## Explicitly not frozen here

- Archive container format (deferred, point 2).
- Registry/hosting choice and terms (OA-35), content licences (OA-36), allowed sources and signing/trust policy details beyond the R-Q01 refusal rules (OA-29/OA-31), install profiles and disk budgets (OA-30/OA-34). R-Q06/R-Q07 and `install-profiles` stay gated on those.

## Alternatives considered

- **Keep waiting.** Rejected: R-Q02/R-Q03, `pack-storage-lifecycle` and `pack-trust-boundaries` are fully specified and blocked only on this freeze; the implemented contract already has passing tests, so freezing records reality rather than inventing it.
- **Open/extensible fields instead of closed.** Rejected: unknown-field rejection is the security posture (self-assigned trust refused) proven in R-Q01; extensibility comes from schema majors.
- **YAML or TOML instead of JSON.** Rejected by the owner 2026-12-14; JSON also matches every other DevWeft on-disk format.

## Consequences of accepting

- R-Q02 (bounded installer) and R-Q03 (trust boundaries) may be built against frozen v1; `pack-storage-lifecycle` and `pack-trust-boundaries` changes unblock.
- The freeze is a contract: hidden surprises (a field added later without a major bump) become spec violations, not judgement calls.

## Decision needed

Owner: accept (change Status to Accepted with date), accept with amendments (name the fields/import form to change), or reject (R-Q02/R-Q03 remain blocked). Recommendation: **accept as drafted** — it freezes only what is already implemented, tested and archived.

## Reversal

Supersede with a new ADR that bumps `schemaVersion` to 2 and migrates or refuses v1 packs explicitly; v1 validation code stays until the superseding ADR says otherwise.
