# Tasks: website-brand-redesign (R-J01)

- [x] 1.1 Text wordmark on dark: `src/components/Nav.tsx` + `Footer.tsx` drop mark-SVG `<img>`, present "DevWeft" text; `src/pages/Home.tsx` hero signal becomes text wordmark + §05 H1/subhead + Get started / See it in action CTAs + capture-origin note; `index.html` titles/OG follow, favicon + og:image references to old mark removed. Proved by `npm run website:test` (updated brand guards).
- [x] 1.2 Light logo inset: Home renders original PNG once inside a Frost-surface inset (canonical light tokens), clear space, honest alt; PNG bytes untouched (parity digest). Proved by `brand-parity.test.ts` + `website:build`.
- [x] 1.3 Motion tokens: `src/styles.css` gains `--motion-*` mirroring `brand.tokens.json`; hero enter 650ms one-shot, entrances 320ms, tabs/rails 180ms, hover 120ms, standard easing; reduced-motion forces off with content in DOM. Proved by `website:test` reduced-motion guards + manual screenshot evidence.
- [x] 1.4 Update brand-visual test guards only (`test/home-terminal.test.ts`, `test/landing.test.ts`) to pin text wordmark / inset / retired-SVG absence; claim, CTA and token guards unchanged. Proved by full `website:test` green.
- [x] 1.5 Checks: `npm run typecheck`; `npx oxlint --deny-warnings` on changed files; `node scripts/check-boundaries.ts`; `npm run website:test`; `npm run website:build`; `openspec validate website-brand-redesign --strict` (zero warnings). Record exact counts in evidence note.
- [x] 1.6 Screenshots: Playwright vs `vite preview` :4180 (not 4173) — Home + two pages at 1280 and 390, saved under `docs/research/evidence/website-brand-redesign-2026-12-13/`; stop preview afterwards. List retired mark SVGs for owner replacement in the evidence note.
- [x] 1.7 Finish: claim task finished via Agent Manager; report to architect session 92f67aac (pages changed, narrative outline, motion + reduced-motion evidence, files, check counts, screenshot paths, owner-replacement assets, Skills applied). No commit/push/archive by worker.

Final: lean-architect review + archive (not worker scope).
