# Tasks: website-brand-redesign (R-J01)

- [x] 1.1 Text wordmark on dark: `src/components/Nav.tsx` + `Footer.tsx` drop mark-SVG `<img>`, present "DevWeft" text; `src/pages/Home.tsx` hero signal becomes text wordmark + §05 H1/subhead + Get started / See it in action CTAs + capture-origin note; `index.html` titles/OG follow, favicon + og:image references to old mark removed. Proved by `npm run website:test` (updated brand guards).
- [x] 1.2 Light logo inset: Home renders original PNG once inside a Frost-surface inset (canonical light tokens), clear space, honest alt; PNG bytes untouched (parity digest). Proved by `brand-parity.test.ts` + `website:build`.
- [x] 1.3 Motion tokens: `src/styles.css` gains `--motion-*` mirroring `brand.tokens.json`; hero enter 650ms one-shot, entrances 320ms, tabs/rails 180ms, hover 120ms, standard easing; reduced-motion forces off with content in DOM. Proved by `website:test` reduced-motion guards + manual screenshot evidence.
- [x] 1.4 Update brand-visual test guards only (`test/home-terminal.test.ts`, `test/landing.test.ts`) to pin text wordmark / inset / retired-SVG absence; claim, CTA and token guards unchanged. Proved by full `website:test` green.
- [x] 1.5 Checks: `npm run typecheck`; `npx oxlint --deny-warnings` on changed files; `node scripts/check-boundaries.ts`; `npm run website:test`; `npm run website:build`; `openspec validate website-brand-redesign --strict` (zero warnings). Record exact counts in evidence note.
- [x] 1.6 Screenshots: Playwright vs `vite preview` :4180 (not 4173) — Home + two pages at 1280 and 390, saved under `docs/research/evidence/website-brand-redesign-2026-12-13/`; stop preview afterwards. List retired mark SVGs for owner replacement in the evidence note.
- [x] 1.7 Finish: claim task finished via Agent Manager; report to architect session 92f67aac (pages changed, narrative outline, motion + reduced-motion evidence, files, check counts, screenshot paths, owner-replacement assets, Skills applied). No commit/push/archive by worker.

### Slice 2 — remaining pages (R-J01, architect brief 2026-12-13)

- [x] 2.1 Page rhythm: every page section keeps the `.wrap` inline gutter (no `padding: … 0` shorthand after `.wrap` at equal specificity — the slice-1 `.proofs` defect class); `.page` lede-to-content gap is an explicit token margin on every route.
- [x] 2.2 Legacy motion cleanup: remove `.brand-signal*` CSS; give every hover transition the `--motion-fast`/`--motion-ease` token and every one-shot entrance the `--motion-reveal` token; add `--motion-loop`/`--motion-blink` tokens mirroring the ambient thread-flow/cursor replays; delete the duplicate thread-flow keyframe (`arch-thread-flow` superseded by `arch-thread-flow-m16`); one token-driven rule per behaviour. Reduced-motion blocks keep forcing animation/transition off with content in the DOM.
- [x] 2.3 Platforms honesty (OA-20): macOS card/note state only what is proven — Linux is the verified-on-hardware platform; macOS L1/L2 evidence is GitHub-runner CI, not a real Mac; Windows stays L0. No claim of verified macOS/Windows behaviour. Claim guards updated to pin the new wording; all other claim guards intact.
- [x] 2.4 Checks: `npm run typecheck`; `npx oxlint --deny-warnings` on changed files; `node scripts/check-boundaries.ts`; `npm run website:test`; `npm run website:build`; `openspec validate website-brand-redesign --strict` (zero warnings). Record exact counts in the evidence note.
- [x] 2.5 Screenshots: `vite preview` :4180 (not 4173, run from `packages/website`) — every page at 1280 and 390 with `reducedMotion: 'reduce'` plus Home motion captures at both widths, saved under `docs/research/evidence/website-brand-redesign-2026-12-13/`; visually inspect; stop preview afterwards and confirm 4180 free / 4173 untouched.
- [x] 2.6 Report: send the slice-2 report (pages changed, rhythm/motion summary, Platforms wording, check counts, screenshot paths, Skills applied) to architect session `92f67aac`. No commit/push/merge by worker.

### Slice 3 — narrative copy (R-J01, architect brief 2026-12-13)

- [x] 3.1 §01/§05 voice rewrite of How it works, Audiences, Architecture, Providers, Platforms, Open source and Get started: plain, confident, concrete product copy — benefit first, mechanism second; no invented features, numbers, customers or testimonials.
- [x] 3.2 Named defects fixed: Audiences lede loses its requirement language; Audiences no longer repeats the Students copy in rail detail + band; Platforms detail panel no longer duplicates its label ("Linux: Linux is…").
- [x] 3.3 Claim guards updated only where copy legitimately changed; every factual claim stays true and guarded (incl. slice-2 Platforms OA-20 honesty wording intent); list every changed claim-guarded sentence in the report.
- [x] 3.4 Checks: `npm run typecheck`; `npx oxlint --deny-warnings` on changed files; `node scripts/check-boundaries.ts`; `npm run website:test`; `npm run website:build`; `openspec validate website-brand-redesign --strict` (zero warnings). Record exact counts.
- [x] 3.5 Screenshots: `vite preview` :4180 (not 4173, run from `packages/website`; stop only the started PID) — every page at 1280 and 390 with `reducedMotion: 'reduce'` plus Home motion captures at both widths; visually inspect; confirm 4180 free / 4173 untouched.
- [x] 3.6 Report: send the slice-3 report to architect session `92f67aac`, including every sentence changed on a claim-guarded line. No commit/push/merge by worker.

### Slice 3 review fixes (R-J01, architect brief 2026-12-13)

- [x] 3.7 Audiences single presentation: rail + detail panel only (band cards deleted); panel carries the VISION line verbatim as a subtitle with a styled title lead-in, verb kicker and the one contextual link. Guards updated to pin the single-panel structure; line fragments unchanged.
- [x] 3.8 Footer brand column: capped `minmax(14rem, 22rem)` first track so the licence line never collapses at 1280; stacked below 48rem unchanged. Verify every page footer at 1280 and 390.
- [x] 3.9 Checks + screenshots: same suite as 3.4; re-capture audiences and every touched page at 1280 and 390 (reduced motion) plus Home motion pair; inspect; stop only the started preview PID.
- [x] 3.10 Report: send the review-fix report to architect session `92f67aac`. No commit/push/merge by worker.

Final: lean-architect review + archive (not worker scope).
