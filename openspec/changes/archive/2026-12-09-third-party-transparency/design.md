# Design: third-party transparency

## Context

See proposal.md for motivation. This design records how the notices file, licence view, CI licence gate, SBOM match and install-time terms acceptance are structured, without re-deciding the proposal's scope.

Binding inputs:

- ADR-028: the CI licence check passes only MIT, Apache-2.0, BSD, ISC and MPL-2.0 ("anything else needs owner review"), and each release publishes an SBOM.
- ADR-030 and ADR-019: Apache-2.0 NOTICE text for Ordewell code is carried in DevWeft's third-party notices.
- ADR-026: Lightpanda is a separate unmodified executable over CDP on loopback, never bundled; its AGPL position is parked for the owner.
- Existing consent prompts (referenced by name, not restated): `browser-manager` "No engine installed, no silent install"; `local-models` "Downloading a model or runtime needs approval showing size and licence"; `plugin-intake` and `skill-intake` intake approvals. `cli` and `web-ui` are the surfaces (consumed capabilities).

## Goals / Non-Goals

**Goals:**

- One notices entry shape for every bundled component, generated from the dependency manifest, readable on CLI and web UI.
- The ADR-028 allowlist enforced as a deterministic CI check over fixture manifests, with disallowed and undetectable licences both failing.
- The release SBOM derived from the same component list as the notices file, so a mismatch fails the gate instead of shipping.
- Terms acceptance as a version-pinned event, required before any optional install, checked by the existing consent prompts rather than new prompt machinery.

**Non-Goals:**

- Choosing the SBOM format or the notices/licence tooling (M1, with review — see proposal "Out of scope" and "Impact").
- Legal review of any licence, or the owner's Lightpanda decision.
- Changes to the prompt wording or flow of `browser-manager`, `local-models`, `plugin-intake` or `skill-intake`; this change supplies the terms content those prompts must include (per proposal "Modified Capabilities: (none)").

## Decisions

### Shared contracts (verbatim from proposal.md)

Owned here:

- The notice entry: `{ name, version, licence: SPDX-id, source, notice?: text, bundled: boolean }`.
- The terms acceptance record: `{ item, version, licence: SPDX-id, termsUrl, acceptedAt, principal }`, stored as an event. It is required before any optional install.

Consumed (summary; the proposal owns the authoritative text):

- The install-consent prompts of `browser-manager`, `local-models`, `plugin-intake` and `skill-intake`.
- `admit()` with the `local` scope (capability `client-api`).
- The CLI and web UI surfaces (capabilities `cli`, `web-ui`).

### Notices file and licence view

The notices file is generated from the workspace dependency manifest at build/release time, one entry per bundled component in the verbatim notice-entry shape above. NOTICE text is copied from the component's own NOTICE file when present (ADR-030 for the pinned Ordewell dependency, ADR-019 for the adapted Ordewell UI components); it is not authored by DevWeft. `devweft about --licences` and the web UI About view render the same file — neither maintains a second list, so the three cannot drift.

### CI licence gate (ADR-028)

The check reuses the allowlist exactly as ADR-028 states it — MIT, Apache-2.0, BSD, ISC, MPL-2.0 pass; anything else needs owner review. It runs on fixture manifests: a disallowed licence (e.g. GPL-3.0-only) fails, an undetectable licence fails, an allowed licence passes. No network and no model calls are involved (ADR-028 CI constraints; ADR-023 matrix at release).

### Release SBOM

Each release publishes an SBOM (ADR-028). The SBOM's component list is compared against the notices file before release; a mismatch fails the release gate. The SBOM format and generator are M1 decisions (proposal "Out of scope"), so this design fixes only the match rule, not the format.

### Install-time terms acceptance

Every optional install or download passes through an existing consent prompt (table below). The prompt shows the item's licence and terms link; on acceptance an event in the verbatim terms-acceptance shape records item, version, licence, terms URL, time and principal, and the install starts only with that record present. Declining writes nothing and changes nothing. Acceptance is version-pinned: a new version of the same item is a new offer requiring fresh acceptance. The check runs behind `admit()` with the `local` scope (capability `client-api`), consistent with the existing local-only approval requirements in `skill-intake` and `plugin-intake`.

| Optional install / download | Consent prompt that shows the terms |
|---|---|
| Browser engine (Playwright Chromium download, Lightpanda binary) | `browser-manager` — "No engine installed, no silent install" |
| Scanner (external scanner binary used by intake) | `skill-intake` — "External scanners behind the port" / sealed scanner execution path |
| Local model runtime | `local-models` — "Downloading a model or runtime needs approval showing size and licence" |
| Local model | `local-models` — "Downloading a model or runtime needs approval showing size and licence" |
| Plugin | `plugin-intake` — intake approval via the shared `skill-intake` path; `skill-intake` — "Low one-click approval" / human review |
| Skill | `skill-intake` — "Low one-click approval" / human review |

### Lightpanda

The Lightpanda decision is parked for the owner (ADR-026; proposal). Until decided, Lightpanda is offered only as an external unmodified binary with its AGPL licence shown, and never appears as a bundled component in the notices file. No design element here depends on the outcome: if bundling is later approved, Lightpanda would enter the notices file through the normal generator.

### Platforms

No platform-specific behaviour: the notices file, licence view, CI check and acceptance records are identical on Linux, macOS and Windows (ADR-023). The optional installs themselves differ per platform (e.g. Playwright browser download paths), but the terms shown and the acceptance record written before them do not.

## Risks / Trade-offs

- [Tooling chosen in M1 could emit a component list that does not map cleanly onto the notice-entry shape] → Mitigation: the shape is fixed here verbatim; the M1 tool choice must produce it or adapt to it.
- [A component's NOTICE obligation is missed because its NOTICE file is not detected] → Mitigation: the completeness scenario fails the check when a bundled component is present but missing; NOTICE presence is asserted per fixture component.
- [An upstream version bump silently inherits a previous acceptance] → Mitigation: acceptance is keyed by item + version; the new-version scenario requires fresh acceptance.
- [Terms links rot or point at the wrong version] → Mitigation: the acceptance record stores the exact terms URL shown, so the audit trail records what the user was offered.

## Open Questions

- None blocking this change. The SBOM format/tool and the notices generator are M1 choices (proposal "Out of scope"); the Lightpanda AGPL decision is the owner's (ADR-026).
