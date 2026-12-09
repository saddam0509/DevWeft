# Proposal

## Why

DW-001 requires an Apache-2.0 product with one management experience and transparent third-party terms. ADR-028 already requires a licence check of new dependencies in CI and an SBOM at release. ADR-030 and ADR-019 require Apache-2.0 NOTICE text to be carried for Ordewell code. External tools DevWeft offers to install (Lightpanda AGPL, Playwright browsers, scanners, local model runtimes and models) have their own terms. No spec says what the user sees, or when.

## What Changes

- **third-party-transparency:**
  - DevWeft ships a third-party notices file covering every bundled component, with name, version, licence, source URL and NOTICE text where required.
  - It is reachable through `devweft about --licences` and the web UI About view.
  - CI refuses a new dependency whose licence is not on the allowlist from ADR-028, or that has no detectable licence.
  - Each release publishes an SBOM, and its component list matches the notices file.
  - Before any optional external install or download (browser engine, scanner, model runtime, model, plugin), DevWeft shows the licence and terms link and records the user's acceptance with the version. It never installs on implied consent.
  - Lightpanda's AGPL position stays parked for the owner. Until it is decided, Lightpanda is offered only as an external unmodified binary, with its licence shown.

## Capabilities

### New Capabilities

- `third-party-transparency`: the notices file, the licence view, the CI licence gate, the SBOM match, and install-time terms acceptance.

### Modified Capabilities

- (none). `browser-manager`, `device-profile`, `local-models`, `plugin-intake` and `skill-intake` keep their consent prompts. This change defines the terms content those prompts must include.

## Shared contracts

Owned here:

- The notice entry: `{ name, version, licence: SPDX-id, source, notice?: text, bundled: boolean }`.
- The terms acceptance record: `{ item, version, licence: SPDX-id, termsUrl, acceptedAt, principal }`, stored as an event. It is required before any optional install.

Consumed:

- The install-consent prompts of `browser-manager`, `local-models`, `plugin-intake` and `skill-intake`.
- `admit()` with the `local` scope (capability `client-api`).
- The CLI and web UI surfaces (capabilities `cli`, `web-ui`).

## Impact

- A future third-party notices generator in the build, and a CI licence step (ADR-028). No new dependency is decided here; the tooling is chosen in M1 with review.
- M0: documentation only.

## Traceability

- PRD: DW-001, DW-023.
- ADRs: ADR-028 (licence check, SBOM), ADR-030 and ADR-019 (NOTICE), ADR-026 (Lightpanda licence parked).
- GitHub issue: #15.
- EXECUTION.md scenarios: none directly. This supports scenario 6 (intake shows licence).

## Out of scope

Legal review of licences. Choosing the SBOM format and tool, which is M1 with review. The owner's Lightpanda decision.

## Owner approval required

None for this documentation change.

## Acceptance criteria

1. Scenarios cover: the notices file listing every bundled component; NOTICE text present for Apache-2.0 components that carry one; the licence view on CLI and UI; the SBOM matching the notices file, with a mismatch failing the release gate.
2. CI scenarios: a disallowed licence fails, an undetectable licence fails, an allowed licence passes.
3. Install scenarios: terms are shown before every optional install; acceptance is recorded with the version; declining changes nothing; a new version asks again.
4. The contracts appear verbatim in design.md.
5. `openspec validate third-party-transparency --strict` passes.
