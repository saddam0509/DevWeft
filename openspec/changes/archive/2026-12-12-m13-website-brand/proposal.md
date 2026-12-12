# Proposal

## Why

ROADMAP's completion matrix still lists **Website and brand** as approved with no implementation evidence. Release acceptance requires original brand assets and a verified React marketing site ready for free static hosting; the owner has authorised website development under the continuous mandate.

## What Changes

- Add a private workspace package `packages/website` (React 19 + Vite, same pins as `@devweft/web`) for the public marketing site; its build output is **not** copied into the SEA.
- Amend ADR-029 to allow an optional private `packages/website` alongside `packages/devweft` and `packages/web` (marketing site only; not SEA-embedded).
- Ship original SVG wordmark/mark assets (no third-party logos; no AI-default purple/glow look).
- Landing page: brand-first hero, one headline, one supporting sentence, one CTA group, dominant visual; WCAG-oriented structure; accurate claims from VISION/README only.
- Document free-host deploy steps (e.g. GitHub Pages / Cloudflare Pages) without publishing.
- Root scripts: `website:build` / `website:test` (or equivalent) so CI/check can verify the production build.

## Capabilities

### New Capabilities

- `website`: public marketing site and brand assets (static React build, not the local product UI)

### Modified Capabilities

- (none — ADR-029 is an ADR amendment recorded in design; living product UI specs unchanged)

## Impact

- New `packages/website` (+ root workspace scripts)
- ADR-029 amendment text
- Docs: free-host instructions (README or `docs/operations/`)
- No SEA / `packages/web` product-shell behaviour change
- Dependencies: reuse exact React/Vite pins already approved for `packages/web` (OA-16); no new library names without licence review

## Out of scope

- External publication, DNS, paid hosting, analytics/telemetry
- OA-20 / M10-06 claim release
- Grok roster cutover (`ops-am-grok-status-delivery` 1.2–1.4)
- Reworking the local `packages/web` product UI
- Mermaid licence exceptions (OA-19)

## Owner approval required

None beyond the standing authorisation for website development. ADR-029 amendment is a scoped layout note for that authorised work (no new unpaid dependency names; React/Vite already OA-16). External publication remains owner-gated.

## Traceability

- PRD: DW-001, DW-003, DW-024
- ADRs: ADR-019, ADR-028, ADR-029 (amend), ADR-035 (no telemetry)
- GitHub: #106
- ROADMAP.md: Website and brand row
- EXECUTION.md: release acceptance / public website readiness (not a runtime EXECUTION scenario)
