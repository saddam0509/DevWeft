# Design

## Context

See proposal.md for motivation. The TUI is a pure model
(`packages/devweft/src/tui/model.ts`, ~3.6k lines, Ink-free, fully
unit-tested under `node:test`) plus a thin Ink renderer
(`app.ts`) and a CLI bridge (`cli/tui.ts`) that lazily imports the
Ink barrel. The R-N09 audit (`defects.md`) located every defect:
D-1/D-2/D-3 in `tuiActionForKey` (`model.ts:473-633`) and the footer
builders; D-5 in `frameRows` pane titles; D-7/D-8 in the missing CLI
seams; D-9 in the palette action list; D-11..D-14 in the
header/footer/tree row builders. The two routes the seams need
already exist: `GET /v1/tasks/:id/diff` (read scope, `{taskId, diff,
source}` — `api.ts:1761`) and `GET /v1/doctor` (read scope, report
with `paths.config`/`paths.data` — `api.ts:450-456`).

## Goals / Non-Goals

**Goals:**

- Every documented key acts, exactly as documented, in every view
  and overlay (D-1, D-2, D-3, D-6, D-9).
- The Review and Settings panes read live data through the existing
  routes (D-7, D-8); no new route, no new dependency.
- Frame-level defects (D-4, D-5, D-11..D-14) are provable by unit
  frame tests at 160x48 / 120x30 / 80x24, and by re-running the R-N09
  PTY harness against the built binary.

**Non-Goals:**

- No new API surface, no store changes, no web UI changes.
- No change to the palette action set beyond the switch-project
  visibility rule, and no change to lifecycle semantics beyond the
  armed-confirmation footer/feedback (D-3).
- No subscription/scopes changes (ADR-018 stays authoritative).

## Decisions

1. **Review-view key meaning is decided in the pure keymapper, not
   the renderer (D-1).** `tuiActionForKey` gains a `reviewDiffNav`
   action (`next-hunk|prev-hunk|next-file|prev-file`) emitted when
   `mc.view === 'review'` and no overlay is open; `app.ts` dispatches
   it to the existing `reviewDiffNav` selector (already exported,
   already imported, currently dead). In the Review view `n`/`p`
   never reach steer/pause. Alternative (handling `n`/`p`/`]`/`[`
   ad-hoc in `app.ts` before the keymapper) was rejected: the
   keymapper is the single documented source of key meaning
   (specs `tui`/`tui-keymap` are enforced by model tests), and a
   renderer special-case would drift from `TUI_KEYS`/`TUI_HELP_LINE`.

2. **Overlay guards precede the quit check (D-2).** In
   `tuiActionForKey`, when help or detail is open, `q`/Ctrl-C return
   `help-close`/`detail-close` actions instead of `quit`; inside
   palette/filter the existing text branches already precede the
   quit check once reordered. Esc in help/detail returns the
   explicit close actions. The app's `none`-case close hacks
   (`app.ts:905-906`) are deleted in favour of the model actions.
   Alternative (inert `none` for `q` in help) was rejected: the
   task requires `q` to *close* Help.

3. **Armed-confirmation feedback is one status line + a stripped
   footer (D-3).** `footerRows` already collapses to confirmation
   keys while armed; it gains the `p`/`f` verdict hints when the
   confirmation is a review, and `tuiActionForKey` returns a
   `confirm-hint` action for every non-confirming key while armed.
   The app renders it via the existing `approvalMessage` overlay
   slot ("finish or cancel the confirmation first"). Alternative
   (cancel-and-act) rejected: it would send mutations the user did
   not see confirmed (two-step contract, ADR-020).

4. **Focus visibility is proven, then made structural (D-4, D-5).**
   `layoutColumnsFor` at 80-119 with `focusMode` already returns a
   single full-width pane (`model.ts:446`); D-4's audit verdict is a
   harness VT artifact. The unit frame test asserts the tree column
   is absent at 80x24 with focus on, and the PTY re-run uses the
   model's own frame text as the reference capture, so the proof
   does not depend on the harness's repaint model. For D-5 the
   focused pane title line is marked chosen+bolder: the tree title
   (`PROJECT TREE`), the main view title, and the inspector FIRST
   title (`NEXT ACTION`) carry the focus mark when their pane is
   `mcFocus`. At 80-119 the marked pane is main or tree (inspector
   hidden); below 80 the view bar already brackets the active view
   and the main title is marked. Marks use tone `accent` + bold,
   which renders as glyph/weight in NO_COLOR (bold survives) and
   ASCII. Alternative (a `▸` prefix) was rejected: it would shift
   every row of the pane and break the row-alignment tests.

5. **`T` at wide widths becomes an explained no-op (D-6).** The
   keymapper already returns `tree-toggle` for `T`; the app checks
   the live column count: below the wide breakpoint it toggles,
   at/above it records the status "tree already visible — the tree
   overlay applies below 80 cols" through the existing overlay
   slot and toggles nothing.

6. **CLI seams reuse the two existing read routes (D-7, D-8).**
   `commands.getDiff` calls `GET /v1/tasks/:id/diff`; the plain-text
   unified diff is split into files/hunks by a pure parser placed
   in `model.ts` (`parseReviewDiff`) so it is unit-testable without
   the API. Empty diff or `source: 'none'` yields
   `{ files: [] }` plus the Review pane line "no diff recorded for
   this task". `settings.getSettings` calls `GET /v1/doctor` and
   projects `paths.config`/`paths.data`. Both seams already exist
   in `TuiTaskCommands`/`TuiAppProps`; the CLI object literal gains
   the two bindings, and exporting the parser through the pure
   barrel (`pure.ts`) keeps the CLI's no-Ink import rule.

7. **switch-project becomes a real picker; hidden when pointless
   (D-9).** `PALETTE_ACTIONS` keeps `switch-project`, but
   `paletteCandidates` drops it when the model knows of fewer than
   two candidate projects; the app seeds the model knowledge from
   `props.projects.listProjects()` (the seam already used for the
   all-projects board). Choosing switch-project opens a picker
   overlay listing the ids; ↑/↓+Enter switches (sets the board's
   project filter via the existing tasks seam), Esc cancels. When
   no projects seam exists (single-project `--project` sessions)
   the entry is never listed. Alternative (only hiding the entry)
   was rejected: the task requires the picker when >1 project.

8. **120-col fit drops whole hint groups, never a slice (D-12,
   D-14); ids stay whole, titles truncate (D-11); placeholders carry
   reasons (D-13).** The wide footer rows move from
   `truncateSegs(row, width)` to the same group-drop loop the
   medium row already uses (keep `q quit` + the received counter),
   with a priority list that also protects `: palette`. The header
   gains a `glyph + short label` counts form tried between the full
   word form and the compact glyph form. `taskBoardRow` and the
   tree/main rows already keep ids whole (tree title column is
   whole-or-dropped, `model.ts:2621`); the audit's `…` clipping is
   the renderer's `truncateSegs` safety net, so the change is to
   shorten the *title* segment to fit before the row is built:
   title budget = pane width − id/status/age, ellipsis at the word
   boundary. Provider empty states gain `no reading yet` in both
   the Providers pane and the inspector.

## Risks / Trade-offs

- [Key remapping regression: `n`/`p` in Review view changes meaning
  for existing users] → Mitigated by the per-view key-map test over
  all eight views asserting exactly one meaning per key, and by
  keeping `n`/`p` meanings outside Review untouched.
- [Footer group-drop at 120 removes a hint some users rely on] →
  Priority order protects `: palette` and `q quit`; every dropped
  key remains in the `?` help overlay and `TUI_HELP_LINE`.
- [Diff parser mis-splits a non-unified checkpoint diff] → Parser
  treats text without `diff --git`/`@@` markers as one synthetic
  file with line-bounded hunks; the Review pane still shows real
  lines and `source: 'none'` still yields the reason line.
- [D-4 is a harness artifact, so the PTY re-run may still show the
  old repaint ghost] → Acceptance rests on the unit frame test
  (model frame text) plus the harness transcript diff; the task
  explicitly allows the unit proof + real-terminal capture path.

## Migration Plan

No migration: no stored data, config or API changes. Rollback is a
single revert of the change on the worktree branch; the CLI seams
are additive and the keymapper changes revert with the model. The
change ships via the normal integration flow (build `npm run sea`,
PTY evidence, architect review, archive).

## Open Questions

None. All behaviour choices are pinned by the audit defects and the
task text; the parser fallback for unmarked diffs (Decision 6) is
the only judgement call and is covered by a unit test.
