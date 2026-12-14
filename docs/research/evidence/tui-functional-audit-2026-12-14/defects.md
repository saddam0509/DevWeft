# R-N09 — TUI functional defects (severity-sorted)

Every defect was reproduced in a real PTY (`pty_harness.py`, see
`README.md`). Reproduction = the exact key sequence; evidence = the
clean-screen captures under `transcripts-*/screens/` plus the raw
transcripts. "File to fix" names the first file that owns the bug.

Severity: **P1** documented key does nothing / wrong action ·
**P2** documented feature unreachable or silently degraded ·
**P3** cosmetic / clipping / drift from the guide.

---

## P1 — documented keys that lie

### D-1. Review-view diff navigation (`n`/`p` hunks, `]`/`[` files) is dead; `n`/`p` are stolen by steer/pause

- **Repro:** open the TUI at 160×48 → press `5` (Review view, shows
  `diff unavailable` + awaiting list) → press `n`, `p`, `]`.
- **Observed:** the diff header never changes (`hunk 1/N` is never
  shown because no diff loads — see D-7); worse, `n` opens the steer
  note input (step 11 capture `11-review-hunk-n.txt` shows the steer
  refusal line `task is awaiting-review; no further worker attempt
  will read a note`), and a stray `]` was captured as steer text
  (`p]6781` in the conversation pane at step 53). In other words the
  Help-promised `n/p hunk · ]/[ file` keys perform task actions
  instead of diff navigation.
- **Expected (DESIGN §08 + Help):** in the Review view `n`/`p` move
  hunks and `]`/`[` move files; steer/pause must not fire there.
- **Root cause:** `reviewDiffNav` (`model.ts:1393`) exists and is
  exported through `tui/index.ts:173`, and `app.ts:73` imports it —
  but **no call site exists** (grep: only the import line matches).
  `tuiActionForKey` maps `n`→`steer-request` and `p`→`pause-request`
  unconditionally (`model.ts:557-558`), before any Review-view
  branch. `app.ts`'s `useInput` handler has no `reviewDiffNav` case.
- **File to fix:** `packages/devweft/src/tui/app.ts` (wire
  `reviewDiffNav` for the Review view, gated on
  `state.view === 'review'`) and
  `packages/devweft/src/tui/model.ts` (`tuiActionForKey`: emit
  hunk/file actions before steer/pause when the view is Review).

### D-2. `q` quits the whole UI from inside the Help overlay

- **Repro:** `?` (Help opens, step 23) → `q`.
- **Observed:** the TUI exits immediately (first audit run: steps
  25–56 all show `bytes_since_send` ≈ 1–5, the process is gone;
  `exit_status 0`). The Help overlay's own keys (`?`/`Esc`) close it,
  but `q` — the quit key — is honoured *through* the overlay.
- **Expected:** Help is modal for text entry; `q` should be inert
  (or at most close Help), never exit the app while an overlay is up.
  DESIGN §08: `q` = "Exit UI" in navigation mode; "Never intercept
  ordinary typing in a focused agent or shell."
- **Root cause:** `tuiActionForKey` checks `input === 'q'` →
  `quit` at `model.ts:473`, *before* the `helpOpen` guard at
  `model.ts:490`. The `?` toggle works only because the
  `help-open` branch returns `!helpOpen` — `q` has no such guard.
  The same ordering means `q` also quits from inside the palette
  filter text (`palette-query` is checked at line 474, after the
  quit check) and from the detail overlay.
- **File to fix:** `packages/devweft/src/tui/model.ts`
  (`tuiActionForKey`, move the `helpOpen`/`detailOpen`/palette
  modal guards above the `q`/`Ctrl-C` check).

### D-3. Confirmation window swallows `R`/`p`/`n` with no feedback (and `f` verdict-fail is undiscoverable)

- **Repro (this run):** step 50 armed a review confirmation
  (`r` in Review view); steps 51–53 (`R`, `p`, `n`) then produced
  `bytes_since_send` ≈ 190–199 KB of repaint with no state change —
  the confirmation stayed armed (step 52 `52-pause-p.txt` still
  shows `Review audit-ready-1: pass … Press y to confirm … p pass ·
  f fail`).
- **Observed:** pressing `R`/`p`/`n` mid-confirmation is a silent
  no-op (the model returns `none` by design, `model.ts:453-462`),
  but nothing on screen explains that only `y`/`Enter`/`Esc`/`p`/`f`
  act. A user pressing `R` expecting retry sees no response at all.
- **Expected:** either the confirmation line lists the live keys
  (it does list `p pass · f fail` — good) *and* non-verdict keys
  flash `press y to confirm, Esc to cancel`, or `R`/`n` should
  cancel-and-act. At minimum the footer should not keep advertising
  `R retry · n note` while a confirmation is armed (footer at
  step 52 still shows the full normal-mode hint row).
- **File to fix:** `packages/devweft/src/tui/app.ts` (footer hint
  row while `confirming !== null`) or
  `packages/devweft/src/tui/model.ts` (`footerHint`).

---

## P2 — documented features unreachable / silently degraded

### D-4. `f` focus mode: footer still advertises it, but at 80×24 it does nothing visible

- **Repro:** 80×24 run, press `f` (steps 38/39).
- **Observed:** screens 38/39 are byte-identical to 37 except the
  clock — the tree stays visible at medium width because
  `layoutColumnsFor` at 80–119 cols with `focusMode` returns the
  full-width single pane (`model.ts:406`), but the *rendered* narrow
  bar still shows the tree column in the captures… in fact at 80 cols
  the mode is `medium`, and focus mode *does* collapse the tree —
  the captures show `PROJECT TREE` still present at step 38 because
  the harness's minimal VT model keeps the last painted tree rows
  when Ink repaints fewer rows (scroll artifact, cf. R-I01 REPORT
  "Known display quirk"). **Verdict: likely a harness artifact, not
  a product defect** — flagged here so the reviewer re-checks with a
  real terminal. The 160×48 run *does* show the inspector vanishing
  on `f` (step 38 vs 37 diff: inspector column gone), which is the
  documented behaviour.
- **File to fix:** none if artifact; otherwise
  `packages/devweft/src/tui/model.ts` (`layoutColumnsFor`).

### D-5. `Tab` / `Shift-Tab` pane cycling is invisible at wide widths

- **Repro:** 160×48 run, steps 18–20 (`Tab`, `Tab`, `Shift-Tab`).
- **Observed:** screens 17→18→19→20 differ only in clock/`LAST
  UPDATE`/`received` counters — no pane focus indicator moves. The
  footer says `Tab pane` but at ≥120 cols all panes are visible, so
  there is no `[detail]`/`[log]`/`[events]` tab bar to move (the wide
  layout has none, by design — compare the R-I01 REPORT note on
  140×40). The *focus* still changes internally (j/k then move the
  selection in the tasks pane), but a keyboard-only user gets zero
  feedback about which pane `Tab` landed on.
- **Expected (DESIGN §08):** visible focus ring / pane title
  highlight that follows `Tab`, at every width.
- **File to fix:** `packages/devweft/src/tui/model.ts`
  (focused-pane rendering in `frameRows`) — paint the focused
  pane's title in the accent tone at wide widths.

### D-6. `T` (tree overlay) is a silent no-op at ≥120 cols

- **Repro:** 160×48 run, step 40 (`T`); diff vs step 39 shows only
  the clock line changed. At 80×24, `T` *does* toggle the overlay
  (step 40 capture shows the overlay replacing the body).
- **Observed:** `T` is documented in Help as "tree overlay below
  80 cols" — so at wide widths doing nothing is *correct*, but the
  keypress gives no feedback whatsoever (no footer flash, no
  `tree overlay is a narrow-width thing` hint). A user at 160 cols
  pressing the documented `T` concludes the TUI is broken.
- **Expected:** a one-line status (`T only applies below 80 cols`)
  or a footer hint that disables `T` at wide widths.
- **File to fix:** `packages/devweft/src/tui/app.ts`
  (`tree-toggle` case) / `model.ts` footer hint.

### D-7. Review view always shows `diff unavailable` — `getDiff` is never wired by the CLI

- **Repro:** `5` in any run → `diff unavailable` (steps 10–13 all
  sizes; `10-view-5-review.txt`).
- **Root cause (verified by grep):** the app calls
  `props.commands.getDiff` when entering the Review view
  (`app.ts:685-690`), and the model renders the diff when
  `state.reviewDiff` is set (`model.ts:2985-3001`) — but
  `packages/devweft/src/cli/tui.ts` builds its `commands` object
  (`cli/tui.ts:612ff`) with `review`/`integrate`/`retry`/`pause`
  and **no `getDiff`**. The optional seam is absent ⇒ the view
  permanently falls into the `diff unavailable` branch. This is the
  direct cause of D-1 being unfixable from the UI side today: even
  with wired nav keys there is never a diff to navigate.
- **Expected (DESIGN §08):** "Review diff shows per-file/hunk
  navigation and evidence."
- **File to fix:** `packages/devweft/src/cli/tui.ts` (add `getDiff`
  to the commands seam, fetching the task diff over the loopback
  client) — plus D-1's wiring.

### D-8. Settings view always shows `config --` / `data --` — settings seam never wired

- **Repro:** `8` in any run (step 16); all sizes show
  `config --` / `data --`.
- **Root cause (verified by grep):** `app.ts:692` calls
  `props.settings.getSettings()` on entering the Settings view, and
  the model falls back to `config --`/`data --` when
  `state.settings === null` (`model.ts:3024-3031`) — but
  `cli/tui.ts` never passes a `settings` prop (grep: no match).
  The view is permanently in its empty state.
- **Expected:** view 8 shows the real config/data paths (the model
  already sanitises and renders them when present).
- **File to fix:** `packages/devweft/src/cli/tui.ts` (pass a
  `settings` seam that resolves the config/data roots).

### D-9. Palette `switch-project` silently closes the palette doing nothing

- **Repro:** `:` → type `switch` (or arrow to the entry) → `Enter`.
- **Observed:** the palette simply closes (step 33's `Esc` path is
  indistinguishable). `app.ts` handles `switch-project` with
  `setState((s) => setPaletteOpen(s, false))` and nothing else —
  no project picker, no status line.
- **Expected:** either a project list to pick from, or the entry
  should not be offered when there is nothing to switch to.
- **File to fix:** `packages/devweft/src/tui/app.ts`
  (palette `switch-project` case) — implement the picker or drop
  the candidate in `paletteCandidates` (`model.ts:1583`) when
  `listProjects` yields ≤1 project.

### D-10. Palette/filter/steer text sanitisation — checked, clean

- **Repro:** open palette, type a query containing an escape
  sequence (e.g. paste). 
- **Observed:** the *model* sanitises (`setPaletteText` →
  `sanitize`, `model.ts:1571`), so this is **not** reproduced as a
  defect in the TUI itself — the palette query renders as inert
  text. Listed as checked-and-clean for the reviewer: palette,
  filter (`setFilterText` → `sanitize`, `model.ts:1603`), steer
  (`setSteerText` → `oneLine`, `model.ts:1729`), detail
  (`openDetail` → `sanitize`), and selection (`selectTask` →
  `sanitize`) all strip control sequences. No file to fix.

---

## P3 — cosmetic / clipping / drift

### D-11. Long task ids/titles are truncated with `…` and never wrap (80/120 cols)

- **Repro:** seed a task with a >60-char id (this audit:
  `audit-long-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa`)
  → Tasks view at 80×24 / 120×30.
- **Observed:** tree rows clip to `audit-long-aaaaaaaaaaa…`,
  main-pane rows to `✖ audit-long-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa…`.
  Frames still fit the terminal exactly (max line lengths 80/120/160
  code points — no overflow past the edge, no Ink crash), so this is
  *safe* truncation, but the id is unidentifiable from the clipped
  form and there is no wrap or detail-on-select affordance in the
  list row itself (detail opens with `Enter`, which does show the
  full id — acceptable mitigation).
- **File to fix:** none required for safety; if desired,
  `packages/devweft/src/tui/model.ts` (tree/main row builders —
  abbreviate the *title* before the id).

### D-12. Footer at 120 cols clips mid-hint (`: p…`)

- **Repro:** 120×30 initial screen, footer line 1 ends
  `… 1–8 views · : p…` (the `: palette` hint is cut to `: p…`).
- **Observed:** at 120 cols the full `TUI_HELP_LINE` does not fit
  one row and the renderer truncates the tail instead of wrapping
  to the second footer row (which exists — it carries
  `↑/k ↓/j move · Tab pane · …`). The user cannot discover the
  palette key from the footer at exactly 120 cols, though `?` Help
  and the guide both document it.
- **Expected (DESIGN §08):** "bottom contextual keys" that fit; at
  120 cols the hint row should wrap or shorten gracefully
  (`: palette` → `: pal` is what users would guess; `: p…` is not).
- **File to fix:** `packages/devweft/src/tui/model.ts`
  (footer hint construction — wrap before truncating).

### D-13. Provider rows render as bare `--` with no guidance

- **Repro:** `4` (Providers view, all sizes).
- **Observed:** main pane shows a single `--` line; inspector
  PROVIDERS section also `--`. With no providers registered this is
  honest, but the view gives no hint how to add one (compare the
  Setup view's `run the setup walk from the palette` guidance).
- **File to fix:** `packages/devweft/src/tui/model.ts` (Providers
  view empty state).

### D-14. Header counters use compact glyphs at 120 cols without labels

- **Repro:** 120×30 initial: `◐1 ◆8 ●5 ✖0` vs 160×48's
  `◐ 1 running · ◆ 8 review · ● 5 done · ✖ 0 failed`.
- **Observed:** at 120 cols the header drops the words, leaving
  `◐1 ◆8 ●5 ✖0` — a first-time user must already know the glyph
  code (the legend lives only in the tree status dots). DESIGN §08
  requires text labels on every status ("no-color TUI" gate,
  §10: "text labels on every status").
- **File to fix:** `packages/devweft/src/tui/model.ts` (header row
  builder — keep the words, drop the branch name first at 120 cols).

---

## Checked and working (no defect)

- Selection movement: `j`/`k`/`↓`/`↑` move `▸` on the board
  (steps 02–06, verified by marker diff).
- Views 1–8 all switch and render distinct content at 160/120/80.
- Help overlay: `?` open/toggle/Esc-close; full key list matches
  `TUI_HELP_LINE` (with the D-1/D-6 wording gaps noted above).
- Palette: `:` and `Ctrl-K` open; `↑`/`↓` walk; typing filters
  (`palette: setup` matches `Setup wizard (setup)`); `Enter` runs;
  `Esc` closes. Palette `setup`/`filter`/`quit` actions verified.
- Filter: `/` opens board filter; typing `audit-ready-1` filters
  the board; `Enter` keeps; `Esc` clears.
- Detail: `Enter` opens, `Esc` closes, at all widths.
- Confirmations: `a`/`i`/`r` arm with the item shown first
  (branch/status/actor), `y`/`Enter` would send, `Esc` cancels
  without sending (verified: no mutation occurred — the store's
  task states were unchanged by the audit except scheduler leasing
  of the seeded ready rows).
- `q` and `Ctrl-C` both exit 0 in navigation mode.
- NO_COLOR: no colour baked in; Help shows `· no-colour`; status
  stays textual. ASCII (`DEVWEFT_ASCII=1`): `|` dividers, ASCII
  status glyphs, fully readable.
- No crashes, no hangs, no Ink errors at any size; every run ended
  `clean_exit true`. Frames fit their terminals exactly
  (max code-point line lengths 160/120/80).
- Clipboard: pasted text into steer/filter is sanitised (see D-10).

## Environment note

The scratch controller leased the three seeded `ready` rows during
the runs (they show as `running`/`awaiting-review` in later steps),
and one gibberish steer note (`p]6781`, from the D-1 `]` probe) was
delivered to a scratch task and correctly reported non-actionable.
No owner data was read or mutated: the home was a copy under
`/tmp/opencode/tui-functional-audit-2026-12-14/home`, the controller
was started and stopped by the auditor's own PID, and all evidence
paths are `$HOME`-relative or scratch-relative.
