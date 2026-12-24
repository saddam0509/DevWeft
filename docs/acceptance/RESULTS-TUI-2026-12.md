# TUI acceptance results, 2026-12

- Date: 2026-12-24
- Build: `2e7368d7` (HEAD moved to `98041764` during a pause in the run; the commits between touch serve, discovery and web, not `src/tui`)
- Scope: TUI-SCR, TUI-KEY, TUI-ACT from [TEST-CASES-2026-12.md](TEST-CASES-2026-12.md). Local run from source, not the installed product, not CI.
- Fixtures (all under one scratch directory, loopback only): FX-DEMO (`seed.ts`), FX-RUN (stand-in `opencode`, extended with an interactive echo mode and a longer `busy` sleep), FX-EMPTY, FX-CHAT (local stand-in provider that streams slowly). tmux socket `tuiacc`.
- Counts: **38 pass, 32 fail, 8 partial, 0 blocked, 0 not run** (78 cases).
- Captures: [evidence/acceptance-2026-12/tui/](../research/evidence/acceptance-2026-12/tui/).

"C1 footer" below means: the last row is cut before `? help` (80x24 and, on F1/F2, also 120x30).

| Case | Result | Evidence |
|---|---|---|
| TUI-SCR-01 | fail | F1 first, wordmark, `v0.1.0`, project, `⎇ main`, counts, route, clock. 120x30: header has no `cpu`/`ram` (only at 200 columns); C1 footer at 80 and 120. |
| TUI-SCR-02 | fail | Legend, rows, FOCUS, collapsed projects, computer box correct (mem 66% and disk match the OS; cpu `—` on first paint). C1 footer. |
| TUI-SCR-03 | fail | Tabs, Ponytail bar, stats, input correct. Task agent has no `dir` line; `ctrl+p cycle` hidden at 80/120; C1 footer. |
| TUI-SCR-04 | fail | No user bubble with the objective, no `DevWeft agent` header, no diff preview; raw `{"jsonrpc":"2.0",…}` lines shown. Tool chips not exercisable (stand-in emits no tool calls). |
| TUI-SCR-05 | fail | Header, seven tiles (RUNNING 0, IN REVIEW 1, READY 2 match API), six panels present. C1 footer at 80 and 120. |
| TUI-SCR-06 | fail | Chat list, conversation, rail `BRS/OpenSpec/Tasks` correct. C1 footer at 80. |
| TUI-SCR-07 | fail | Vault shows `Vault 2` for API `total 1` (a `status backend=…` pseudo-row is counted). Only `…WXYZ` shown. C1 footer at 80. |
| TUI-SCR-08 | pass | All nine F5 tabs filled; no blank or "not implemented". (At 80 columns the tab bar cuts off `Setup`, `About`.) |
| TUI-SCR-09 | fail | Enrolment line, chapter list, hints correct. Learn has no wordmark row and no `? help` (C1). |
| TUI-SCR-10 | fail | 80x24 F1: no input line and no Ponytail bar until `⏎` focuses the agent. C1 footer. |
| TUI-SCR-11 | fail | F4 says only `Nothing here yet.` (no key named). F2 Activity on an empty home shows `✖ listing-failed`. No `undefined`/`NaN`. |
| TUI-SCR-12 | fail | Redraws in under 1 s, screen and selection kept; C1 footer at 80 and 120. |
| TUI-SCR-13 | partial | `--no-color`: no colour SGR, states by word. `DEVWEFT_ASCII=1`: boxes are ASCII but `◆ ◐ ● ○ ✓ ✖ ⏎ ⇅` remain. |
| TUI-SCR-14 | pass | bg `#090e1c`, border `#26324a`, keys `#80b2ff`, multi-colour wordmark. |
| TUI-KEY-01 | fail | 25 of 30 transitions pass. From Learn, F1-F5 and 1-5 do nothing (only `Esc`). |
| TUI-KEY-02 | partial | One step per key, ends clamp. On a collapsed project row (and after `G`) the FOCUS badge and right pane stay on another agent. |
| TUI-KEY-03 | pass | `Focused` badge, `ctrl+q` keeps typed text. |
| TUI-KEY-04 | pass | Raw screen matches `/screen`; second `ctrl+t` restores Chat. |
| TUI-KEY-05 | fail | Diff and headers shown. No file/hunk keys exist; `n` inside the diff opens `New task`; `?` lists none. |
| TUI-KEY-06 | pass | ultra, off, lite, full; `…/quality` agrees each time. |
| TUI-KEY-07 | fail | Review prompt opens on a review task. Running task: `✖ busy-9 has no terminal session` (status not named). No request sent. |
| TUI-KEY-08 | pass | Form fields present; `Esc` closes; task count unchanged. |
| TUI-KEY-09 | pass | Picker lists only the installed `opencode`; `Esc` closes. |
| TUI-KEY-10 | fail | F1, F2, F4 pass. F3 `/qqq` shows `No chats yet — n starts one` instead of no match. |
| TUI-KEY-11 | fail | F1-F5: `:` and `ctrl+k` open, run, `Esc` closes. Learn has no palette. |
| TUI-KEY-12 | fail | F1-F5 help matches keys. `?` does nothing in Learn; `? help` is cut from F1/F2 footers. |
| TUI-KEY-13 | pass | `⏎`, `a`, `i`, `M`, `n` as specified; confirms name the task or branch. (`i` acts on the selected row, not the Needs-you item.) |
| TUI-KEY-14 | fail | `Tab`/`S-Tab` on F2 change nothing; only the task list has a selection. |
| TUI-KEY-15 | partial | Send and newline (Alt+⏎ or CSI-u) stored correctly; plain tmux S-Enter sends. **`Esc` does not stop a reply** (reply completed and was stored). |
| TUI-KEY-16 | fail | `/brs /spec /tasks /model` run. **`/zzz` is sent to the model as a chat message.** |
| TUI-KEY-17 | pass | Footer keys (`a e t Space D`, `e p i s p a u`) open their form or confirm. |
| TUI-KEY-18 | partial | Reader, chats, complete, reopen, confirm, back work. `b` blocks at once (no reason); `i` on a chapter opens briefs first; `c` on a not-started chapter is silent. |
| TUI-KEY-19 | fail | Workspace `q` and `ctrl+c` exit 0, mouse mode restored, `q` typed in fields. In Learn `q` does nothing and `ctrl+c` only returns to the workspace. |
| TUI-KEY-20 | fail | Bracketed paste containing a newline is dropped entirely (input stays empty); single-line paste works. Without bracketed paste the newline sends the first half. |
| TUI-KEY-21 | pass | Chat, Raw CLI, Diff, Info clicks switch. |
| TUI-KEY-22 | pass | Agent row, collapsed project, input respond. No tool chip on screen to click. |
| TUI-KEY-23 | pass | All four levels stored; review, audit, debt delivered. |
| TUI-KEY-24 | pass | Footer entries and `a approve`, `⏎ fill in`, `M merge` act. (The `i integrate` hint turns into `↑↓ select` unless that task is selected.) |
| TUI-KEY-25 | fail | F1 panes scroll separately. On F2 the wheel over Activity moves the Tasks selection. |
| TUI-KEY-26 | pass | Click outside closes the dialog; task count unchanged. |
| TUI-KEY-27 | pass | `--no-mouse`: mouse mode off, click ignored, keys reach the screens. |
| TUI-ACT-01 | pass | Project created; `main` with 1 commit. |
| TUI-ACT-02 | pass | Registered with `main`; HEAD and working tree unchanged. |
| TUI-ACT-03 | fail | Start now unticked: toast `created … as a draft — F2 then s starts it`, task is `ready` at once and then leased. `tasks.md` line exists on `ai/integration`, not in the checked-out tree. |
| TUI-ACT-04 | partial | ready, running, awaiting-review followed on screen; branch holds the stand-in commit. No draft to start by hand (the scheduler promotes it). |
| TUI-ACT-05 | pass | Running session, worktree exists, focused. (First attempt exited because the fixture had no interactive mode.) |
| TUI-ACT-06 | pass | `ping` in `/screen`. |
| TUI-ACT-07 | pass | Note stored; bubble `waiting for the agent to read it`. |
| TUI-ACT-08 | pass | `prompt-t1.txt +16 −0` equals `git diff --stat` in the task checkout. |
| TUI-ACT-09 | pass | No: nothing. Yes: `reviewed`, event actor `cli`, leaves Needs you. |
| TUI-ACT-10 | fail | Task `rejected`, follow-up carries `Reviewer requested: add a test`, nothing merged. The comment is in neither conversation. |
| TUI-ACT-11 | pass | `integrated`; `ai/integration` has the commit; `main` unchanged. |
| TUI-ACT-12 | pass | `main` has the commit, `approved-merge`, tree clean. |
| TUI-ACT-13 | pass | Review request appears as a turn. |
| TUI-ACT-14 | pass | Audit and debt sent; without an agent `✖ no agent selected`. |
| TUI-ACT-15 | fail | Kill (with No/Yes) and revive work. Earlier turns (`ping`) disappear from Chat after revive. |
| TUI-ACT-16 | pass | cancel, retry (follow-up), hold, release, delete; refusals are sentences. (Delete is offered for cancelled tasks with attempts, then refused.) |
| TUI-ACT-20 | pass | Three partial captures, final equals the stand-in reply, stored. |
| TUI-ACT-21 | fail | BRS file and rail done (file on `ai/integration` only). Second `/brs` is not refused: an empty commit is made, no message. |
| TUI-ACT-22 | pass | Change files written; `openspec validate --strict` valid; rail done. |
| TUI-ACT-23 | pass | 2 tasks for 2 unchecked lines, each names the change. (Rail `✖` once while a tester worktree held `ai/integration`; retry `●`, no duplicates.) |
| TUI-ACT-24 | pass | Rename and delete (No/Yes); exported files remain. |
| TUI-ACT-25 | fail | `custom` + loopback: test refused (by design; `local` kind connects). **Removing a custom provider that declares models fails: `FOREIGN KEY constraint failed`** (API 500). Web list not compared. |
| TUI-ACT-26 | fail | add, sign in, sign out, clear pause work. No pause action in the TUI. |
| TUI-ACT-27 | pass | Add, disable, enable, remove match API. (An enabled custom CLI never appears in the `N` picker either.) |
| TUI-ACT-28 | pass | Rows equal `/v1/models`; refresh refused with the reason. |
| TUI-ACT-29 | fail | Add, verify, remove work; full key never on screen or in logs. No rotate, export or import. Toast `✔ verified` while the row says `verified: failed`. |
| TUI-ACT-30 | pass | Enrolled; chapter 1 current. |
| TUI-ACT-31 | pass | Heading, scroll to end, briefs and glossary. |
| TUI-ACT-32 | partial | Wrong path not verified, right path verified, count +1. After verify the selection jumps away, so the failed check is visible only after selecting the chapter again. |
| TUI-ACT-33 | pass | learner-confirms, openspec-valid, tests-pass match real checks. (Controller PATH had to include `openspec`.) |
| TUI-ACT-34 | fail | `b` asks no reason; refused verb says nothing. Complete and reopen work. |
| TUI-ACT-35 | pass | Chats seeded with only the brief (labelled synthetic) or chapter; nothing sent to the provider. |
| TUI-ACT-36 | partial | Packs `[installed]`, mission enrolled. Network could not be disabled (no user namespace). |
| TUI-ACT-37 | pass | `stallMinutes` 22 in API and after reopen; other rows refuse edit. |
| TUI-ACT-38 | partial | Security, device, local models, licences (25) match the API. Pairing code issued; expiry not observed. |
| TUI-ACT-39 | fail | Decline installs nothing; search finds the seeded hit; plan writes nothing. Accept: `✔ installed tokeneconomizer:claude-code` but the state stays `available` (the controller PATH had no `claude`, so the toast is not backed by any check). Apply also writes `spendPolicy` (the default value), not in the listed changes. |
| TUI-ACT-40 | fail | Setup shows yes/no only (no versions), no quality-stack step, no graphify install. |

## Also seen (outside the cases)

- Add-agent form truncates the refusal reason (`command[0] "…` then `…`).
- Approve dialog says `full diff: n to close, then d`; the Agents diff key is `ctrl+d`.
- Learn: the selection jumps to the top after `s`/`v`/`b`.
- Models table shows price as raw JSON (`{"inpu…`).
- Multi-line chat input shows only the last line.
- Spec, BRS and task-link commits can land on `ai/integration` only, so they are absent from the user's checkout.

## Fixes and re-verification (2026-12-24, after the run)

Each failed or partial case was fixed, or classified with a reason. "Live" means re-checked in the TUI against the fresh install (real controller, `tmux` capture); "unit" means a test that fails without the fix. All commits are on `docs/foundation`.

| Case | Outcome | Commit | Check |
|---|---|---|---|
| SCR-01..06, 12 (C1 footer) | fixed: `? help` is always kept; chips before it drop | `80c48243` | unit (80/120 cols, five screens) |
| SCR-01 (cpu/ram at 120) | by design: the header drops cpu/ram first when short; F1's computer panel shows them | — | — |
| SCR-03 (`dir`, `ctrl+p cycle` at 80/120) | by design: lower-priority hints drop on narrow widths; `?` lists them | — | — |
| SCR-04 | fixed: brief bubble opens the chat; code-mode DevWeft calls read `devweft task complete`; web transcript reads parsed turns with relative paths | `5c3b3219`, `c51a2efd`, `7d6f1be8` | live (TUI and Chrome) + unit |
| SCR-07 | fixed: vault count excludes the status row | `ab8d863a` | live |
| SCR-09, KEY-01/11/12/19 | fixed: Learn is no longer a trap (F-keys, `?`, `:`/`ctrl+k`, `q`, `ctrl+c`) | `9b2a3465` | live + unit |
| SCR-10 | by design: 80x24 shows one panel at a time; `⏎` focuses the agent | — | — |
| SCR-11 | fixed: empty tables name the key that adds one; `listing-failed` reads in words | `ab8d863a`, `c7eb5973` | live + unit |
| SCR-13 | fixed: ASCII mode folds every glyph at the canvas | `b53360d1` | unit (fails without the fix) |
| KEY-02 | by design: a project row is not an agent, so the pane keeps the last agent and FOCUS marks it; `G` onto an agent moves the pane | — | — |
| KEY-05 | fixed: Diff tab `n`/`N` hunks, `]`/`[` files, own footer | `2a971003` | live + unit |
| KEY-07 | fixed: `ctrl+r` on a finished task names its status | `5c463426` | live |
| KEY-10 | fixed: F3 filter with no match says so | `ab8d863a` | live |
| KEY-14 | not changed: F2 has one keyboard list; every "Needs you" item is also a Tasks row | — | — |
| KEY-15 | fixed: `Esc` stops a streaming reply | `2bd8e400` | live (ollama) + unit |
| KEY-16, KEY-20 | fixed: unknown `/command` refused; multi-line paste kept | `2215b46e` | live + unit |
| KEY-18 | fixed: `c` on a not-started chapter now says why (see ACT-34); `b` stays one key, as on the web | `5f8c0cf7` | unit |
| KEY-25 | fixed: wheel over Activity no longer moves Tasks | `154dd504` | live (SGR wheel) |
| ACT-03 | fixed: Start now unticked creates a held draft | `c05b6957` | live |
| ACT-04 | by design: the scheduler promotes complete drafts unless held (ACT-03) | — | — |
| ACT-10 | fixed: request-changes comment shown in Activity (TUI and web) | `d8a0b4ec` | live + unit |
| ACT-15 | stand-in limit: the TUI chat of an interactive session is the CLI's own screen; real CLIs redraw history with their resume flag (`--continue`, `resume --last`); the stand-in does not | — | re-check with real OpenCode in the journeys |
| ACT-21 | fixed: unchanged spec content is a noop, not an empty commit | `b8eb5ddb` (+ test `883a2833`) | unit |
| ACT-25 | fixed: deleting a provider with declared models | `9e01615a` | unit (fails without the fix) |
| ACT-26 | fixed: account pause (`p`: 30m, 2h, 1d or a local time) | `604d98e7` | live (pause, then clear) + unit |
| ACT-29, ACT-39 | fixed: vault rotate/export/import; `ok:false` answers shown as errors | `e6c82151`, `81f06015` | live |
| ACT-32 | fixed: the chapter stays selected after verify | `54aaf40e` | unit |
| ACT-34 | fixed: a refused verb says why; `b` takes no reason (server and web have none) | `5f8c0cf7` | unit |
| ACT-36, ACT-38 | environment limits (no user namespace; expiry not waited for) | — | — |
| ACT-40 | fixed: Setup shows versions, sign-in, reachability, quality stack with `i`/`o`/`b` | `a973a1fc` | live (graph build on an empty repo reports it plainly) |

Found while fixing: the custom-CLI gap (also in the web picker) `63f27114`; form placeholders now read `e.g. …` `604d98e7`; long toasts end with `…` `751de1b8`; Models price shows `$in/$out` `ab8d863a`; retry/request-changes follow-ups start from the latest `ai/integration` `883a2833`.
