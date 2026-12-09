## Why

Release 0.1 closes M1 (ADR-028). The release gate needs the notices file, an SBOM that matches it, and checksums of the release artefacts. The owner runs the M1 acceptance scenarios 8, 9 and 10 against the integrated build. GitHub #29.

## What changes

- `scripts/release.ts` (Node standard library only):
  - Collects the bundled components from `package-lock.json`, or from the workspace manifests when there is no lockfile.
  - Generates `THIRD-PARTY-NOTICES.md` and a CycloneDX 1.6 JSON SBOM. Both are deterministic: no timestamp and no random serial number.
  - `check` fails when the committed notices file is stale, or when the SBOM and notices disagree, naming the component.
  - `build <out>` runs `npm pack` on `packages/devweft`, then writes the SBOM and `SHA256SUMS` for every artefact.
- `devweft about --licences` prints the notices entries (name, version, licence) from the bundled notices file.
- `docs/operations/RELEASE-0.1-RUNBOOK.md`: the owner's steps and expected evidence for scenarios 8, 9 and 10, plus the gate commands. The owner tags and publishes. No agent does.

## Capabilities

- Modified `third-party-transparency`: deterministic release artefacts and checksums. The web UI About view stays specified but is deferred, because M1 has no web UI (ADR-038 §7).

## Traceability

- PRD DW-001, DW-024. ADR-028, ADR-036, ADR-038.
- EXECUTION.md scenarios 8, 9 and 10. GitHub #29. Owner action OA-11.
- Depends on M1-01 to M1-12, all integrated.

## Out of scope

- Publishing, tagging, GitHub releases and signing: these are owner actions.
- CI wiring: blocked on OA-2.
- Licence-policy CI refusal: M1-02.
- Optional-install terms: M2 and later.
