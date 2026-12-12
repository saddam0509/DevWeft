# Proposal

## Why

M14 shipped an explainer SPA on `packages/website`, but craft is still too thin for a developer-tool marketing bar: static terminal lines, leftover PlaceholderPage scaffolding, duplicated CSS, and pages that read as outline copy rather than interactive product education. The owner rejected the prior marketing output as basic / AI-slop and asked for a premium, development-vibe site that teaches what DevWeft is, for whom, how it works, why it is free/open-source, and how providers / OS / architecture fit — with real UI frames and terminal-in-progress motion. M15 raises craft inside the locked DESIGN.md system without new dependencies or public publish.

## What Changes

- Upgrade TerminalStage to a progressive “work in progress” reveal (CSS/React, reduced-motion → static) that shows serve → lease → status → human merge.
- Enrich product UI frames (dashboard / setup) with developer chrome (status strip, live session cue) while keeping real evidence screenshots — no stock art, no invented metrics.
- Deepen interactive explainer surfaces: Architecture hub (keyboard + step progress), Providers lane selector for free/sub/metered/local + dynamic worker selection copy, Platforms OS honesty matrix, How-it-works chapter progress, Open-source / Get-started clarity.
- Remove dead `PlaceholderPage` and duplicate placeholder CSS blocks left from M14 merges.
- Extend DESIGN.md craft rules (motion moments, infographic rules, anti-slop gate) and add deterministic tests for progressive terminal, interactive lanes, and reduced-motion fallbacks.
- Keep hash SPA, pine/ochre tokens, absolute GitHub CTAs, no telemetry, no Google Fonts, no new npm dependencies.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `website`: add requirements for progressive terminal education, interactive provider/platform/architecture explainers, and removal of placeholder route scaffolding from the production marketing surface.

## Impact

- Code: `packages/website/src/**` (pages, TerminalStage, ArchitectureDiagram, styles, tests), `packages/website/docs/DESIGN.md`.
- Branch: continue on dedicated `website/premium-redesign` (website-only), then merge reviewed result into `docs/foundation`.
- APIs / SEA / product web UI: unchanged. Marketing package remains private and not SEA-embedded (ADR-029).
- Dependencies: none new (ADR-028). No public host publish (owner-only).

## Out of scope

- Publishing to GitHub Pages / Cloudflare Pages / any public host.
- New fonts CDN or paid font licences; optional self-host of Apache-2.0 IBM Plex only if files are added under `public/fonts/` with notice (not required for M15).
- Third-party GIF hosts, analytics, testimonials, star ratings, customer logos, invented metrics.
- Changes to `packages/web` product UI or SEA packaging.
- OA-20 / M10-06 claim release; release tags; `main` merge.

## Owner approval required

None for this change (no new dependency, spend, protected GitHub setting, or public publish). Lease holder may approve and apply under the continuous-development mandate. Public website publication remains owner-only (ROADMAP / OA publish checklist).

## Traceability

- PRD: DW-001, DW-003, DW-024
- ADRs: ADR-019, ADR-021, ADR-023, ADR-028, ADR-029, ADR-035, ADR-036
- GitHub issue: none yet (create `#109` M15 website craft polish when opening IMPL)
- EXECUTION.md scenarios: marketing/education surface only (no numbered product scenario change)
