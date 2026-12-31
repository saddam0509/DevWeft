## Why

The owner asked (2026-12-21) for a website that uses the real solution images, with proper animation and flows that anyone can follow. Review of the `website` branch found three gaps:

- The shipped screenshots came from an empty demo (two Draft tasks), yet alt text and captions described "ten agent-run tasks, five reviewed and five awaiting review". The pictures did not show what the words said.
- The recorded tour (website-v2-story task 4.2) is skipped for 0.1 (owner decision OA-9), so every media slot reads "planned" and the home page has no moving, real-product content.
- A visitor sees one static dashboard image and must guess what to look at.

## What Changes

- Recapture the eight Web UI screenshots in `packages/website/public/product/` from a seeded busy demo (42 tasks in mixed states), 1920×1080, dark. The mission-progress capture is kept (it needs a model run, not available in the capture environment).
- Fix alt text and captions so they describe what each capture shows, and say the data is seeded and synthetic.
- Add a guided walkthrough: a short captioned tour over those real screenshots. A ring and cursor move to the region the caption explains. Three tours: See the whole project, Review a task, Connect a model. It plays in the browser only (CSS transitions, no video, GIF, network or new dependency), pauses off-screen and in a hidden tab, stops at the end, and does not auto-play under reduced motion.
- Mount it in the home "See it work" chapter and on the Product tour page.

No claim about product behaviour changes. The CSS terminal and TUI mocks stay labelled as illustrations.

## Traceability

- PRD: DW-001, DW-021, DW-024
- ADR: ADR-028 (no unverified claims), ADR-035 (no telemetry, no network for the site)
- GitHub issue: none yet
- EXECUTION.md scenarios affected: none
- Related: `website-v2-story` (task 4.2 stays skipped per OA-9)

## Impact

- Affected spec: `website`
- Affected code: `packages/website` only (components, assets, tests). No change to `packages/devweft` or `packages/web`.
- Bundle: JS gzip 99.65 kB → 102.44 kB (budget 120 kB).
