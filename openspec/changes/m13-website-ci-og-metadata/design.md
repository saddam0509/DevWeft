# Design

## Context

See proposal.md — Why. M13 left `@devweft/website` with a local `website:test` / `website:build` surface and DEPLOY.md owner publication. CI already runs `web:build` / `web:test` then the licence gate; marketing is absent. Landing `index.html` has title + description but no OG/Twitter tags. ROADMAP website row still says implementation evidence pending.

## Goals / Non-Goals

**Goals:**
- Fail CI when the marketing package regresses (tests or static build).
- Ship static social preview tags that mirror the existing accurate description.
- Refresh ROADMAP evidence language without claiming owner publication is done.

**Non-Goals:**
- Adding a Pages/Cloudflare deploy workflow.
- Changing hero layout, brand SVG art, or React/Vite pins.
- Dynamic absolute `og:url` / `og:image` hosting URLs (owner sets the public origin at publish time).

## Decisions

1. **CI placement:** Add `website:test` then `website:build` in the existing `check` job immediately after the web UI steps and before the licence gate. Rationale: same Node 24 install already paid for; marketing build is independent of the SEA web-UI manifest. Alternative considered: separate job — rejected as extra minutes for a tiny package.
2. **Meta tags in source `index.html`:** Static tags in Vite HTML entry so production `dist/index.html` inherits them without a React effect. Absolute `og:image` deferred; optional relative image path may point at `/brand/devweft-mark.svg` for hosts that resolve site-relative previews. Alternative: React Helmet — rejected (new dependency / SSR complexity).
3. **Description equality:** Require `og:description` === existing `meta name="description"` so claims cannot drift. Twitter description mirrors the same string.
4. **ROADMAP wording:** Implementation evidence cites package, archive, CI gates; acceptance still lists owner publication and installed visual checks.

## Risks / Trade-offs

- [CI time] → Mitigation: marketing build is small; keep steps after web so npm ci remains once.
- [Relative og:image ignored by some crawlers] → Mitigation: document in DEPLOY.md that owners may set absolute URLs when publishing; tests do not require absolute `https://` image URLs.
- [False CI green if scripts rename] → Mitigation: assert workflow YAML contains the exact `npm run website:test` and `npm run website:build` strings in the landing or a thin repo-level test; prefer asserting in `landing.test.ts` via reading `../../.github/workflows/ci.yml` from the package test (path stable) or a dedicated small check under `scripts/` — simplest: extend `landing.test.ts` to read the workflow from repo root via `join(pkgDir, '../..', '.github/workflows/ci.yml')`.

## Migration Plan

1. Land meta tags + tests locally.
2. Add CI steps.
3. Update ROADMAP row.
4. No rollback beyond reverting the workflow steps; site remains unpublished.

## Open Questions

None. Absolute public origin for `og:url` stays owner-set at publication (already out of scope).
