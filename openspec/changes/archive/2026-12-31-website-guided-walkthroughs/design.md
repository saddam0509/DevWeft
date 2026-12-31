## Context

The site has no video and, by owner decision OA-9, will not for 0.1. Real motion over real pictures is still possible in the browser.

## Decisions

1. **Ring and cursor over a still.** Each step names a screenshot and a rectangle in capture pixels (1920×1080). The player turns it into percentages, so the ring stays aligned at any width. Rectangles were measured in the live Web UI with Playwright `boundingBox`, not guessed. The image is never edited.
2. **Pure data module** (`walkthrough-data.ts`) holds steps, alt text and helpers. It has no DOM, so `node --test` can check that every image ships, every rectangle is inside the capture, and every step has a caption.
3. **Playback rules.** Auto-advance only while in view (`useInView`) and the tab is visible. It stops on the last step and offers Replay (no loop, WCAG 2.2.2). `usePrefersReducedMotion` disables auto-play and all transitions; Previous/Next still work. Controls are real buttons, at least 44px. The ring and cursor are `aria-hidden`; the caption is the accessible content.
4. **No new dependency, no network, no timers that run when hidden.** A single `setTimeout` per step, cleared on change.
5. **Honest labels.** The frame says "demo data · local" and the intro says the screens are real captures of a seeded demo with sample tasks and that nothing is a live connection.

## Risks

- A UI redesign makes the rectangles drift. Mitigation: the evidence README lists the capture revision, and the test checks bounds only; a recapture task must re-measure.
- Screenshots grow the repo by about 3 MB. Accepted; they replace files of the same names.
