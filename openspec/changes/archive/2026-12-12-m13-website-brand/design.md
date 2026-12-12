# Design

## Context

See proposal.md — Why. ADR-029 currently names only `packages/devweft` and `packages/web` (SEA-embedded). ROADMAP requires a separate public marketing site with original brand assets. `packages/web` is the local product UI served by `devweft serve`; mixing marketing routes into it would risk SEA bloat and confuse product vs public surfaces.

## Goals / Non-Goals

**Goals:**
- Private `packages/website` that produces a static React production build verifiable in-repo
- Original SVG brand assets under that package (or `packages/website/public/`)
- Brand-first landing composition aligned with product vision copy
- Free-host instructions that do not publish anything
- ADR-029 amendment documenting the third private package and the “not SEA-embedded” rule

**Non-Goals:**
- Live deployment, CDN, custom domain
- Shared runtime code with `packages/web` beyond pinned dependency versions
- New analytics, cookies, or telemetry (ADR-035)

## Decisions

1. **Third private package `packages/website`** over embedding marketing pages in `packages/web`.
   - Alternatives: (a) `website/` at repo root without workspace — weaker typecheck/CI coupling; (b) second Vite entry inside `packages/web` — easy to accidentally SEA-copy the marketing bundle.
   - Rationale: ADR-029 already separates browser packages; SEA copy path stays `packages/web` only.

2. **Reuse exact React 19 / Vite / TypeScript pins from `@devweft/web` (OA-16).**
   - No new UI libraries in this change. Lucide/Motion optional only if already licensed and needed; default is plain React + CSS variables (no purple-on-white / cream-terracotta AI defaults).

3. **Brand assets are hand-authored SVG** (wordmark + simple mark), Apache-2.0, no third-party logos.
   - Raster export (PNG) optional for host favicon if generated from SVG in-repo without new deps (or document a one-command convert if a tool is already present). Prefer SVG-first.

4. **Landing content from VISION/README only** — no unverified capability claims.
   - Hero budget: brand, one headline, one supporting sentence, one CTA group (e.g. Get started → README / install docs), one dominant visual plane.

5. **ADR-029 amendment** (same file): add bullet for optional private `packages/website`; clarify SEA asset copy remains `packages/web` only. Title may stay “two-package” historically or note “core two + optional marketing”.

6. **Platform:** static build is OS-agnostic; free-host docs cover Linux/macOS/Windows for local `npm run website:build`.

## Risks / Trade-offs

- [ADR-029 text drift] → Keep amendment minimal; cite ROADMAP website row and OA-16 pins.
- [Marketing claims overreach] → Spec requires claims only from VISION/README; tests assert key phrases / absence of “guaranteed free forever”.
- [SEA accidentally embeds website] → SEA script and design forbid copying `packages/website` dist; add a check or comment in `scripts/sea.ts` / tasks.
- [Design slop] → Spec requires brand-first hero and forbids shipping a coming-next-style placeholder as the whole site.

## Migration Plan

1. Scaffold package + scripts on `task/*` branch.
2. Assets + landing + tests + build.
3. ADR-029 amendment + free-host doc.
4. Architect archives OpenSpec after review; no production publish.

Rollback: delete `packages/website` and revert ADR/doc/script lines; no data migration.

## Open Questions

None that block specs or tasks. Exact accent colour tokens are an implementation choice within the anti-slop constraints.
