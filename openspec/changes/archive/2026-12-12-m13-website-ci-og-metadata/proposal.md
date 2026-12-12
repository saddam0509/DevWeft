# Proposal

## Why

M13 shipped the marketing package and living `website` spec, but CI still gates only `packages/web` and the landing HTML lacks Open Graph / Twitter Card tags that ROADMAP website acceptance calls out under metadata. Closing those gaps keeps the public site verifiable on every push without publishing it.

## What Changes

- Add `website:test` and `website:build` steps to the existing CI `check` job (after web UI steps), without any publish/deploy job.
- Add Open Graph and Twitter Card meta tags to the marketing `index.html` (and pin them with tests), using only vision-aligned claims already on the page.
- Update the ROADMAP completion-matrix website row so implementation evidence points at the integrated package, CI gates, and remaining owner-only publication.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `website`: require CI to run the marketing package test and production build on `docs/foundation` / PR pushes; require documented social preview metadata that matches existing accurate claims and does not add telemetry.

## Impact

- `.github/workflows/ci.yml` (check job only)
- `packages/website/index.html` (meta tags)
- `packages/website/test/landing.test.ts` (assertions)
- `ROADMAP.md` (website evidence row)
- Living `openspec/specs/website/spec.md` after archive

No new npm dependencies. No SEA embedding changes. No publication from CI or agents.

## Out of scope

- Owner publication to GitHub Pages / Cloudflare Pages
- Changing brand SVGs or hero composition
- Telemetry, analytics, or third-party social SDKs
- Grok roster cutover (`ops-am-grok-status-delivery` 1.2–1.4)
- REVIEW M10-06 / OA-20

## Owner approval required

None for this slice (no new dependency, ADR change, spend, install, or GitHub settings). Publication remains owner-only per existing DEPLOY.md and ADR-028.

## Traceability

- PRD: DW-001, DW-003, DW-024
- ADRs: ADR-019, ADR-028, ADR-029, ADR-035
- GitHub issue: none yet (create on approve)
- EXECUTION.md scenarios: none directly; supports release documentation / public presence gates in ADR-028
