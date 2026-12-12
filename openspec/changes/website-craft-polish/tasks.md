# Tasks

## 1. Hygiene — remove placeholder scaffolding

- [ ] 1.1 Delete `packages/website/src/pages/PlaceholderPage.tsx` and remove any remaining import/usage from `router.tsx` / `App.tsx`. Verify with `rg PlaceholderPage packages/website/src` → no matches, and `npm run website:test` still green for router coverage.
- [ ] 1.2 Remove both duplicated `.placeholder-panel` CSS blocks (and orphaned “placeholder pages” comments) from `packages/website/src/styles.css`. Verify `rg placeholder-panel packages/website` → no matches; `npm run website:build` exits 0.

## 2. Progressive TerminalStage + home craft

- [ ] 2.1 Upgrade `packages/website/src/components/TerminalStage.tsx` to progressively reveal serve → lease → status → human-merge lines (CSS staggered animation and/or tiny React index). Keep vision-scoped copy only. Under `prefers-reduced-motion: reduce`, show all lines static. Verify new/updated unit or DOM test asserts progressive class/attributes when motion allowed and full static lines when reduced-motion mocked; `npm run website:test` green.
- [ ] 2.2 Enrich home product `app-frame` chrome in `Home.tsx` + `styles.css` (status strip / muted live cue) without fake metrics/stars/testimonials. Keep real PNGs from `PRODUCT_ASSETS`. Verify home test still finds dashboard screenshot alt text and asserts no star-rating / testimonial strings; `npm run website:test` green.
- [ ] 2.3 Update `packages/website/docs/DESIGN.md` motion/visuals sections for progressive terminal + app-frame chrome rules (anti-slop unchanged). Verify DESIGN.md still lists banned violet/Google Fonts/telemetry and the eight hash routes.

## 3. Interactive explainers (providers, platforms, architecture)

- [ ] 3.1 Add interactive provider lane controls to `Providers.tsx` (+ CSS): free / subscription / metered / local with `aria-pressed` and an `aria-live` detail panel covering dynamic worker selection; unknown price = paid; no free-forever promise. Verify providers test activates each lane and checks detail text; keyboard focus asserted; `npm run website:test` green.
- [ ] 3.2 Upgrade `Platforms.tsx` (+ CSS) into a structured Linux / macOS / Windows honesty matrix with Windows L0 / reduced isolation called out. Optional highlight on focus. Verify platforms test names all three OS and Windows L0 wording; `npm run website:test` green.
- [ ] 3.3 Polish `ArchitectureDiagram.tsx` keyboard-complete hub: ensure step buttons remain operable without pointer, pressed state exposed, reduced-motion disables decorative thread motion only. Verify architecture test walks steps by click/keyboard API and reduced-motion path; `npm run website:test` green.
- [ ] 3.4 Light craft pass on `HowItWorks.tsx`, `Audiences.tsx`, `OpenSource.tsx`, `GetStarted.tsx` copy/layout only (one idea per section, DESIGN.md messaging spine, absolute GitHub CTAs). No new routes. Verify existing route/integration tests still pass; claims grep finds no free-forever / testimonial / star strings.

## 4. Integration gates and docs

- [ ] 4.1 Add or extend `packages/website` tests covering: no PlaceholderPage in router; progressive terminal reduced-motion; provider lanes; platforms Windows L0. Run `npm run website:test` and `npm run website:build` — both exit 0.
- [ ] 4.2 Run `openspec validate website-craft-polish --strict` and fix any delta issues. Tick remaining tasks in this file that are done.
- [ ] 4.3 Update `PROJECT-STATUS.md` and `SESSION-HANDOVER.md` with M15 craft polish status, website branch tip, preview URL, and that OA-20 remains blocked. Verify both files mention `website-craft-polish` and preserved OA-20.

## Workflow follow-up

- Architect reviews the website branch diff, merges into `docs/foundation`, pushes both branches (never force), archives the change, closes the M15 GitHub issue if opened.
- Rebuild loopback preview (`website:build` + `vite preview`) for owner review; do not publish publicly.
