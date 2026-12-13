# Design: product-screens-refresh (R-J02)

Traced to PRD DW-001/DW-003/DW-021/DW-024 and ADR-019/028/029/035/041.
No ADR conflict; no new dependency; no paid call.

## Phone gutter

Current phone rule (`packages/web/src/styles.css`, <=720px):
`.shell-main { padding: var(--space-1) var(--space-1) calc(78px + ...); }`
— 4px horizontal padding is why cards sit ~4px from the edge.
Fix: horizontal padding becomes `calc(var(--space-3) + env(safe-area-inset-left, 0px))`
left and `calc(var(--space-3) + env(safe-area-inset-right, 0px))` right,
via the shorthand `padding-inline`. Vertical padding and the 78px
bottom-bar clearance are untouched, as is the 2x2 `.kpi-row` grid and
`:root` scroll-padding. Linux/macOS/Windows: `env()` insets resolve to
0 where unsupported, so every platform keeps >= `--space-3` (12px).

The existing ui-premium pin for the phone `.shell-main` shorthand is
updated to the new horizontal values and a dedicated gutter assertion
is added next to it (left/right >= `--space-3` plus safe-area).

## Screenshots

- Build: `npm run web:build` in this worktree.
- Controller: `node packages/devweft/src/main.ts serve` from worktree
  source on a free loopback port, scratch `DEVWEFT_HOME`
  (`~/.local/opt/devweft-review/devweft-home-rj02`, 0700).
- Seed (CLI only, no model runs, no catalogue refresh): disposable git
  repo with one commit, `project add`, 5-8 `task plan` tasks.
- Capture: global Playwright headless Chromium (same install as the
  R-L02 harnesses), fresh one-time `devweft ui` link per browser
  context (token never written to a file), 1440x900 dark.
- Targets (Setup detect step needs a home without a project so the
  guided setup detect step shows; the other five use the seeded home).
- Each PNG kept under ~400KB (viewport-size screenshot, not fullPage).
- Every PNG inspected: no token, no home path beyond `~`, no email/key.

## Captions

`assets.ts` paths are unchanged; the provenance comment is refreshed.
Alt/caption text on Home (dashboard, tasks), HowItWorks (setup
detect, tasks) and GetStarted (settings) is rewritten to describe the
new Control Center screens. Providers and command-palette assets are
not rendered on any page today, so they carry no caption to update;
their files are still refreshed. Website tests that pin old caption
text are updated to pin the new text and forbid the old claim shape
where the guard previously pinned it.
