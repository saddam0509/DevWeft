## 1. Real images

- [x] 1.1 Seed a busy demo (42 tasks) and recapture eight screenshots at 1920×1080 dark. Keep the real mission-progress capture.
- [x] 1.2 Correct alt text and captions in Hero, SeeItWork, ProductTour, HowItWorks; update the tests that matched the old wording.

## 2. Guided walkthrough

- [x] 2.1 `walkthrough-data.ts`, `GuidedWalkthrough.tsx`, `GuidedWalkthrough.css`.
- [x] 2.2 Mount on the home See-it-work chapter and the Product tour page.
- [x] 2.3 Tests: `test/guided-walkthrough.test.ts` (data bounds, helpers, honest wording, accessibility rules, reduced motion, mounts).

## 3. Verify

- [x] 3.1 `npm run website:test`, `npm run website:build`, `npm run typecheck`.
- [x] 3.2 Browser check of the walkthrough at desktop and 390px (ring aligned, controls 44px, no horizontal scroll).
- [x] 3.3 Owner views the walkthrough in a real browser and confirms the captions read well (needs the owner). — CLOSED by owner 2026-12-31 without this step (website work continues on the `website` branch).
- Visual review of the site (fonts, charts, layout) is in `website-visual-review`.
