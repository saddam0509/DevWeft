# Quality 5.1 — Playwright viewport/theme matrix (website-v2-story task 5.1)

Repo-local harness that drives the **production-built** marketing site
(`npm run website:build` output in `packages/website/dist`) over loopback
with Playwright. Brief: WEB-06/QA-20.

## Matrix

- **Viewports:** 320, 390, 768, 1024, 1280, 1440 (both themes)
- **Themes:** dark (dark-first default) and light (stored `devweft-theme`
  seeded before first paint, matching `theme.ts` resolution)
- **Routes:** `#/` (home story) and `#/learn` (M9)
- **Reduced motion:** at 320 and 1440 — asserts `prefers-reduced-motion`
  applies, zero CSS animations resolve, and the H1 stays visible
- **Keyboard traversal:** at 320 and 1440 — asserts the skip link is the
  first focusable element and every Tab stop shows a visible focus
  indicator (`:focus-visible`, solid outline, or shadow)
- **Fallback engines:** Firefox and WebKit legs in addition to Chromium
- **Overflow guard:** `scrollWidth > clientWidth + 1px` on every leg

## axe leg — unavailable, recorded honestly

`axe-core` is **not an installed dependency** of this repo (it is not in
`packages/*/package.json` and not in `node_modules`) and this task allows
no new dependency. The axe leg is therefore recorded as `unavailable`
with that reason in `report.json` — never as a pass. The hand-rolled
a11y probes above (keyboard order, visible focus, `<html lang>`, single
`<main>`, reduced motion) are the measured substitute. Adding axe-core
is a follow-up that needs its own dependency approval.

## Run

```sh
npm run website:build
node packages/website/test/quality-5-1/run.mjs   # writes report.json + screenshots under out/
DEVWEFT_Q51_BROWSER=1 node --test packages/website/test/quality-5-1.test.ts
```

`run.mjs` serves `dist/` on `127.0.0.1` only (loopback guard refuses any
other host), asserts the page makes no non-loopback requests, and writes
scratch evidence (`report.json`, per-leg screenshots) to
`test/quality-5-1/out/` — not committed binaries. Engines that fail to
launch are recorded as `unavailable` with the reason; a leg failure
exits 1.

## Evidence of a real run (2026-12-15, this host)

Playwright 1.65.2 (the existing `packages/devweft` dependency), browsers
from the local `~/.cache/ms-playwright` install:

| Engine | Version | Legs | Result |
|---|---|---|---|
| chromium | (headless shell) | 30 | all pass |
| firefox | 159.0 | 30 | all pass |
| webkit | 27.2 | 30 | all pass |

90 legs run, 0 failed. First run caught a harness bug (missing `return`
on the viewport legs) — 72 legs failed with a destructure error before
the fix; the reduced-motion and keyboard legs passed even then, which
is how the bug was localized. Screenshots were written per leg to the
scratch output dir and are not committed.

The always-on test (`quality-5-1.test.ts`) pins the matrix definition
and the harness safety properties; the report test runs only under
`DEVWEFT_Q51_BROWSER=1` and fails if no real report exists.
