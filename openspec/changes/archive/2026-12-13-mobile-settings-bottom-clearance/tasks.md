# Tasks: mobile-settings-bottom-clearance

- [x] 1. CSS fix in `packages/web/src/styles.css` (phone media query):
  `.shell-main` bottom padding ≥ bottom-bar height + safe area, and
  `:root` `scroll-padding-bottom` with the same clearance. Proves:
  existing shell reservation test still passes.
- [x] 2. Regression test in `packages/web/test/ui-premium.test.ts`:
  asserts (a) `.shell-main` padding-bottom ≥ 72 px + safe area +
  preserved `--space-3`, (b) `:root` scroll-padding-bottom ≥ the
  same, (c) the `.app-shell` reservation unchanged. Proves:
  `node --test packages/web/test/ui-premium.test.ts` → 10/10 pass.
- [x] 3. Live check (built app, local serve, 390×844 headless
  Chromium): Providers last control after `scrollIntoView` went from
  61 px under the bar (obscured) to 35 px clear (`scrollPadBottom`
  96 px); Settings scrolled to bottom: last note 158 px above the
  bar. Tasks unchanged (already clear).
- [x] 4. `openspec validate mobile-settings-bottom-clearance --strict`
  valid; full `packages/web` suite 360/360 pass.
