# Website preview QA — 2026-12-12

Loopback visual QA of the live Vite preview against **rendered** pages.
Browser content was treated as untrusted data (read-only inspection; no
page-instructed navigation, no external writes, no tunnel, no publish).

| Field | Value |
|---|---|
| Preview URL | `http://127.0.0.1:4173/` (127.0.0.1 only) |
| Preview state at start | **Up** — `HTTP 200`, title `DevWeft — Many agents. One mission.` |
| Source inspected | `packages/website` (`src/App.tsx`, `src/styles.css`, `index.html`, `public/brand/*.svg`) + rendered DOM |
| Browser | Playwright 1.65.1 / Chromium headless (via `npx playwright` 1.65.1; repo pin 1.65.2 present) |
| Evidence dir (main repo) | `docs/research/evidence/website-preview-qa-2026-12-12/` |
| Script cwd | `/tmp/devweft-website-qa/` (`qa.mjs`, `qa2.mjs` — not committed) |
| Verdict | **PASS with defects** — site is functional and accessible at desktop/tablet; 3 actionable defects below, none blocking the preview. No redesign proposed. |
| Task | AM `665616ae` (IMPL-WEBSITE-QA), claimed `in_progress` |

## What the page actually is

A single-page static landing (no router, no header/nav element, no forms):

- Hero: brand mark + `DevWeft`, one `h1` ("Many agents. One mission, woven on
  your machine."), one lede paragraph, two CTAs, one dominant SVG visual
  (plan/build/review → controller) with a figcaption.
- Proofs: three `article`s (Local-first / Provider-neutral / Human ownership).
- Footer: wordmark SVG + `Apache-2.0 · Open source · No tracking on this site`.

There are **no** `/docs`, `/install`, or other routes — `vite preview` SPA
fallback serves this same page (200) for every probed path. Any "nav/docs link"
expectation beyond the two CTAs does not exist in the current build.

## Checks performed (rendered, not source-only)

### Load, console, network — PASS

- `GET /` → 200 on desktop 1440, tablet 768, mobile 390, narrow 320.
- **Zero** console errors, **zero** console warnings, **zero** failed
  requests, **zero** external requests during page load (no telemetry —
  matches ADR-035 claim).
- Perf (loopback, local): first paint 24 ms, FCP 72 ms, DOMContentLoaded 38 ms.
  HTML transfer 839 B; JS bundle 222.73 kB (gzip 69.81 kB), CSS 2.70 kB.
- Brand SVGs load (`naturalWidth` > 0, `complete: true`) at every viewport.

### CTAs / links — PASS (with note D3)

Rendered links (2):

| # | Text | Href | HEAD check |
|---|---|---|---|
| 1 | Get started — read the README | `https://github.com/saddam0509/DevWeft/blob/docs/foundation/README.md` | 200 |
| 2 | First 10 minutes guide | `https://github.com/saddam0509/DevWeft/blob/docs/foundation/docs/operations/FIRST-10-MINUTES.md` | 200 |

- Both open in the same tab (no `target`/`rel`) — acceptable for docs CTAs;
  see D3 (low).
- No in-page nav, docs index, or install-command block exists to test;
  install guidance lives behind CTA #1. If product wants an on-page install
  snippet, that is a product change, not a QA defect here.

### Responsive — PASS except D1

| Viewport | Horizontal overflow | Proof grid | Notes |
|---|---|---|---|
| 1440×900 desktop | none (`scrollW == clientW`) | 3 columns | weave labels legible (~24 px rendered) |
| 768×1024 tablet | none | 2 + 1 wrapped | weave labels ~18 px, legible |
| 390×844 mobile | none | 1 column stacked | **D1: weave SVG labels ~4–6 px, illegible** |
| 320×700 narrow | none | 1 column | CTA wraps to 2 lines (74 px tall), still fits; D1 worse (~3–4 px) |
| 720 proxy (200% zoom proxy) | none | — | no 2-D scroll observed |

### Accessibility basics — PASS except D1/D2

- `<html lang="en">`, viewport meta present, exactly **one** `h1`, then
  `h2`×3 in order (no skipped levels). Landmarks: `main`×1, `footer`×1,
  `section`×2, `figure`×1; `header`/`nav`×0 (by design — see D3 note).
- Brand mark `img alt=""` with `role="img"` + `aria-label` (correct: label
  is exposed, empty alt avoids duplication). Weave SVG: `role="img"` +
  descriptive `aria-label`; figcaption restates it in text. Wordmark `img`
  has `alt="DevWeft wordmark"`.
- Contrast (computed, WCAG AA needs 4.5:1 normal text):

  | Pair | Ratio | Verdict |
  |---|---|---|
  | Primary CTA `#f7faf5` on `#123524` | 12.78:1 | AAA |
  | Secondary CTA `#1b4630` on `#eef2ec` | 9.44:1 | AAA |
  | Lede `#3d4f42` on `#eef2ec` | 7.74:1 | AAA |
  | Figcaption `#d9a441` on `#123524` | 5.98:1 | AA |
  | SVG "build"/"one writer" `#d9a441` on `#123524` | 5.98:1 | AA (size fails visual legibility instead — D1) |

- Focus: primary CTA `:focus-visible` = 2 px solid ochre outline (verified
  via keyboard Tab + screenshot). **Secondary CTA has no styled focus** —
  falls back to browser default 1 px `outline: auto` (D2).
- Tap targets: primary CTA 304×50 px (pass). Secondary CTA 199×**24 px**
  tall — below the 44 px comfortable target; it is an inline text link, so
  record as low-severity adjacent to D2.
- Reduced motion: CSS `@media (prefers-reduced-motion: reduce)` present in
  served stylesheet; no elements animate by default (0 animated elements,
  0 under reduced-motion emulation). No auto-playing media.
- No-JS: with JavaScript disabled the page shows only the `<noscript>`
  notice ("DevWeft needs JavaScript enabled…") and an empty `#root` —
  acceptable for a React SPA landing; documented in `index.html`.

### Existing gates (re-run, unchanged source)

- `npm run website:test` — **12/12 pass**.
- `npm run website:build` — **pass** (93 ms; same asset hashes as preview:
  `index-Bx_9qYdw.js`, `index-P3pxz3RF.css`). `dist/` is gitignored.

## Defects (actionable; no fixes applied in this task)

### D1 — Weave-panel SVG text illegible on phones · Medium

- **Evidence:** `screenshots/mobile-390-full.png`, `screenshots/narrow-320-full.png`;
  `raw-results-2.json` (rendered label sizes: 390 px → "controller" ≈6 px,
  "plan/build/review" ≈5 px, "one writer" ≈4 px; 320 px → 3–4 px).
- **Root cause (source, confirmed against render):** fixed `viewBox="0 0 640 220"`
  with 13–17 unit fonts scaled down to a 214 px-wide (390 viewport) /
  144 px-wide (320) SVG. The `aria-label` + figcaption carry the meaning for
  assistive tech, so this is a *visual* legibility defect, not a missing-label one.
- **Suggested IMPL (small, no redesign):** at ≤480 px either (a) hide the
  in-SVG `<text>` labels and rely on the existing figcaption, or (b) swap to a
  stacked/portrait viewBox variant with larger relative fonts. Add a rendered
  check (320/390 screenshot) to `packages/website/test` coverage if the
  architect wants a regression gate. File: `packages/website/src/App.tsx` +
  `src/styles.css` only.

### D2 — Secondary CTA has no styled `:focus-visible` · Low–Medium

- **Evidence:** `screenshots/narrow-320-focus2.png` (browser-default outline);
  `raw-results-2.json` (`outlineStyle: auto`, 1 px) vs primary CTA
  (`2px solid rgb(217,164,65)`). CSS only styles `.cta:hover/:focus-visible`.
- **Suggested IMPL:** extend the focus rule to `.cta-secondary:focus-visible`
  (same ochre outline + offset). One-rule change in `src/styles.css`.
  Consider padding the secondary link toward a ≥40 px tall target while there.

### D3 — No nav/header landmark; CTAs leave the site · Low (product call, not a bug per se)

- **Evidence:** rendered landmarks `header:0, nav:0`; both links are external
  GitHub docs in the same tab. For a one-page landing this is consistent with
  the brand-first brief in `App.tsx` comments, but a reviewer expecting
  "navigation" will not find it.
- **Suggested IMPL (only if product wants it):** add a minimal `<header><nav>`
  (brand → `#proofs` anchor, README, First-10-minutes) or explicitly accept
  the no-nav design in the living spec. Do not invent routes — probed
  `/docs`, `/install`, `/getting-started`, `/about` all fall back to the
  landing page, so any future deep link must be built, not assumed.

### D4 — Social preview image is site-relative · Low (publish-time)

- **Evidence:** `og:image` = `/brand/devweft-mark.svg` (not absolute);
  `twitter:card` = `summary`. Already noted in `packages/website/docs/DEPLOY.md`
  ("owner may set absolute URLs at publish time"). Recorded here so the
  publish checklist carries it; no code defect at preview stage.
- Also probed: `/brand/*.svg` serve correctly (200, `image/svg+xml`).

## Screenshots (this directory, `screenshots/`)

| File | Shows |
|---|---|
| `desktop-1440-viewport.png` / `-full.png` / `-full-scrolled.png` | Hero + proofs + footer (1440) |
| `desktop-1440-focus.png` | Primary CTA keyboard focus (ochre outline) |
| `desktop-1440-nojs.png` | JavaScript-disabled fallback |
| `tablet-768-viewport.png` / `-full.png` | 768 reflow (proofs 2+1) |
| `mobile-390-viewport.png` / `-full.png` | 390 stacked layout; D1 visible in full |
| `mobile-390b-focus2.png` | Secondary CTA focus at 390 |
| `narrow-320-viewport.png` / `-full.png` / `-focus2.png` | 320 reflow, CTA wrap, D2 |
| `zoom720-viewport.png` | 720 px reflow proxy |

Machine-readable detail: `raw-results.json` (pass 1: viewports, landmarks,
links, images, contrasts, routes probed, perf) and `raw-results-2.json`
(pass 2: 320/390 SVG label sizes, secondary focus, no-JS).
Screenshots total ~1.7 MB — kept as local evidence; do not commit binaries
without architect approval (this report + JSON summaries are the commitable
record). `PREVIEW.md` in this directory predates this QA (preview provenance).

## Method notes / limits

- Headless Chromium only; no real-device, screen-reader, or Lighthouse run.
  Contrast computed from rendered `getComputedStyle` values (WCAG luminance).
- CTA destinations checked with Node `fetch` HEAD (200/200); GitHub blob
  pages were not rendered in-browser.
- No site source was modified. Build was re-run to confirm the previewed
  `dist/` hashes reproduce; `dist/` remains gitignored.

## Skills applied

- `browser-testing-with-devtools` — loaded; applied its workflow (rendered
  DOM/console/network inspection, screenshot verification, a11y tree checks,
  clean-console standard) via Playwright CLI as permitted by the task
  fallback (`skills: e2e-testing or browser-testing if available; else
  playwright CLI`). Chrome DevTools MCP server was not used; Playwright
  provided the equivalent rendered-page evidence.
- `graphify` — loaded; used `graphify query` before reading website source
  to locate `packages/website/src/App.tsx` / `main.tsx`.
- Playwright CLI fallback as instructed: `npx playwright` (1.65.1) +
  repo-pinned `playwright` 1.65.2 package in `/tmp/devweft-website-qa`.
