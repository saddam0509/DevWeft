# Tasks

## 1. Review-view diff navigation (D-1)

- [x] 1.1 `model.ts`: add `review-diff-nav` action to the `TuiAction`
  union; in `tuiActionForKey`, when `mc.view === 'review'` and no
  overlay is open, map `n`/`p` to hunk moves and `]`/`[` to file moves
  before the steer/pause branches. Files: `packages/devweft/src/tui/model.ts`.
  Verify: `node --test packages/devweft/src/tui/model.test.ts` has a
  per-view key-map test asserting one meaning per key for all eight
  views (D-1 acceptance).
- [x] 1.2 `app.ts`: dispatch `review-diff-nav` to the existing
  `reviewDiffNav` selector; delete no other case. Files:
  `packages/devweft/src/tui/app.ts`. Verify: app tests in
  `packages/devweft/src/tui/app.test.ts` cover review nav not opening
  steer/pause; `npm run typecheck` clean.

## 2. Overlay quit guards (D-2)

- [x] 2.1 `model.ts`: reorder `tuiActionForKey` so help/detail open
  state is checked before `q`/Ctrl-C quit; `q` and Esc return
  `help-close`/`detail-close` actions while those overlays are open
  (palette/filter keep text input). Files: `packages/devweft/src/tui/model.ts`.
  Verify: new model tests assert `q` → close-help (not quit) with
  `helpOpen`, `q` → palette-query with `paletteOpen`, Esc closes help
  via a real action.
- [x] 2.2 `app.ts`: handle `help-close`/`detail-close` via
  `setHelpOpen(s, false)`/`closeDetail(s)`; remove the `none`-case
  close hacks at the bottom of the switch. Files:
  `packages/devweft/src/tui/app.ts`. Verify: help footer in
  `footerRows` no longer advertises `q quit` while help is open;
  `npm run typecheck` clean.

## 3. Armed-confirmation footer + feedback (D-3)

- [x] 3.1 `model.ts`: `footerRows` while confirming/lifecycleConfirm
  shows only `y`/`Enter`, `Esc`, plus `p`/`f` verdicts when the armed
  item is a review; `tuiActionForKey` returns a `confirm-hint`
  action for any other key while armed. Files:
  `packages/devweft/src/tui/model.ts`. Verify: model tests assert
  the armed footer text and the `confirm-hint` action for `R`/`n`.
- [x] 3.2 `app.ts`: on `confirm-hint`, set the approval-message line
  to "finish or cancel the confirmation first" via
  `recordApprovalOutcome`. Files: `packages/devweft/src/tui/app.ts`.
  Verify: app test asserts the hint appears in the frame and no
  command is sent.

## 4. Focus mode + focused-pane mark (D-4, D-5)

- [x] 4.1 `model.ts`: mark the focused pane's title line
  (tree `PROJECT TREE`, main view title, inspector `NEXT ACTION`) in
  accent+bold when it is `mcFocus`, at every width; NO_COLOR/ASCII
  keep the text form. Files: `packages/devweft/src/tui/model.ts`.
  Verify: frame tests at 160/120/80 assert the mark follows Tab and
  is present in plain text form.
- [x] 4.2 `model.ts` tests: unit frame proof that focus mode at
  80x24 removes the tree column (frame text equals single-pane
  layout); no layout change unless the test fails. Files:
  `packages/devweft/src/tui/model.test.ts`. Verify: `node --test
  packages/devweft/src/tui/model.test.ts` green.

## 5. Tree-overlay key feedback at wide widths (D-6)

- [x] 5.1 `app.ts` `tree-toggle` case: below 120 cols toggle as today;
  at/above 120 set the status line "tree already visible — the tree
  overlay applies below 80 cols" and toggle nothing. Files:
  `packages/devweft/src/tui/app.ts`. Verify: model/app test asserts
  the status text appears at 160 and `treeOverlayOpen` unchanged;
  below 80 the overlay still toggles.

## 6. CLI seams: real diff + real settings (D-7, D-8)

- [x] 6.1 `model.ts`: add pure `parseReviewDiff(diffText, source)`
  splitting a unified diff into files/hunks (synthetic single file
  when unmarked); export via `tui/index.ts` and `tui/pure.ts`.
  Files: `packages/devweft/src/tui/model.ts`,
  `packages/devweft/src/tui/index.ts`,
  `packages/devweft/src/tui/pure.ts`. Verify: model tests cover a
  two-file diff, an empty diff, and `source: 'none'`.
- [x] 6.2 `cli/tui.ts`: wire `commands.getDiff` to
  `GET /v1/tasks/:id/diff` (empty/`none` ⇒ `{ files: [] }`) and
  `settings.getSettings` to `GET /v1/doctor`
  (`paths.config`/`paths.data`); Review pane shows "no diff recorded
  for this task" when files are empty. Files:
  `packages/devweft/src/cli/tui.ts`, `packages/devweft/src/tui/model.ts`.
  Verify: `packages/devweft/src/cli/tui.test.ts` fake-client tests
  assert both routes are hit and the parsed shape; typecheck clean.

## 7. Palette switch-project picker (D-9)

- [x] 7.1 `model.ts`: `paletteCandidates` drops `switch-project`
  unless the model knows ≥2 projects (new `projects` list seam on
  state, seeded by the app); add picker state + helpers
  (`setProjectChoices`, picker open/move/choose) in the pure model.
  Files: `packages/devweft/src/tui/model.ts`. Verify: model tests —
  one project ⇒ entry absent; two ⇒ listed; choosing switches
  `selectedTaskId`/project filter; Esc cancels unchanged.
- [x] 7.2 `app.ts`: seed project choices from `props.projects`
  (async list on mount/refresh) and dispatch the picker overlay;
  `switch-project` with no seam ⇒ entry hidden. Files:
  `packages/devweft/src/tui/app.ts`. Verify: app tests with a
  two-project fake seam assert pick-and-switch and the
  single-project absence.

## 8. 120-col fit + long ids + provider reasons (D-11..D-14)

- [x] 8.1 `model.ts` footer: wide rows use whole-group dropping
  (priority keeps `: palette` and `q quit`, received counter
  protected) instead of `truncateSegs`; header gains a
  glyph+short-label counts form between full and compact. Files:
  `packages/devweft/src/tui/model.ts`. Verify: tests at 120 assert
  every visible hint is whole, `: palette` present, header shows
  `◐ run`-style labels, and existing lifecycle strip tests at 120
  stay green.
- [x] 8.2 `model.ts` rows: `taskBoardRow` and tree/main rows shorten
  the title to fit the pane before the id ever truncates; provider
  empty states (Providers pane + inspector) append `no reading yet`.
  Files: `packages/devweft/src/tui/model.ts`. Verify: tests with a
  >60-char id assert the full id in the row at 80/120 and the
  `no reading yet` text in both panes.

## 9. Verification (all defects)

- [x] 9.1 `npm run typecheck`, `npm run check`, and
  `openspec validate tui-audit-fixes --strict` all pass; existing
  suites (`model.test.ts`, `app.test.ts`, `lifecycle.test.ts`,
  `mission-control.test.ts`, `cli/tui.test.ts`) green. Files: none
  (verification only). Verify: command outputs recorded in the
  finish report.
- [x] 9.2 Rebuild the binary (`PATH=$HOME/.nvm/versions/node/v26.15.0/bin:$PATH
  npm run sea`), copy the audit home to
  `/tmp/claude-1000/s/420666277159/scratchpad/r-n11/`, and re-run the
  R-N09 PTY harness (`pty_harness.py` + `steps.json`) at 160x48,
  120x30, 80x24; record per-defect pass/fail and capture paths in
  scratch (uncommitted). Rows: none (verification only).
  Verify: transcripts written under scratch; per-defect table in the
  finish report. (Done: all three runs clean_exit true; verdicts in
  scratch `proof/per-defect-verdicts.md`.)
- [x] 9.3 Remove the `node_modules` symlink, `agent-manager task
  finish 69b40a8d`, and send the WORKER-PROCEDURE report + per-defect
  status to architect session `92f67aac`. Files: none (close-out).
  Verify: task state finished; report delivered.
