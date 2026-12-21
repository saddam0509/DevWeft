## Decisions

- **Fonts self-hosted.** Geist and Geist Mono as woff2 with `font-display: swap`. A CDN would add a network call (ADR-035).
- **Gate threshold 0.** The gate element is the page wrapper, so a ratio above 0 cannot fire on a long page. Per-module in-view hooks still pause off-screen motion.
- **Chart data.** The checkpoint x is the lane fill's right end: `132 + fill * 3.4` (track is 340 units). A test pins this.
- **Graph.** Five equal nodes at one y with equal gaps; no fan-out edge from Workers to Verified (the flow is linear: Workers → Review → Verified).
- **Storyboard.** Below 600 px it keeps the scroll-snap track by design; 2 columns from 600 px, 3 from 900 px.
- **Projects table.** Rows turn into label/value cards from 721 to 1099 px; the wide table stays from 1100 px; the phone layout is unchanged.

## Not done

- No visual regression suite. Evidence is browser screenshots (Chromium, local) and unit tests that read source.
- Graphify is not installed in the sandbox, so the graph was not refreshed.
