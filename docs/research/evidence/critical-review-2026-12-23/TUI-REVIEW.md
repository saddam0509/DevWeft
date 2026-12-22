# DevWeft TUI: hostile review (2026-12-23)

- **Reviewer:** Claude (Opus), working as an adversarial UX and functional reviewer. No source was edited.
- **Build:** installed `devweft` binary, build `4d642df`, branch `docs/foundation`.
- **Setup:**
  - Isolated controller home seeded with `scripts/demo/seed.ts`, plus `devweft serve --port 0`.
  - Two disposable repos: `existing-app` (git, branch `master`) and `fresh-app` (created with `devweft project add --create`).
  - The owner's live controller was not touched.
- **Method:**
  - Real PTY driving of `devweft tui`, one key per write. The harness was extended to decode UTF-8 incrementally and to capture colour; it is in `tui/tools/`.
  - Real SGR mouse sequences were sent.
  - Sizes tested: 60x20, 80x24, 120x30, 140x40 and 200x50. Live SIGWINCH resizes were also tested.
  - Colour was tested at FORCE_COLOR levels 1, 2 and 3.
  - Every finding was checked against source at file:line.
- **Captures:** `tui/NN-*.txt` (text) and `tui/NN-*.png` (colour render).

## Verdict

The TUI is not usable as a daily driver. It cannot replace Agent Manager today.

The TUI is a dense status dashboard, but almost every control on it either does nothing or acts on the wrong object. The five core jobs all fail in the TUI alone:

- **Start a project:** there is no "new project" path anywhere in the TUI.
- **Open an existing repo:** the folder browser cannot take a typed path. It also hides its own header and selection, and could not reach a repo under `/tmp`.
- **Run a task:** a newly created task cannot be started, assigned or marked ready.
- **Watch an agent's chat:** the conversation pane always says "conversation unavailable". The cause is a wire-contract bug: the TUI reads `entries` but the API sends `rows`.
- **Review a diff:** the Review view has no selection. `r` and `a` act on a hidden task that is not even in the review list.

"Switch project" changes the header label but keeps all 42 tasks from every project.

Mouse support exists in code but only switches tabs. Clicks pick the wrong task, the wheel scrolls an invisible log, and overlays ignore clicks.

On the visual side:

- Overlays push the layout around instead of floating above it.
- Borders are near-invisible slate-on-navy in truecolour. They render black-on-black in 16-colour terminals, which is what tmux and SSH users often get.
- The footer spends a third of its width on developer telemetry ("received 353 · truecolor · reduced-motion off").
- Counts disagree between the header, the KPI tiles and the tree.

The unit tests pass because each side is tested against its own fixture. The integration in between is broken.

## Severity-ranked findings

Severity scale:

- **blocker:** a core journey is impossible.
- **major:** the journey works only by luck, workaround or CLI.
- **minor:** wrong or confusing, but you can work around it.
- **nit:** polish.

Each finding gives the evidence, then the expected behaviour.

### Blockers

**TUI-01. Task conversation is always "conversation unavailable".**
- Journey: watch agent or chat.
- Cause: `parseConversation` reads `body.entries`, but `GET /v1/tasks/:id/conversation` returns `{rows,total}`. Confirmed with curl. The TUI and API tests each use their own shape.
- Evidence: `packages/devweft/src/tui/conversation.ts:48`; `api/task-notes-route.test.ts:52`; `tui/10-session-focus-conversation-unavailable.txt`.
- Expected: one shared contract type, a contract test across both sides, and the conversation rendered.

**TUI-02. The conversation has no agent chat at all.**
- Journey: chat details.
- What's wrong: even when parsed, the API has only state transitions (`draft -> ready`). There are no agent messages, tool calls, files touched or token or cost data. The worker log comes from local files and is parsed only for OpenCode JSON. Claude, Codex, Cursor and Antigravity output is not parsed.
- Evidence: curl `/v1/tasks/alpha-05/conversation`; `tui/agent-log.ts:14-45`; `cli/tui.ts:907`.
- Expected: a per-task transcript with user, assistant and tool turns, collapsible tool calls, and file edits linked to the diff, for every supported CLI.

**TUI-03. Review view has no selection; `r` and `a` act on a hidden task.**
- Journey: review and approve.
- What's wrong: five tasks are listed with no cursor, and `j` does nothing. `r` answered "review is not supported for task alpha-01 in status approved-merge", and `a` gave the same answer for approval. alpha-01 is not in the list.
- Evidence: `tui/34-review-acts-on-hidden-task.txt`, `tui/35-approve-acts-on-hidden-task.txt`; `model.ts:6923-6939`.
- Expected: a selectable review queue, actions on the highlighted row, and the action target shown in the confirm prompt.

**TUI-04. No usable diff viewer.**
- Journey: see what the agent changed.
- What's wrong:
  - It shows only one hunk of one file: no file list, no line numbers, no hunk header and no syntax colour.
  - "n/p hunk" is hidden in help.
  - Seeded tasks show "no diff recorded", so there is no demo path at all.
- Evidence: `model.ts:6923-6939`; `tui/` Review captures.
- Expected: a lazygit-style split, with changed files (+/- counts) on the left and a scrollable unified or side-by-side diff on the right.

**TUI-05. "Switch project" does not scope anything.**
- Journey: switch project.
- What's wrong: the header says `Project fresh-app`, but Tasks still shows 42 demo tasks, with workers from demo-beta and demo-gamma. Cause: the picker calls `refreshProject.current(target)`, an SSE refresh helper that merges that project's tasks into the global set (`setTasksForProject`).
- Evidence: `app.ts:1868-1871`, `app.ts:655-659`; `tui/16-switch-project-not-scoped.txt`, `tui/17-*.txt`.
- Expected: switching scopes every view, tile, count and event stream to the project. "All projects" is an explicit choice.

**TUI-06. No "new project" in the TUI.**
- Journey: start a new project.
- What's wrong: the palette has no create or new entry. Typing `new` returns zero results. Only the CLI `devweft project add --create` works.
- Evidence: `tui/07-palette-new-no-results.txt`; `model.ts:2469`.
- Expected: a "New project" wizard covering name, folder, git init, branch and provider.

**TUI-07. "Open project" folder browser is unusable.**
- Journey: open an existing repo.
- What's wrong:
  - It cannot accept a typed path, has no type-ahead and has no fuzzy find.
  - Typing letters is ignored, except `u`, `j` and `k`, which navigate. A path containing "u" jumps up a directory.
  - At 40 rows the overlay title, cursor and key hints scroll off-screen, so the list shows with no `▸`.
  - Dot-folders are listed.
  - The `roots: Home · /` line has no key to choose a root.
  - Repo `/tmp/.../repos/existing-app` could not be reached: 60 `j` presses in `/tmp` never reached `claude-1000/`.
  - Enter on a repo registers it at once, with no confirmation and no editable id or branch.
- Evidence: `app.ts:1142-1177`; `tui/14-open-project-browser-clipped.txt`, `tui/15-*.txt`.
- Expected: a path input with Tab-completion and fuzzy match, a recent-repos list, a hidden-files toggle, and a confirm step showing id and branch (detected from the repo).

**TUI-08. A new task cannot be started.**
- Journey: create and run a task.
- What's wrong: the created task is `draft (not yet scheduled)`, per the CLI. The palette has no start, run, assign or mark-ready entry; the searches `start`, `run`, `assign` and `ready` all return nothing. `markReady` exists in the commands seam but is not reachable from a key or the palette.
- Evidence: `tui/24-no-start-run-command.txt`; `app.ts:274-276`, `app.ts:1567`.
- Expected: a "Start" action that marks the task ready and picks a provider, model or agent, with the assignment shown.

**TUI-09. Keyboard selection order does not match display order, and the viewport does not follow.**
- Journey: navigate tasks.
- What's wrong:
  - From the top, 3 presses of `j` jumped to `alpha-04` in the "Reviewed" group, following the array order rather than the grouped order.
  - 2 more presses of `↓` moved the cursor off-screen; the list never scrolls.
  - After Tab, `↓` shows no change.
- Evidence: `tui/33-j-jumps-out-of-display-order.txt`; `r11/` diffs.
- Expected: the cursor walks visible rows in order, the list scrolls to keep the cursor visible, and a full-row highlight bar marks it.

### Major

**TUI-10. Mouse clicks hit-test the whole row text, not the pane under the pointer.**
- Journey: mouse.
- What's wrong: clicking the tree group header "Waiting (31)" selected `alpha-10` in the main pane on the same row. The longest task id on the row wins, so a click on a short id can select the other pane's task.
- Evidence: `model.ts:8158-8165`; `tui/12-click-group-selects-other-pane.txt`.
- Expected: hit-test by pane rectangle, then by row index inside that pane.

**TUI-11. Mouse wheel scrolls the hidden event log, not the list under the pointer.**
- Journey: mouse.
- What's wrong: three wheel-downs over the Tasks list changed nothing. `scrollBy` only moves `state.scrollOffset` over `state.lines` (events).
- Evidence: `model.ts:2023-2027`, `model.ts:8134`; `tui/11-wheel-no-scroll.txt`.
- Expected: the wheel scrolls the pane under the pointer.

**TUI-12. Overlays ignore clicks.**
- Journey: mouse.
- What's wrong: a click on a palette item did nothing. Only a row containing the literal "Esc" closes. The rest of the mouse model is also missing:
  - Tree groups are not clickable.
  - There is no double-click to open, no right-click menu and no hover (only `?1000h`, with no `?1002`/`?1003` motion).
  - The header and footer hints are not clickable.
- Evidence: `model.ts:8142-8146`; `mouse-mode.ts:7`; `tui/13-click-palette-item-noop.txt`.
- Expected: click an item to run it, click outside to close, hover highlight, and clickable footer chips.

**TUI-13. Overlays are rendered in-flow.**
- Journey: layout.
- What's wrong: the palette, help, search, settings, setup, idea, new-task and open-project all insert rows between the KPI strip and the frame. This shoves the main frame down and cuts off its top or bottom. The palette even replaces the frame body with an empty box.
- Evidence: `tui/06-palette-overlay.txt`, `tui/08-*.txt`, `tui/18-*.txt`, `tui/28-*.txt`.
- Expected: centred floating modals over a dimmed background, with a fixed layout underneath.

**TUI-14. New-task dialog has hidden sub-modes.**
- Journey: create task.
- What's wrong:
  - Typing goes into the invisible "change name" field, so "Add a hello endpoint" produced a regex error.
  - The title needs capital `T`, and the line id needs capital `L`.
  - There is no Tab between fields, no objective or acceptance field, and no provider or agent pick.
  - The task id is auto-generated as `add-hello-endpoint-193409`, and the branch duplicates it (`task/add-hello-endpoint-193409-add-hello-endpoint-193409`).
- Evidence: `app.ts:1316-1377`; `tui/18-new-task-typing-goes-to-change-field.txt`; CLI `task list`.
- Expected: a proper form with Tab and Shift-Tab between visible fields, a focus ring, a multi-line objective and acceptance criteria, an agent and model picker, and a "Create and start" button.

**TUI-15. New "stub change" is never created.**
- Journey: create task.
- What's wrong: after creating against `hello-api`, Specs shows 0 and the repo has no `openspec/` directory.
- Evidence: `find repos/existing-app`; `tui/20-*.txt`.
- Expected: create the stub change on disk, or say plainly that none was created.

**TUI-16. The project view leaks global data.**
- Journey: project scope.
- What's wrong: with `--project existing-app` (0 tasks), the KPI tiles still show `RUNNING 4 / IN REVIEW 5 / FAILED 2`, events from gamma-13 and gamma-14, worker history for beta-07, and tab counts `Agents 4`, `Review 5`.
- Evidence: `tui/20-project-scope-leaks-events.txt`, `tui/21-*.txt`.
- Expected: everything is scoped to the project.

**TUI-17. Global search returns empty groups in the default "all projects" mode.**
- Journey: search.
- What's wrong: `runGlobalSearch` returns `null` without a project, and the UI prints empty `tasks: specs: files:` headers. Searching "ledger" found nothing, although beta-04 "Ledger reconciliation" exists.
- Evidence: `cli/tui.ts:185`; `tui/27-search-empty-all-projects.txt`.
- Expected: search across projects, or say "pick a project to search".

**TUI-18. Status label lies.**
- Journey: task status.
- What's wrong: the new task is `draft` in the CLI and in the session header, but it is listed under "Queued (1)" with ○.
- Evidence: `tui/22-draft-shown-as-queued.txt`.
- Expected: Draft is its own group with a "Start" call to action.

**TUI-19. Steering a draft task with no worker says "note queued — delivered when the worker next calls".**
- Journey: steer.
- What's wrong: no worker exists, so this is false reassurance.
- Evidence: `tui/23-steer-to-draft-note-queued.txt`.
- Expected: "No agent is running this task. Start it first?"

**TUI-20. Footer advertises `:new-task  :approve  :spec`.**
- Journey: discoverability.
- What's wrong: none of these exist as palette commands, and `new` returns nothing. The footer string is hard-coded.
- Evidence: `model.ts:4539`; `tui/07-*.txt`.
- Expected: hints generated from real commands, and clickable.

**TUI-21. Help is an unscrollable, truncated wall.**
- Journey: help.
- What's wrong:
  - At 80x24, every line ends in `…` and half the bindings are cut off.
  - `r` is listed twice, and `l` twice.
  - `h` means both "collapse tree group" and "hold/release hold", depending on hidden context.
- Evidence: `tui/09-help-80x24.txt`, `tui/08-*.txt`; `model.ts:1123-1140`.
- Expected: a grouped, scrollable help modal with one key and one meaning.

**TUI-22. Settings and Setup are read-only.**
- Journey: settings and providers.
- What's wrong: Settings says "change values with devweft config set". Setup lists "5 agent(s) installed" but offers no connect action. The empty state says "Connect a provider in the Web UI Setup wizard".
- Evidence: `tui/28-settings-readonly.txt`, `tui/29-setup-readonly.txt`, `tui/25-*.txt`.
- Expected: in-TUI forms to toggle detected CLIs and providers, test a connection and set defaults.

**TUI-23. Idea & Spec chat shows no input echo, and Enter does nothing.**
- Journey: ideation.
- What's wrong: typing "build a todo app" left no visible input. It requires `DEVWEFT_IDEATION_*` environment variables instead of using the connected CLIs.
- Evidence: `tui/30-idea-typing-invisible.txt`.
- Expected: a chat composer that is visible, and that uses any configured provider.

**TUI-24. Borders are SGR 30 on 40 (black on black) in 16-colour mode.**
- Journey: colour.
- What's wrong:
  - In 16-colour mode the borders vanish.
  - In truecolour, `#2A3852` on `#090E1C` is barely visible.
  - The frame forces its own canvas background over the user's terminal theme.
- Evidence: `tui/05-overview-16colour-black-borders.png`, `tui/01-overview-120x30-truecolor.png`; `app.ts:568`, `app.ts:590`.
- Expected: borders of at least 3:1 contrast against the background. Respect the terminal background, or offer that option.

**TUI-25. Light theme pins the active tab to dark `#18243B`.**
- Journey: theme.
- What's wrong: there is a hard-coded fallback.
- Evidence: `app.ts:2270`; `tui/03-light-theme-tab-contrast.png`.
- Expected: use `palette.surface` per theme.

**TUI-26. High-contrast theme is monochrome white.**
- Journey: theme or accessibility.
- What's wrong: the status meaning is lost, apart from glyphs.
- Evidence: `app.ts:577`; `tui/04-high-contrast-theme.png`.
- Expected: high-contrast colours, such as bright green, red and yellow on black.

**TUI-27. Counts contradict each other.**
- Journey: trust.
- What's wrong: the header shows `✖ 8 failed`, but the FAILED tile shows 2. The WAITING tile shows 6, but the tree shows "Waiting (31/32)". The Agents tab shows "Running (3) · Standby (1)", but the header shows 4 running. "Archived (1)" repeats the standby count and has no rows.
- Evidence: `tui/01-*.txt`, `tui/31-*.txt`; `model.ts:6896`.
- Expected: one source of truth per metric, with the same label everywhere.

**TUI-28. Tab focus is barely visible.**
- Journey: focus.
- What's wrong: the only cue is a title colour change. Repeated Tab at 120 columns did not move focus (identical frames). There is no focused border, and no cue in the pane.
- Evidence: `tui/32-tab-focus-only-title-colour.png`; `r10/` identical frames.
- Expected: a bright accent border on the focused pane, plus a dimmed inactive pane.

**TUI-29. No embedded terminal or agent attach.**
- Journey: Agent Manager parity.
- What's wrong: you cannot open a shell in the task worktree, attach to the running agent session, or send raw input. There is no PTY or tmux integration anywhere in `tui/`.
- Evidence: grep of `tui/`, `cli/tui.ts`.
- Expected: an `o` key opens a terminal or attaches to the agent PTY in a split, as Agent Manager does.

### Minor

**TUI-30. Inner section dividers are misaligned.**
- Journey: layout.
- What's wrong: they render `│├────┤│`, so the tees do not join the outer border. This appears in every overview and inspector.
- Evidence: `tui/01-*.txt`, lines 14, 21 and 24.
- Expected: joined `├───┤` or plain inset rules.

**TUI-31. Worker-history time axis does not span the bar at wide sizes.**
- Journey: layout.
- What's wrong: at 200 columns the labels stop at about 60% of the bar width.
- Evidence: `tui/26-200x50-overview-axis-misaligned.txt`.
- Expected: scale the labels to the bar width.

**TUI-32. 200x50 wastes about half the screen.**
- Journey: layout.
- What's wrong: there are empty columns and rows, and no extra panes appear.
- Evidence: `tui/25-*.txt`, `tui/26-*.txt`.
- Expected: show the diff or chat beside the list at ≥160 columns.

**TUI-33. Footer shows developer telemetry before key hints.**
- Journey: polish.
- What's wrong: it shows `received 353 · truecolor · reduced-motion off · 120×30`. At 60 and 80 columns only "q quit" survives.
- Evidence: `model.ts:4574`; `tui/36-60x20-footer-debug-noise.txt`.
- Expected: move telemetry to a debug toggle; key hints come first.

**TUI-34. Startup flashes "Start here — open a repo" and "changes unavailable".**
- Journey: first run.
- What's wrong: this shows for about 200 ms before the data arrives, even with 5 projects.
- Evidence: `tui/25-200x50-startup-start-here-flash.txt` (measured 0.21 s).
- Expected: a skeleton or "loading" state, never a false empty state.

**TUI-35. The created task is confirmed while the list still shows the empty-state copy.**
- Journey: create task.
- What's wrong: "created add-hello-endpoint-193409" appears together with "No tasks … Start here — open a repo" until the next refresh.
- Evidence: `tui/21-created-but-empty-state.txt`.
- Expected: an optimistic insert, with the new row selected.

**TUI-36. Stale error banner survives Esc.**
- Journey: errors.
- What's wrong: "OpenSpec change is required…" stays above the frame after the dialog closes.
- Evidence: `tui/19-stale-error-after-esc.txt`.
- Expected: toasts that time out, or clear on close.

**TUI-37. Agents rows read `demo-free/demo-worker · ? · ?` and `quota ?`.**
- Journey: agents.
- Evidence: `tui/31-agents-question-marks.txt`.
- Expected: "—" or omit the field, and add a label for each field.

**TUI-38. Providers rows show placeholder noise.**
- Journey: providers.
- What's wrong: rows read `Reset -- / -- UTC · source -- · verified --`.
- Evidence: `tui/37-providers-dashes.txt`.
- Expected: show only known fields, in columns.

**TUI-39. Files view shows `0 KiB` for every small file.**
- Journey: files.
- What's wrong: it uses `Math.round(bytes/1024)`.
- Evidence: `model.ts:6962`; `tui/38-files-0kib.txt`.
- Expected: human sizes (B, KiB, MiB).

**TUI-40. Row order inside groups changes between refreshes.**
- Journey: stability.
- What's wrong: beta-07 was listed first, then gamma-13 was.
- Evidence: `r13/` 120x30 versus 60x20.
- Expected: a stable sort.

**TUI-41. Header branch label shows `task/alpha-01-alpha-01` in all-projects mode.**
- Journey: header.
- What's wrong: the branch belongs to an invisible selected task.
- Evidence: `r13/03-200x50.txt`.
- Expected: show the project branch only when scoped.

**TUI-42. Selection marker is a lone `▸` with no row highlight, and the status glyphs in the Tasks list are uncoloured.**
- Journey: visual.
- What's wrong: the tree glyphs are coloured, but the list glyphs are not.
- Evidence: `tui/02-tasks-inspector-120x30.png`.
- Expected: a full-width highlight bar and coloured status pills.

**TUI-43. The inspector RESOURCES bars have different widths.**
- Journey: visual.
- What's wrong: the cpu bar is 8 cells and the mem bar is 3, and a `workers` row is empty.
- Evidence: `tui/02-tasks-inspector-120x30.png`.
- Expected: fixed-width gauges.

**TUI-44. CLI `project add` registered `existing-app` with target branch `main`, but the repo is on `master`.**
- Journey: open project (CLI).
- Evidence: `devweft project list` versus `git branch`.
- Expected: detect the default branch.

### Nits

**TUI-45. Clock repaints about 1.3 KB/s while idle.**
- Journey: perf over SSH.
- What's wrong: 13 KB in 10 s with no activity.
- Evidence: `j_lat` measurement.
- Expected: repaint only the clock cell, or update once a minute when idle.

**TUI-46. KPI strip leaves a blank row before the main frame, and appears or disappears between renders.**
- Journey: layout.
- Evidence: `tui/01-*.png`; `r7/01-start` (no tiles) versus later frames (tiles).
- Expected: a stable layout.

**TUI-47. `/tmp` holds thousands of leaked `devweft-apartment-pack-*` test directories.**
- Journey: test hygiene.
- What's wrong: they also bloat the folder browser.
- Evidence: `tui/15-*.txt`.
- Expected: tests clean up their temporary directories.

**TUI-48. View tab `3 Agents 4` abbreviates to `3 Agt` at 60 columns, while `5 Rev` and `4 Prov` are inconsistent.**
- Journey: polish.
- Evidence: `r13/04-60x20.txt`.
- Expected: use icons, or a consistent abbreviation scheme.

## Missing features compared with Agent Manager

Agent Manager is a tmux-based multi-agent manager. Against it, the DevWeft TUI is missing:

1. **Sessions list with live state per agent.** DevWeft's "Agents" view is static text with `?` fields. Nothing is selectable, and there is no attach.
2. **Chat with an agent.** Agent Manager shows the full transcript and lets you type to the live agent. DevWeft shows "conversation unavailable" (TUI-01) and no transcript model (TUI-02). The steer box only queues a note.
3. **Terminals.** Agent Manager can create, list, read and send to terminals. DevWeft has no terminal pane and no "open shell in worktree".
4. **Review diffs with comments.** Agent Manager has `review` and `review_comment`. DevWeft has a one-hunk viewer with no file list and no inline comments (TUI-04).
5. **Task list with claim, dependency and status editing.** DevWeft cannot start, assign, edit, delete or set dependencies from the TUI. `markReady`, `edit` and `delete` exist in the seam but have no reachable key.
6. **Create a session or agent with a chosen CLI.** You cannot pick claude, codex, cursor, opencode or antigravity per task. Setup only counts "5 agent(s) installed".
7. **Worktree per session, created and shown.** The checkout path is only used to shorten log paths. It is never shown, and you cannot open it.
8. **Groups and projects that actually scope** (TUI-05, TUI-16).
9. **File reservations and conflict view.** These are absent.
10. **Kill, revive and archive an agent session.** Only pause, retry, cancel and hold exist, on tasks.
11. **Notifications when an agent needs input.** "needs you" is a tree group with no bell, toast or desktop notification.
12. **Mouse-first operation.** Agent Manager works through tmux mouse mode. DevWeft's mouse support is limited to switching tabs (TUI-10, TUI-11, TUI-12).

## Redesign proposal

The design draws on lazygit for panels and diffs, k9s for the command bar and live tables, btop for colour and gauges, and gitui for focus rings. Implementers should treat this as the target.

### 1. Layout: three panes and a command bar at 120 columns or more

```
╭─ ◆ DevWeft ─ existing-app ▾ ─ main ──────────────────── ● 2 running  ◆ 1 review  ✖ 0 ── 14:02 ─╮
│ [1 Tasks]  2 Agents  3 Review  4 Specs  5 Files  6 Providers            ⌕ /search   ⌘ :command │
├─ PROJECTS ─────────┬─ TASKS (5) ── filter: all ▾ ──────────────┬─ CHAT · hello-api ── claude ─────┤
│ ● existing-app   3 │ ▌◐ hello-api      Add hello endpoint  2m │ you      Add a GET /hello route  │
│ ○ fresh-app      0 │  ◆ auth-fix       Fix token refresh  12m │ claude   I'll add src/hello.ts … │
│ ○ demo-alpha    14 │  ○ docs-pass      Update README       — │  ▸ tool Edit src/hello.ts  +12 -0│
│ + New project   n  │  ◌ draft-1        (draft) ▶ Start      — │  ▸ tool Bash npm test   ✔ 3 pass │
│ ⤓ Open repo…    o  │                                          │ claude   Done. Ready for review. │
│                    │                                          │──────────────────────────────────│
│ AGENTS             │                                          │ › type to steer the agent…   ⏎   │
│ ◐ claude    1 task │                                          ├─ CHANGES (2 files) ──────────────┤
│ ○ codex     idle   │                                          │ M src/hello.ts      +12 −0       │
│ ○ opencode  idle   │                                          │ M src/index.ts       +1 −0       │
╰────────────────────┴──────────────────────────────────────────┴──────────────────────────────────╯
 ⏎ open  s start  a approve  x changes  d diff  t terminal  n new task  : commands  ? help   q quit
```

- **Left (22–28 columns):** projects (a switcher that really scopes), plus "New project" and "Open repo…", with an Agents list below.
- **Centre:** a table of the current view with a full-row cursor bar (`▌` plus a background tint), coloured status pills and relative time.
- **Right:** contextual detail. For a task, this is a Chat tab (transcript plus composer) stacked over a Changes tab (file list). For a review, it is the diff. `Tab` cycles panes, and `z` zooms the focused pane full-screen.
- **Under 120 columns:** two panes (list and detail).
- **Under 90 columns:** one pane with a breadcrumb (`Tasks › hello-api › Chat`), where Enter drills in and Esc backs out.
- **Footer:** generated from the focused pane's real actions. Each chip is clickable. Telemetry is hidden behind `F12`.

### 2. Screens

- **Diff (`d`, or Enter in Review).**
  - Lazygit-style: the file list on the left with M, A or D and +/− counts, and a unified diff on the right.
  - The diff has gutter line numbers, a coloured hunk header, `+` lines on a green tint, `−` lines on a red tint and syntax colour where cheap.
  - Keys: `J`/`K` move between files, `n`/`p` between hunks, and `v` toggles split view.
  - `c` adds a comment on the cursor line; comments are sent with "request changes".
- **Chat (Enter on a task).**
  - One transcript model for every CLI adapter. Turns from you, the agent and tools.
  - Tool calls are collapsible and show the command, its exit status and the duration.
  - File edits link to the diff.
  - The composer is always visible at the bottom. It sends to the live agent session, or offers "Start agent" when no session exists.
- **Terminal (`t`).**
  - A PTY split rooted at the task worktree. It either attaches to the agent's tmux or PTY, or opens a shell.
  - `Ctrl-\` returns focus to the TUI.
- **New project (`n` in Projects, or `:new project`).**
  - Form fields: Name, Folder (with path completion), Init git (✓), Default branch (detected), Provider/agent default, and OpenSpec init (✓).
  - A preview line shows what will happen. Enter creates, then the TUI switches to the new project.
- **Open repo (`o`).**
  - A path input with Tab completion and fuzzy matching under $HOME, plus a recent-repos list.
  - Git repos are marked `⎇ branch`, hidden folders sit behind `.`, and a confirm sheet shows the editable id and the detected branch.
- **New task (`n` in Tasks).**
  - A visible form with Tab-able fields: Title, Objective (multi-line), Acceptance, Spec change (pick or create), Agent (claude, codex, cursor, opencode or antigravity), Model, and "Start now" (✓).
  - Footer buttons `[Create]` and `[Create & start]`.
- **Providers and Settings.**
  - A table of detected CLIs and gateways with live status.
  - Space toggles enable, `T` tests the connection, and Enter edits the defaults.
  - Settings is a form, not a pointer to the CLI.

### 3. Colour palette

The dark palette is the default. It is tested for at least 4.5:1 text contrast and at least 3:1 border contrast.

| Token | Hex | Use |
|---|---|---|
| bg | terminal default (do not paint) | canvas: respect the user's theme |
| surface | `#161B2E` | modal, focused-row tint |
| border | `#3B4766` | inactive pane border |
| border-focus | `#7AA2F7` | focused pane border and title |
| text | `#E6E9F2` | primary |
| text-dim | `#8A93AD` | secondary and meta |
| running | `#7AA2F7` | ◐ running |
| review | `#BB9AF7` | ◆ awaiting review |
| done | `#9ECE6A` | ● verified, integrated, `+` diff |
| failed | `#F7768E` | ✖ failed, rejected, `−` diff |
| waiting | `#E0AF68` | ○ queued or blocked |
| draft | `#565F89` | ◌ draft |
| accent | `#2AC3DE` | keys in footer, links, search hits |

Rules for the palette:

- 256-colour and 16-colour terminals each get a hand-picked mapping table. This is never chalk's automatic downsampling, which produced black-on-black borders.
- Light theme uses the same roles, darkened.
- High-contrast theme uses bright ANSI colours on black, never all white.
- NO_COLOR produces plain text, with glyphs and words carrying the meaning.

### 4. Key map

The key map is one meaning per key, everywhere. It is shown in the footer and in help.

| Key | Action |
|---|---|
| `1`–`6` | views |
| `Tab` / `S-Tab` | next / previous pane |
| `z` | zoom pane |
| `↑↓` / `j k` | move the cursor in display order |
| `g` / `G` | top / bottom |
| `PgUp` / `PgDn` | page |
| `Enter` | open / drill in |
| `Esc` | back / close modal |
| `/` | search (all projects when unscoped) |
| `f` | filter |
| `:` / `Ctrl-K` | command palette (every action listed, with its key) |
| `n` | new (project in Projects pane, task in Tasks) |
| `o` | open repo |
| `s` | start task (mark ready and assign) |
| `S` | stop / pause |
| `R` | retry |
| `a` | approve |
| `x` | request changes (with note) |
| `i` | integrate |
| `c` | cancel |
| `d` | diff |
| `t` | terminal |
| `e` | edit task |
| `D` | delete task (with confirm) |
| `m` | steer / message agent |
| `p` | project switcher |
| `T` | theme |
| `?` | help |
| `q` | quit |

Further key-map rules:

- Remove the context-dependent `h` hold binding; use `H`, or the palette, for hold.
- Remove the hidden capital `T`/`L` sub-modes in forms.
- Every destructive action shows the target id in the confirm prompt.

### 5. Mouse support

- Enable `?1000h`, `?1002h` (drag) and `?1006h` SGR. Add `?1003h` (hover) only if it is cheap.
- Hit-test by pane rectangle first, then by row index inside the pane. Never by searching the row text.
- **Click:** focus a pane and move the cursor. **Double-click:** open. **Right-click:** a context menu with the same actions as the footer.
- The wheel scrolls the pane under the pointer.
- Tabs, footer key chips, modal buttons, list items and the close `×` are all clickable.
- A drag on the pane divider resizes the pane.
- Click outside a modal to close it.

### 6. Acceptance checks for the rework

These checks run as PTY end-to-end tests, not unit tests:

1. Starting from an empty home, create a project, open a repo, create a task, start it on a real CLI, see the chat stream, see the changed files and diff, approve it, and see it integrated. Use keyboard only, then mouse only.
2. Switching projects changes every count, list and event to that project.
3. The conversation contract is shared by the API and the TUI, so a mismatch fails CI.
4. Screens at 80x24, 120x30 and 200x50 show no clipped modal headers and no in-flow overlays. The help modal scrolls.
5. 16, 256 and truecolor captures all have visible borders, and status colours appear in every view.
