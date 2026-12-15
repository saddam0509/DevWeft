# Quality 5.2 — Lighthouse budgets and bundle budget (website-v2-story task 5.2)

Repo-local harness on the **production-built** marketing site
(`npm run website:build` output in `packages/website/dist`), loopback
only. Brief: WEB-06. Spec: `Website performance budget` — p75
LCP ≤ 2.5s, INP ≤ 200ms, CLS ≤ 0.1, JavaScript per route ≤ 120 KB gzip.

## Legs

- **Lighthouse leg — attempted, recorded honestly.** `lighthouse` is
  **not an installed dependency** of this repo (absent from
  `packages/*/package.json` and `node_modules`) and this task allows
  no new dependency, so on this host the leg is recorded
  `unavailable` with that reason in `report.json` — never as a
  measured pass, and no scores are faked. The runner attempts it
  first (resolves the package, drives it against the loopback
  origin); when a follow-up task installs lighthouse, the same
  runner records real LCP/CLS audits. (INP is not lab-measurable in
  Lighthouse by design; the interaction leg below is its proxy.)
- **Lab legs (always run).** Chromium (existing Playwright dep)
  `PerformanceObserver` over each representative route (`#/` home,
  `#/learn` M9): `largest-contentful-paint` and buffered
  `layout-shift` (CLS excludes shifts after recent input),
  installed via `addInitScript` before navigation so early entries
  are captured; then a `Tab` keypress and a click on the first
  focusable control drive the `event` timing observer, whose max
  duration is recorded as the **INP proxy**. Lab values on one host
  are **not field p75** — the report says so plainly. An unmeasured
  metric is a violation, never a pass.
- **Bundle leg.** Every `.js` file under `dist/` is gzipped
  (`node:zlib`) and charged against the 120 KB gzip per-route
  budget. The site ships one bundle, so per-file is the route-level
  charge available offline.

## Thresholds

| Metric | Budget |
|---|---|
| LCP (p75) | ≤ 2500ms |
| INP (p75) | ≤ 200ms |
| CLS (p75) | ≤ 0.1 |
| JavaScript per route (gzip) | ≤ 120 KB |

## Run

```sh
npm run website:build
node packages/website/test/quality-5-2/run.mjs   # writes report.json under out/
DEVWEFT_Q52_BROWSER=1 node --test packages/website/test/quality-5-2.test.ts
```

`run.mjs` serves `dist/` on `127.0.0.1` only (loopback guard refuses
any other host), fails a leg on any non-loopback request, and writes
scratch evidence (`report.json`) to `test/quality-5-2/out/` — not
committed binaries. Exit codes: 0 = every leg that ran passed
(unavailable Lighthouse recorded, not failed), 1 = a leg failed,
2 = usage/config error (e.g. no production build).

The always-on test (`quality-5-2.test.ts`) pins the thresholds, the
assessors (over-budget, unmeasured, negative, at-limit), the gzip
measure, the loopback guard, and the runner's honest-Lighthouse
properties; the report test runs only under `DEVWEFT_Q52_BROWSER=1`
and fails if no real report exists.

## Evidence of real runs (2026-12-15, this host)

Production build (`website:build`, Vite): one JS bundle,
`assets/index-*.js` 328.53 kB raw / **97.61 kB gzip** — inside the
120 KB per-route budget (the bundle leg measures 96,731 bytes by
`node:zlib` gzip, matching Vite's figure), status `ok`.

| Leg | Route | LCP | CLS | INP proxy | Result |
|---|---|---|---|---|---|
| lab | `#/` home | 176ms | 0 | 24ms (click) | ok |
| lab | `#/learn` | 72ms | 0 | 16ms (click) | ok |
| bundle | 1 JS file, 96,731B gzip ≤ 122,880B | — | — | — | ok |
| lighthouse | — | — | — | — | `unavailable` (not installed; see above) |

3 legs run, 0 failed across repeated runs. Three harness defects
were caught by the always-on assessor + real runs before the clean
results: the interaction selector matched the CSS `<link>` (click
timed out), hover `mouseover` noise inflated the proxy, and the
Event Timing default `durationThreshold` (104ms) dropped every fast
interaction — now `durationThreshold: 0`, interaction types only.
The first cold run on home also swallowed the synthetic drive once
(an unmeasured INP correctly failed that leg); the runner retries
the drive once when the observer is still empty, and still records
`unmeasured` as a violation if both drives produce nothing. Lab
values are single-host measurements, **not field p75** and not
Lighthouse scores.
