## 1. Audit

- [x] 1.1 Screenshot every route at 320, 390, 760, 1280 and 1440 px in dark and light; list horizontal overflow and tiny text.
- [x] 1.2 Probe computed fonts: find faces other than Geist (buttons, inputs, code).
- [x] 1.3 Probe the quota-relay bars: inline `scaleX(0.62)` but computed transform `none`; cause is the motion gate stuck on "paused".

## 2. Fixes

- [x] 2.1 Self-host Geist and Geist Mono (`public/fonts`, OFL-1.1); controls and code inherit.
- [x] 2.2 Motion gate threshold 0 (`motion.ts`). Test in `foundation-v2.test.ts` fails with 0.1.
- [x] 2.3 Quota relay: checkpoint lane and x; Provider A bar empty after reset. Test in `modules-m1m2.test.ts`.
- [x] 2.4 Orchestration graph: one even row, chips in one column. Test in `modules-m1m2.test.ts`.
- [x] 2.5 App-frame bar styles, student storyboard grid, Subscriptions composer labels, `.flow small` size, wrapping bars below 30 rem, planned terminal slot height.
- [x] 2.6 Screenshot gallery: 30 rem columns, full-size link, bar text 0.8125 rem. Test in `screenshot-gallery.test.ts`.
- [x] 2.7 Nav label `Security & honesty` (was the literal `&amp;`); test updated.
- [x] 2.8 Web UI Projects table: cards from 721 to 1099 px (`packages/web/src/styles.css`).
- [x] 2.9 Text no longer uses the button fill `--p-accent` as its colour (3.4:1 in dark); it uses `--p-link`. Test in `foundation-v2.test.ts`.
- [x] 2.10 The motion gates (paused, reduced) no longer flatten the quota relay bars and checkpoint, which hold data in an inline transform. Lane labels shortened (`limit · resets 15:00`, `standby · reset done`) so they fit the SVG edge. Tests in `foundation-v2.test.ts` and `modules-m1m2.test.ts`.

## 3. Verify

- [x] 3.1 `npm run website:test` 206 tests, 0 fail; website build ok.
- [x] 3.2 Final audit at five widths, both themes: no overflow at 760 px or wider; at 320/390 only the student swipe track (by design).
- [x] 3.5 Second audit, all 9 pages at 390/760/1280 px in both themes (54 views, reduced motion): no overflow, no text under 12 px, no contrast failure. Two known false positives of the script: the gradient wordmark and the light screenshot bar.
- [x] 3.3 Owner views the site on a real phone and a real desktop browser. Not done here (Chromium in a Linux VM only). — CLOSED by owner 2026-12-31 without this step (website work continues on the `website` branch).
- [x] 3.4 Graphify refresh: `graphify update .` on 2026-12-28 (Windows host)
