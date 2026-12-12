# Tasks

## 1. Design contract and foundation shell

- [x] 1.1 Write `packages/website/docs/DESIGN.md` with the locked tokens from `design.md` D2 (bg/surface/ink/muted/accent hex, sharp radius, Plex system stacks, anti-slop bans, route map, messaging spine). Verify file exists and lists all five colour tokens plus the Google Fonts ban.
- [x] 1.2 Replace `packages/website/src/styles.css` with tokenised dark pine/ochre system matching DESIGN.md; keep `prefers-reduced-motion` kill-switch. Verify `rg "fonts.googleapis|0c1210|d9a441" packages/website/src/styles.css` shows tokens and no Google Fonts.
- [x] 1.3 Add hash router + shared chrome: `src/router.tsx`, `src/components/{Shell,Nav,Footer,SkipLink}.tsx`, wire `App.tsx` to render Shell. Verify keyboard focus reaches nav and `#/how-it-works` swaps page content without full reload. Files: `packages/website/src/**`. Test: extend `test/landing.test.ts` or add `test/router.test.ts` asserting route ids.
- [x] 1.4 Copy verified screenshots into `packages/website/public/product/` from `docs/research/evidence/first-10-minutes-2026-12-11/{dashboard,setup-detect}-1440-dark.png`. Verify both files exist under `public/product/` and are referenced by at least a constant in `src/assets.ts`.

## 2. Home and what-it-is

- [ ] 2.1 Implement `src/pages/Home.tsx`: split hero (brand + h1 + one hard fact + CTA group + app-frame with dashboard screenshot), lede from VISION only. Verify brand-level name outside nav-only text; primary/secondary CTAs are absolute GitHub `docs/foundation` URLs. Test asserts CTA hrefs.
- [ ] 2.2 Add `src/components/TerminalStage.tsx` CSS terminal mock (dw serve / lease / review lines, blinking cursor; static under reduced-motion) and place on Home or How-it-works. Verify accessible name mentions ongoing work; test checks for `.terminal-stage` or role.

## 3. How it works and audiences (parallel-safe after §1)

- [ ] 3.1 Implement `src/pages/HowItWorks.tsx` with pinned-chapters style steps: install/serve → plan task → worker runs in checkout → human review/merge. Copy only from README/VISION. Verify four steps present; reduced-motion shows all steps static. Test: route `#/how-it-works` content markers.
- [ ] 3.2 Implement `src/pages/Audiences.tsx` for students, independent developers, professional teams using VISION audience lines only. Verify three audience headings; no invented testimonials. Test: markers for each audience id.

## 4. Architecture, providers, platforms (parallel-safe after §1)

- [ ] 4.1 Implement `src/pages/Architecture.tsx` with interactive weave/hub (hover or step control) describing local controller + plan/build/review; cite one-writer store. Verify interaction changes visible state and CSS disables animation under reduced-motion. Test: architecture landmark + `data-interactive` or button control exists.
- [ ] 4.2 Implement `src/pages/Providers.tsx` explaining free/subscription/metered/local and dynamic worker/merit selection without free-forever promises. Verify copy contains “local” and does not contain “forever free” / “guaranteed free”. Test: string assertions.
- [ ] 4.3 Implement `src/pages/Platforms.tsx` naming Linux, macOS, Windows and disclosing Windows L0 / reduced isolation per README. Verify all three OS names and an L0 disclosure string. Test: string assertions.

## 5. Open source and get-started (parallel-safe after §1)

- [ ] 5.1 Implement `src/pages/OpenSource.tsx`: Apache-2.0, no telemetry, no mandatory paid DevWeft subscription, human ownership of merges. Verify licence name and “no telemetry” appear. Test: string assertions; footer GitHub link `https://github.com/saddam0509/DevWeft`.
- [ ] 5.2 Implement `src/pages/GetStarted.tsx` with install outline pointing at README + First 10 minutes absolute GitHub URLs; optional fenced command sample from README (no secrets). Verify both CTA hrefs match living website spec. Test: CTA href pin.

## 6. Integration tests, build, docs status

- [ ] 6.1 Expand `packages/website/test/` so `npm run website:test` covers: all routes reachable, CTA GitHub absolutes, no fonts.googleapis/analytics hosts in built or source HTML/CSS, DESIGN tokens in CSS, product screenshot path present, one main landmark on home. Verify `npm run website:test` exits 0.
- [ ] 6.2 Run `npm run website:build` and confirm `packages/website/dist/index.html` + assets; spot-check OG tags still present and accurate. Verify build exit 0.
- [ ] 6.3 Update `packages/website/README.md` and `docs/DEPLOY.md` for multi-route hash hosting notes (no publish). Verify docs mention hash routes and owner-only publish.
- [ ] 6.4 Run `openspec validate website-premium-redesign --strict` and update `PROJECT-STATUS.md` + `SESSION-HANDOVER.md` with M14/#108 status. Verify validate exits 0.

## Workflow follow-up

- Review the `website/premium-redesign` branch diff against DESIGN.md and specs; merge into `docs/foundation` after acceptance.
- Archive the OpenSpec change after review; run `openspec validate --all --strict`.
- Owner publishes when ready (`DEPLOY.md`); do not publish from agents/CI.
