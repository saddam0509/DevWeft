# Proposal

## Why

The current `@devweft/website` landing is a single thin page: brand hero, one SVG diagram, three principle cards. It does not explain what DevWeft is, for whom, how it works, why it is suitable, how to use it, or why open-source/local-first matters. Owner feedback rejects it as basic / AI-slop versus a modern developer-tool marketing site. The public site must teach the product before publication remains an owner gate.

## What Changes

- Expand the marketing package into a multi-route explainer site (hash or path routing without new npm dependencies) that covers: what it is, for whom, how it works, architecture, providers and dynamic worker selection, multi-OS support, open-source/free benefits, and get-started with GitHub CTAs.
- Replace the editorial paper/pine single-viewport look with a locked design system (dark terminal developer vibe, brand-aligned pine/ochre tokens, sharp radius, IBM Plex system stack or self-hosted — no Google Fonts CDN per ADR-035).
- Show real product UI and TUI: reuse verified screenshots from `docs/research/evidence/first-10-minutes-2026-12-11/` and CSS/SVG terminal animations that show coding/work in progress; no invented metrics, customers, or reviews.
- Add interactive/infographic sections (architecture flow, worker selection, provider lanes) with motion that respects `prefers-reduced-motion`.
- Keep CI `website:test` / `website:build`, OG/Twitter accuracy, no telemetry, no SEA embed, no automatic publication.
- Author `packages/website/docs/DESIGN.md` as the worker-facing colour/type/layout contract so parallel OpenCode tasks share one anti-slop bar.

## Capabilities

### New Capabilities

- (none — behaviour stays under the existing marketing website capability)

### Modified Capabilities

- `website`: elevate from a single accurate landing page to a premium multi-section explainer with design-system contract, product-truth visuals, interactive architecture/provider education, and multi-route navigation — while preserving accuracy, a11y, CI, OG, and no-telemetry constraints.

## Impact

- Code: `packages/website/**` (src, public assets, tests, DESIGN.md, DEPLOY.md updates as needed).
- Specs: `openspec/specs/website/spec.md` (delta in this change).
- Dependencies: **none new** — stay on React 19 + Vite pins matching `packages/web`; no react-router, animation libraries, analytics, or font CDNs. Fonts via system stack or Apache-2.0 self-hosted files under `public/fonts/` only.
- Product binary: unchanged (marketing build still not SEA-embedded).
- Git: implementation lands on dedicated branch `website/premium-redesign`; OpenSpec planning on `docs/foundation` / change folder; owner merges to `main` later; publication still owner-only.

## Out of scope

- Publishing/deploying the site to any host or changing DNS.
- Embedding the marketing site in the SEA binary.
- Changing product web UI (`packages/web`) behaviour beyond copying verified screenshots into marketing assets.
- New npm dependencies, paid services, OmniRoute/DSH config, or telemetry.
- OA-20 / M10-06 claim release; release-gate owner acceptance (#29 / OA-11/15/17).

## Owner approval required

- None for this change if implementation stays within existing pins and self-hosted/system fonts (no new dependency, no spend, no publish).
- Publication of the built site remains an existing owner action (`packages/website/docs/DEPLOY.md`).

## Traceability

- PRD: DW-001, DW-003, DW-024
- ADR: ADR-019, ADR-023, ADR-028, ADR-029, ADR-035; vision principles from `docs/product/VISION.md`
- GitHub issue: #108 (M14 premium marketing website explainer redesign; successor to closed #106/#107)
- EXECUTION.md scenarios: none (marketing surface; not controller execution)
