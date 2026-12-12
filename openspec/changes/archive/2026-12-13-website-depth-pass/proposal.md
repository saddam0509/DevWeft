# Proposal

## Why

M14/M15 delivered a hash SPA and craft polish, but the marketing site still reads thin for a developer/AI product: only two product PNGs, no live HTML UI fragments, no TUI mission-control surface, and explainer pages lack dealt moments. Owner feedback rejected the site as basic; ROADMAP row 9 still needs a publish-ready visual depth bar before owner publication.

## What Changes

- Expand `public/product/` with verified dark 1440 screenshots from existing evidence packs (tasks, providers, settings, command palette, setup) — no invented captures.
- Add live HTML UI fragments inside `app-frame` chrome (dashboard strip / task board / provider lane mock) so screens show working product UI, not only static PNGs.
- Add a TUI mission-control stage (CSS/HTML board mock with progressive “work in progress” lines) alongside TerminalStage — local CSS motion only; no third-party GIF/video hosts.
- Give each explainer page one dealt moment (pinned-chapters, picture-develops, or progressive reveal) under the locked DESIGN.md motion rules and `prefers-reduced-motion`.
- Strengthen Architecture / Providers interactive visuals (pulsing hub threads, lane detail panels) without new dependencies.
- Update DESIGN.md visuals section for the gallery + live fragments; keep pine/ochre anti-slop tokens.
- Add deterministic `website:test` coverage for asset inventory, fragment markers, and reduced-motion static content.

## Capabilities

### New Capabilities

- (none)

### Modified Capabilities

- `website`: add requirements for verified product gallery depth, live HTML app-frame fragments, TUI stage, and per-page dealt moments while preserving existing claim/CTA/telemetry fences.

## Impact

- Package: `packages/website/` (assets, pages, components, styles, tests, `docs/DESIGN.md`).
- Branch: `website/premium-redesign` then merge to `docs/foundation`.
- No SEA embed of marketing output (ADR-029 fence unchanged).
- No new npm dependencies; no Google Fonts; no analytics.

## Out of scope

- Public static-host publication (owner-only).
- New colour system or router library.
- Third-party GIF/CDN media or paid assets.
- Product web/TUI feature work outside the marketing package.
- OA-20 / M10-06 claim release.

## Owner approval required

None for this change (no new dependency, spend, protected GitHub setting, or public publish). Publication remains owner-only after the depth pass.

## Traceability

- PRD: DW-001, DW-003, DW-024
- ADRs: ADR-019, ADR-028, ADR-029, ADR-035, ADR-036
- GitHub: #110
- EXECUTION.md: scenario 10 (release/documentation surface) — marketing readiness only; does not accept the release
