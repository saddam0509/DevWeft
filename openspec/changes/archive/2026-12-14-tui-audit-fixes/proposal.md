# Proposal

## Why

The R-N09 real-PTY functional audit
(`docs/research/evidence/tui-functional-audit-2026-12-14/defects.md`)
found 14 defects (D-1 to D-14) in the built TUI: five documented keys
that lie or act on the wrong thing, five documented features that are
silent or unreachable, and cosmetic clipping at 120 cols and 80 cols.
The living `tui`/`tui-keymap`/`tui-views` specs already promise the
correct behaviour; this change makes the code meet them. D-10 needs
no change (audit verified clean).

## What Changes

- **D-1 (P1)** Review view: `n`/`p` move diff hunks and `]`/`[` move
  files via the existing `reviewDiffNav` selector; they never fire
  steer/pause there. One meaning per key per view, with a per-view
  key-map test over all eight views.
- **D-2 (P1)** Help overlay: `q` closes Help, Esc closes Help; neither
  ever quits the app while an overlay is open. The same guard covers
  the detail overlay and the palette/filter text fields (where `q`
  must stay ordinary text).
- **D-3 (P1)** Armed confirmation: the footer shows only the
  confirmation keys (`y`/`Enter`, `Esc`, `p`/`f` verdicts where a
  review verdict is offered) and any other key produces one visible
  "finish or cancel the confirmation first" hint instead of silence.
- **D-4 (P1/P2)** Focus mode (`f`): any residual no-visible-change at
  80x24 must be cured or proven by a unit frame test plus a
  real-terminal capture, so the documented collapse is observable.
- **D-5 (P2)** The focused pane is visibly marked at every width (the
  pane's title line reads chosen and bolded/accented; never colour
  alone in NO_COLOR/ASCII).
- **D-6 (P2)** `T` at >=120 cols never responds silently: it shows a
  one-line status that the tree is already visible (and does not
  toggle anything).
- **D-7 (P2)** The CLI wires the existing task-diff read route into
  the Review seam so the view shows the real diff, or a clear
  "no diff recorded" reason — never a silent permanent
  `diff unavailable`.
- **D-8 (P2)** The CLI wires the existing doctor route into the
  Settings seam so view 8 shows the real config/data paths.
- **D-9 (P2)** The palette `switch-project` entry opens the project
  picker and switches, or is removed from the candidate list when
  only one project exists (no silent no-op).
- **D-11/D-12 (P3)** Footer hints at 120 cols fit without mid-word
  clipping (whole lowest-priority hint groups drop first); long ids
  stay whole while the title column truncates; header counters at
  120 cols show glyph + short label when they fit, compact glyphs
  only as the last resort.
- **D-13 (P3)** Provider rows with no reading yet show `--` plus a
  short reason ("no reading yet") instead of a bare `--`.
- **D-14 (P3)** Header counters at 120 cols keep short text labels
  where they fit.

Out of scope: D-10 (verified clean), any new API route, any new
dependency, any other view or command behaviour, web UI changes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `tui`: requirements on help/quit modal behaviour, confirmation
  feedback, the visible pane-focus mark, focus-mode observability,
  the `T` key feedback, 120-col footer/header fit, project switching
  from the palette, and provider placeholder reasons.
- `tui-keymap`: requirements on per-view key meaning (Review diff
  navigation), overlay-quit guards, and the visible focus mark.
- `tui-views`: requirements on Review diff navigation and the wired
  diff/settings seams, and provider empty-state reasons.

## Traceability

- PRD: DW-021 (mission-control TUI), DW-022 (keymap/documentation
  truth), DW-024 (TUI views and settings surfaces)
- ADR: ADR-020 (TUI as loopback client; pure model, thin renderer)
- Evidence: `docs/research/evidence/tui-functional-audit-2026-12-14/`
  (defects.md, pty_harness.py, steps.json — R-N09, Gate I)
- GitHub issue: none yet
- EXECUTION.md scenarios: none affected — the living `tui`,
  `tui-keymap` and `tui-views` scenarios already describe this
  behaviour; this change implements them

## Impact

- Code: `packages/devweft/src/tui/model.ts`,
  `packages/devweft/src/tui/app.ts`,
  `packages/devweft/src/tui/index.ts` (barrel),
  `packages/devweft/src/cli/tui.ts` and its tests — seam wiring only,
  reusing the existing `GET /v1/tasks/:id/diff` and `GET /v1/doctor`
  routes; no new route, no new dependency.
- Risks: key-remapping regressions in the keymap matrix (mitigated by
  the per-view key-map test), footer/header priority changes at
  120 cols (existing lifecycle/header tests must stay green).
- Owner approval: none required — no new dependency, no spend, no
  install, no ADR change, no protected GitHub setting. The task is
  pre-approved under the standing continuous-development mandate
  (AGENTS.md).
