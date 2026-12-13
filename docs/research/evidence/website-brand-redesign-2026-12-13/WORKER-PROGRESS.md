# R-J01 Website redesign — worker progress

## Task
IMPL R-J01 (P1): redesign marketing website on owner brand (MM-16, workstream J).
Branch: task/r-j01-website-redesign | Base: e9d3c39 (docs/foundation)
Change: website-brand-redesign (OpenSpec)
Agent Manager task id: 8e73ad0d (claimed)
Architect report target: session 92f67aac

## Scope (from task)
1. Rework narrative per DESIGN.md §05; keep claims truthful; keep content-guard tests; keep routes.
2. Restrained motion per §09; prefers-reduced-motion fully honoured.
3. Static-host ready; no server/CDN/external font/analytics.
4. Keep real captures in public/product/; label as captured from current build.
5. WCAG 2.2 AA: skip link, visible focus, keyboard nav.
6. Logo rules §02 STRICT: PNG untouched, light-inset only; dark surfaces = TEXT wordmark; do not trace PNG/invent emblem; stop using old pine/ochre mark SVGs in header+hero, list for owner replacement.
7. Tokens: only brand.tokens.json `--p-*` projection already in styles.css.

## Files allowed
packages/website/* (src, public, test, docs/DESIGN.md), openspec/changes/website-brand-redesign/*, docs/research/evidence/website-brand-redesign-2026-12-13/*

## NOT to edit
packages/web, packages/devweft, brand.tokens.json, root DESIGN.md, ADRs, PROJECT-STATUS, SESSION-HANDOVER, MASTER-PROGRAMME, ROADMAP, AGENTS.md. No commit/push/merge/archive.

## Implementation plan
- [ ] OpenSpec change: proposal, design, tasks, website delta; openspec validate --strict zero warnings
- [ ] Nav.tsx: text wordmark on dark (remove devweft-mark.svg from header)
- [ ] Footer.tsx: text wordmark (remove devweft-wordmark.svg)
- [ ] Home.tsx: §05 hero tagline/subhead; text wordmark brand signal
- [ ] styles.css: hero enter 650ms (§09 hero token); text wordmark styles; keep reduced-motion kill-switch
- [ ] Update conflicting brand-visual tests (home-terminal, landing) to assert text wordmark
- [ ] npm run typecheck, npx oxlint --deny-warnings, node scripts/check-boundaries.ts, npm run website:test, npm run website:build, openspec validate --strict
- [ ] Playwright screenshots @1280 & @390 for Home + 2 pages via vite preview :4180; stop preview; save to evidence folder
- [ ] Finish Agent Manager task + send_session report to 92f67aac

## Notes
- Existing tests pin CTA hrefs (README_URL, FIRST_10_URL) and hero-fact claims — keep those.
- Old pine/ochre mark SVGs (public/brand/devweft-mark.svg, devweft-wordmark.svg) must be listed for owner replacement; not traced/replaced by me.

## Status 2026-12-13 (resume)
- [x] OpenSpec change created + strict-valid (incl. post-implementation re-validate)
- [x] Nav/Footer/Home text wordmark; §05 hero/CTAs; light PNG inset; capture labelling
- [x] styles.css motion tokens (hero 650ms, reveal 320ms, fast 120ms); retired 450ms m16 hero rule; reduced-motion kill-switch intact; screenshots captured with reducedMotion=reduce
- [x] Brand-visual test guards updated; claim guards intact; 77/77 pass
- [x] typecheck 0, oxlint --deny-warnings 0 (6 files), boundaries ok, website:build ok
- [x] Screenshots: 6 PNGs under docs/research/evidence/website-brand-redesign-2026-12-13/ (Home + How it works + Get started @1280/@390); preview on 4180 stopped, check port free; owner 4173 untouched (HTTP 200)
- [x] EVIDENCE.md written (owner-replacement assets listed)
- [ ] Next: finish Agent Manager task 8e73ad0d + send_session report to 92f67aac (no commit/push/archive by worker)

## Architect correction pass (2026-12-13)
- [x] 1. Mobile gutter: `.hero` padding `var(--space-4) 0` wiped `.wrap` gutter (equal specificity, later shorthand). Fixed to `var(--space-4) var(--space-3)`.
- [x] 2. Vertical rhythm: `.hero .lede` margin-top space-2; `.hero .hero-fact`/`.cta-row` space-3; capture-note space-2.
- [x] 3. Duplicate hero wordmark removed (header carries brand).
- [x] 4. Logo inset removed from Home hero; placed once smaller (160px) in light Frost inset on Open source page (`.oss-brand-block` + caption). PNG untouched.
- [x] Decisions a/b kept. Tests updated (hero no wordmark/inset asserts; OpenSource inset asserts).
- [x] Re-ran typecheck/oxlint/boundaries/website:test 77-77/website:build/openspec strict — all exit 0.
- [x] Re-captured 6 reduced-motion screenshots + home-{1280,390}-motion.png (no-preference, 1500ms settle, heroAnim rj01-hero-in 0.65s opacity 1). Preview 4180 stopped; 4173 untouched.
- [ ] Next: send correction report to 92f67aac (message). No commit/push/merge.

## Slice 2 (2026-12-13)
- [x] Synced worktree: `git merge --ff-only docs/foundation` (7a2804d -> e382c7d); root tasks.md moved here as WORKER-PROGRESS.md (kept out of git).
- [x] 2.1 Rhythm: `.proofs` gutter fixed (`padding: var(--space-4) var(--space-3)`); `.page .lede { margin-bottom: var(--space-3) }` owns the lede-to-content gap on every route (Get started / Open source previously had no owner).
- [x] 2.2 Motion legacy cleanup in styles.css: `.brand-signal*` rules removed; every `0.15s ease` hover transition -> `var(--motion-fast) var(--motion-ease)`; every `0.45s`/`0.5s` one-shot entrance -> `var(--motion-reveal) var(--motion-ease)` (delays expressed as token multiples preserving the 0.55s/0.45s/0.15s/0.2–0.8s cadence); ambient replays tokenized via new `--motion-loop` (1.6s) / `--motion-blink` (1.1s) (hub pulse 2.4s -> loop token); duplicate `arch-thread-flow` rule + `@keyframes` deleted (single owner `arch-thread-flow-m16`). Also removed now-unused `.brand-mark` / `.footer-wordmark` SVG sizing. No `0.15s`/`0.45s` literals remain.
- [x] 2.3 Platforms (OA-20): Linux card = "only OS verified on real hardware today"; macOS = "exercised on GitHub macOS runners in CI; not yet verified on a real Mac"; lede + Windows note aligned ("macOS levels are CI-only evidence"). Guards in architecture-providers.test.ts pin new wording + forbid old "proven" phrasing; all other claim guards intact.
- [x] 2.4 Checks (post-resume re-run): typecheck 0; oxlint --deny-warnings (styles.css, Platforms.tsx, architecture-providers.test.ts) 0; boundaries ok; website:test 77/77 pass 0 fail; website:build 0 (34 modules); openspec validate website-brand-redesign --strict 0.
- [x] 2.5 Screenshots: 8 pages x {1280,390} reducedMotion=reduce + home-{1280,390}-motion.png (no-preference, 1500ms settle, rj01-hero-in 0.65s opacity 1) in this folder; visually inspected home-390, platforms-1280, get-started-390, how-it-works-390, audiences-1280, architecture-390, providers-390, open-source-390, home-1280-motion. Preview 4180 stopped; owner 4173 untouched (HTTP 200).
- [x] 2.6 Slice-2 report sent to architect 92f67aac (Agent Manager message 494). No commit/push/merge.

## Slice 3 (2026-12-13)
- [x] Fast-forwarded docs/foundation (3542f6e) before copy work.
- [x] 3.1 Voice rewrite: HowItWorks, Audiences, Architecture (+ ArchitectureDiagram step copy — same page surface), Providers, Platforms, OpenSource, GetStarted rewritten benefit-first in §01/§05 voice. No features, numbers, customers or testimonials invented; all guarded facts retained.
- [x] 3.2 Defects: Audiences lede now "One platform for everyone: first-timers get a guided path in, experienced developers get the full keyboard-first workspace — nobody gets a lesser version."; Students rail detail no longer repeats the band line (band lines kept verbatim, detail is its own sentence); Platforms detail prefix "{title}: {detail}" now reads cleanly because details no longer start with the OS name ("The only OS verified…", "Seatbelt at L1…", "The honest exception…").
- [x] 3.2b Audiences detail rewrite: Students / Independent / Professional details rewritten as concrete next-step sentences (no band echo). Audiences band `line` strings unchanged (VISION verbatim guards pass).
- [x] 3.3 Guards updated only where copy legitimately changed: /single writer/i -> /owns the store/ (+ doesNotMatch single writer), /your approval/i -> /you approve the work/i, /dynamic/i -> /re-derived on every dispatch/ (x2), /Dynamic worker selection/ -> /Every lane goes through the same two steps/ (+ doesNotMatch), /Windows is the honest exception…/ -> /The honest exception…/ (+ doesNotMatch). All other claim guards untouched; Platforms OA-20 phrases retained verbatim ("only OS verified on real hardware", "exercised on GitHub macOS runners in CI", "not yet verified on a real Mac", "macOS levels are CI-only evidence", "L0 only", "reduced isolation", "no L1 or L2").
- [x] 3.4 Checks: typecheck 0; oxlint --deny-warnings 0 (7 pages + ArchitectureDiagram + 3 tests); boundaries ok; website:test 77/77 pass 0 fail; website:build 0 (34 modules; CSS 35.60 kB gzip 5.16, JS 266.60 kB gzip 80.97); openspec validate website-brand-redesign --strict 0.
- [x] 3.5 Screenshots: 8 pages x {1280,390} reducedMotion=reduce + home-{1280,390}-motion.png (no-preference, 1500ms settle, rj01-hero-in 0.65s opacity 1) in this folder; visually inspected audiences-390, platforms-1280, get-started-390, home-1280-motion, providers-1280, architecture-390. Preview :4180 started by this session (parent PID 2104006) and stopped by PID only; owner 4173 untouched (HTTP 200).
- [x] 3.6 Slice-3 report sent to architect 92f67aac with every changed claim-guarded sentence listed. No commit/push/merge.

## Slice 3 review fixes (2026-12-13)
- [x] 3.7 Audiences single presentation: deleted `.audience-bands` block (3 duplicate cards) from Audiences.tsx; rail + one detail panel only. Panel now carries: kicker "Audience 1 of 3", verb kicker, h2 title, subtitle `.audience-line` rendering `<span class="audience-line-lead">{title}: </span>{lineBody}` (full VISION sentence visually verbatim, lead-in styled not a second title), own detail sentence, one contextual link (`href={active.linkHref}`). Kept: `line` field verbatim (VISION guards), added `lineBody` (sentence minus leading "Title: " — fragments identical). Guards: how-it-works-audiences pins `data-audience={active.id}` + forbids `data-audience={audience.id}` + pins audience-line/-lead; craft-polish M15 audience test retitled to single-panel wording, `href={audience.linkHref}` -> `href={active.linkHref}`, forbids `audience-bands`. VISION fragments unchanged. CSS: `.audience-rail-detail.audience-band` accent top border + `.audience-line` (ink, 1.0625rem) + `.audience-line-lead` (600). Band CSS rules left in place (now unreferenced by markup, harmless).
- [x] 3.8 Footer brand column: `.footer-bar` grid-template-columns `1fr auto` -> `minmax(14rem, 22rem) 1fr` (brand capped 22rem=352px, links take remainder). Measured all 8 pages: 1280 -> cols "352px 728px", brand p 352x85px (wordmark + ~2 body lines, was ~1 word wide); 390 -> single 342px column stacked (media ≤48rem unchanged). No footer copy/href changes (Footer.tsx header comment only).
- [x] 3.9 Checks re-run: typecheck 0; oxlint --deny-warnings 0 (Audiences, Footer, 2 tests); boundaries ok; website:test 77/77 pass 0 fail; website:build 0 (34 modules; CSS 35.84 kB gzip 5.20, JS 266.66 kB gzip 80.96); openspec validate website-brand-redesign --strict 0. Screenshots re-captured: 8 pages x {1280,390} reducedMotion=reduce + home-{1280,390}-motion (no-preference, 1500ms settle, rj01-hero-in 0.65s opacity 1) with footer geometry measured per page; overflow=false everywhere. Visually inspected audiences-390 (single panel, VISION line as subtitle, no second Students card), audiences-1280, how-it-works-1280 (footer brand column reads "Apache-2.0 · Open source · No tracking on this site" across two lines, links right). Preview :4180 (vite PID 2141116, parent shell 2141068 from pid file) stopped by PID only; owner 4173 untouched (HTTP 200), 4180 free.
- [x] 3.10 Review-fix report sent to architect 92f67aac. No commit/push/merge.
