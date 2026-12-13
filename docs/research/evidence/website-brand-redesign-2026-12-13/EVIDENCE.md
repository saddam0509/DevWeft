# R-J01 website-brand-redesign — evidence note

Date: 2026-12-13 · Task: IMPL R-J01 (Agent Manager `8e73ad0d`) · Worktree:
`r-j01-website-redesign`, branch `task/r-j01-website-redesign`, base `e9d3c39`.
Change: `openspec/changes/website-brand-redesign` (MASTER-PROGRAMME MM-16).
No commit/push/merge/archive by worker. No new dependency, CDN, font or
analytics request introduced.

## What changed (pages + narrative)

- **Global chrome** (`Nav.tsx`, `Footer.tsx`, `index.html`, `App.tsx`):
  dark surfaces now carry a **text wordmark** "DevWeft"; the former
  pine/ochre mark SVGs are no longer referenced in header/hero/footer,
  favicon or `og:image` (references removed; files left on disk, see
  owner-replacement list). Document/OG/Twitter titles follow the §05
  tagline. All eight hash routes kept.
- **Home hero** (`Home.tsx`) per `DESIGN.md` §05: text-wordmark brand
  signal → H1 "One workflow. Many agents. You stay in control." →
  subhead "Coordinate AI coding agents, manage development tasks and
  inspect progress from one workspace — on the providers you already
  use." → unchanged hard-fact line (single local controller / no paid
  DevWeft subscription) → CTAs **Get started** (absolute README on
  `docs/foundation`) and **See it in action** (`#/how-it-works`). The
  original `DevWeft Logo.png` appears once, inside a light Frost inset
  card (`--p-logo-inset-bg`/`--p-logo-inset-ink`, canonical light
  tokens), never directly on dark; a capture-origin note plus updated
  figcaptions label every screenshot "Captured from the current build."
  Below-fold sequence (terminal stage, live task-board fragment, tasks
  capture, woven diagram, principles) is unchanged in claims/order.

## Motion evidence

- `styles.css` gains `--motion-fast|normal|panel|reveal|hero` +
  `--motion-ease` mirroring `brand.tokens.json` (120/180/240/320/650ms,
  `cubic-bezier(0.2,0.8,0.2,1)`). Hero enter runs once at the 650ms
  `hero` token (`rj01-hero-in`, opacity/transform only, `both` fill);
  the retired 450ms `m16-hero-enter` rule was removed so a single rule
  owns `.hero[data-enter]`. Weave panel entrance uses the 320ms
  `reveal` token; CTA hovers and frame lifts use the 120ms `fast`
  token. No rule leaves page content at a resting `opacity:0`.
- Reduced motion: the pre-existing global kill-switch plus the new
  R-J01 block force `animation:none !important` /
  `transition:none !important` under `prefers-reduced-motion: reduce`;
  hero/weave content renders statically in the DOM. All six screenshots
  below were captured with `reducedMotion: 'reduce'` emulated, which
  itself proves the static, fully visible rendering.
- Known pre-existing legacy values NOT retimed by this change (flagged
  for architect): terminal/TUI staggers at `0.45s` and several `0.15s`
  hovers / `1.6s` pulses in the M14–M16 blocks. All remain under
  reduced-motion guards; retiming them to §09 tokens is a possible
  follow-up, not done here to keep claim/test surfaces untouched.

## Checks (exact results, this run)

- `npm run typecheck` — exit 0.
- `npx oxlint --deny-warnings` on the 6 changed `.ts/.tsx` files
  (`Nav.tsx`, `Footer.tsx`, `Home.tsx`, `App.tsx`,
  `home-terminal.test.ts`, `landing.test.ts`) — exit 0, no warnings.
  (One pre-existing `no-useless-escape` in `home-terminal.test.ts` was
  present at HEAD and fixed minimally to pass `--deny-warnings`.)
- `node scripts/check-boundaries.ts` — "boundary check: ok", exit 0.
- `npm run website:test` — 77 tests, 77 pass, 0 fail.
- `npm run website:build` — Vite built 34 modules; `dist/index.html`
  1.36 kB, CSS 34.52 kB (gzip 5.14 kB), JS 265.66 kB (gzip 80.20 kB);
  `DevWeft Logo.png` and all six `product/*.png` captures present in
  `dist/`.
- `openspec validate website-brand-redesign --strict` — "Change
  'website-brand-redesign' is valid", exit 0 (zero warnings).
- PNG integrity: `sha256sum "packages/website/public/DevWeft Logo.png"`
  = `39cbd985…4020b1c`, matching the digest pinned by
  `brand-parity.test.ts` (untouched).

## Screenshots

Playwright (headless Chromium, already in `node_modules`) against
`npx vite preview --host 127.0.0.1 --port 4180 --strictPort` started
**from `packages/website`** (running it from the repo root serves 404
because Vite resolves `dist/` relative to the project root). Port 4180
only; preview stopped afterwards (`4180` free; owner's 4173 preview
verified still HTTP 200 after the run).

| File | Page | Viewport |
|---|---|---|
| `home-1280.png` | `#/` | 1280×900 |
| `home-390.png` | `#/` | 390×844 |
| `how-it-works-1280.png` | `#/how-it-works` | 1280×900 |
| `how-it-works-390.png` | `#/how-it-works` | 390×844 |
| `get-started-1280.png` | `#/get-started` | 1280×900 |
| `get-started-390.png` | `#/get-started` | 390×844 |

All six were visually inspected: text wordmark in header at both
widths (Menu button at 390), §05 hero + CTAs, PNG only inside the
light inset, "Captured from the current build." labelling, no
horizontal overflow.

## Architect review corrections (2026-12-13, second pass)

1. **Mobile gutter** — root cause: `.hero { padding: var(--space-4) 0 }`
   is declared after `.wrap` at equal specificity, and the shorthand
   zeroed the wrap inline gutter on the same element
   (`hero hero-split wrap`). Fix: `.hero` padding is now
   `var(--space-4) var(--space-3)` (same token as the header/wrap).
2. **Vertical rhythm** — `.hero .lede` `margin-top: var(--space-2)`,
   `.hero .hero-fact` and `.hero .cta-row` `margin-top: var(--space-3)`,
   `.capture-note` `margin-top: var(--space-2)` (§04 4px scale, both
   widths; scoped to `.hero` so other pages' `.lede` is untouched).
3. **Duplicate wordmark removed** — the hero's `brand-signal` text is
   gone; the header wordmark carries the brand on dark. The now-unused
   `.hero .brand-signal*` rules remain in the legacy M14 block (flagged).
4. **Logo placement** — removed from the Home hero entirely; placed
   once, smaller (160px), inside the light Frost inset in an
   `.oss-brand-block` figure on the Open source page with a caption
   stating the §02 rule. PNG bytes untouched (digest re-verified).
5. Decisions (a) "See it in action" and (b) no favicon/`og:image`
   until an approved emblem — accepted by architect, unchanged.

Re-captured all 6 screenshots (same paths, port 4180,
`reducedMotion: 'reduce'`) plus a motion set for Home:
`home-1280-motion.png`, `home-390-motion.png` (`*-motion.png`),
captured with `reducedMotion: 'no-preference'` after a 1500ms settle;
computed style confirmed `animationName: rj01-hero-in`,
`animationDuration: 0.65s`, `opacity: 1`. Re-inspected: gutter present
at 390 on every captured page, rhythm clear at both widths, no hero
wordmark duplicate, no hero logo inset. Preview stopped (4180 free;
owner 4173 untouched, HTTP 200). Post-correction checks: typecheck 0,
oxlint 0, boundaries ok, website:test 77/77, website:build 0 (34
modules), openspec validate --strict 0.

## Assets needing owner replacement

1. `packages/website/public/brand/devweft-mark.svg` — old pine/ochre
   art; no longer used in header/hero/footer/favicon/OG. Needs an
   owner-approved simplified vector emblem to replace it.
2. `packages/website/public/brand/devweft-wordmark.svg` — same; needs
   an owner-approved light wordmark derivative. Until then the site
   ships **no favicon and no `og:image`** (honest interim per §02: no
   traced PNG, no invented emblem). Owner approval restores both.
3. Fresh product captures under `public/product/` after the Web UI
   redesign (MM-14) — existing real captures kept and labelled
   "captured from the current build" for now; nothing fabricated.

## Decisions flagged for architect review

- Home secondary CTA changed from the First-10-minutes guide to
  "See it in action" → `#/how-it-works`, per `DESIGN.md` §05 hero
  pairing. The absolute First-10-minutes URL remains linked from
  GetStarted/OpenSource (unchanged, test-pinned there). The two
  brand-visual guards in `home-terminal.test.ts` / `landing.test.ts`
  were updated to pin the text wordmark + light inset + retired-SVG
  absence; all claim/CTA/token guards are otherwise intact.
- Favicon/`og:image` references removed rather than repointed (see
  above) — visible metadata change, recorded for owner/architect.
