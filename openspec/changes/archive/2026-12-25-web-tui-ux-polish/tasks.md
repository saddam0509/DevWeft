# Tasks

## 1. Web UI panel

- [x] 1.1 Add `packages/web/src/packs-panel.tsx` (read via `GET /v1/packs`, plan/apply via
  `/v1/packs/profiles/plan|apply`) and render it in the Learn container of `main.tsx`
- [x] 1.2 Add animated, reduced-motion-safe panel styles to `packages/web/src/styles.css`
  using existing colour and motion tokens
- [x] 1.3 Add view-model tests (`packages/web/test/packs-view.test.ts`, node:test)

## 2. TUI

- [x] 2.1 Plain-text pack storage and profile-choice renderers with tests
  (`packages/devweft/src/tui/packs.ts`, `packs.test.ts`)
- [x] 2.2 Wire the renderers into an interactive TUI palette view (`packs` palette command opens a read-only overlay rendering `packStorageLines`; Esc closes; seam wired in cli/tui.ts)

## 3. Verification

- [x] 3.1 web build, typecheck, lint and focused tests pass
- [x] 3.2 Visual check with Playwright at 1440/390, keyboard-only and reduced motion. Done 2026-12-25: `web-after/sweep.mjs` (104 shots, 0 bad) and `web-after/a11y.mjs` (52 pages under reduced motion, first 40 Tab stops each: every stop shows a focus ring, focus reaches main, no non-opacity animation running).
- [x] 3.3 Update PROJECT-STATUS.md and SESSION-HANDOVER.md
