# DevWeft test cases, 2026-12 (TUI redesign, quality stack, Learn, sync, providers, journeys)

Companion to [SCENARIO-CATALOGUE.md](SCENARIO-CATALOGUE.md); results go in [RESULTS.md](RESULTS.md), never here. A case passes only when **every** expected result holds and the evidence is captured. A passing unit test is supporting evidence, not a pass. JOURNEY and PROV cases run on the installed product.

Traces: OpenSpec changes `tui-agents-command-center`, `default-quality-stack`, `learn-chapter-content`, `learning-path-packs`; PRD DW-003, DW-005, DW-008, DW-012, DW-013, DW-021, DW-024, DW-025, DW-026; ADR-018, ADR-020, ADR-036, ADR-044.

## Conventions

- **Level:** `A✓` automated now; `A` automatable with `packages/devweft/test/e2e/harness/`, not yet written or skipped until merge; `M` manual (browser, real provider, installed product, visual judgement).
- **Pri:** P0 release blocker, P1 before website captures, P2 should pass.
- **†** key or label not fixed by the approved spec or prototype. It is the expected value (carried over from the current keymap); if the merged build differs, the `?` help must show the real key and this file is corrected before the case is run.
- **Capture:** `T` = `tmux capture-pane -p` and `-e` text; `S` = screenshot; `API` = response JSON; `G` = `git log --oneline --all --graph`, `git status --porcelain`; `E` = `devweft logs --events --json`.
- **Never** capture or paste `<config>/api-token` or any provider key.
- **Task list API:** `GET /v1/tasks?project=<id>` (project is mandatory; `status=` and `limit=` optional). `count(P, s)` below = `total` of `GET /v1/tasks?project=P&status=s&limit=1`.
- **Colours:** bg `#090e1c`, panel border `#26324a`, raised `#18243b`, text `#f1f5ff` / `#a9b7d0` / `#8597b5`, keys `#80b2ff`.
- **Run automated:** `export PATH=$HOME/.nvm/versions/node/v24.21.0/bin:$PATH && node --test packages/devweft/test/e2e/harness/harness.test.ts packages/devweft/test/e2e/sync-api.test.ts`. `DEVWEFT_E2E_UNMERGED=1` also runs the skipped cases. `npm test` and `npm run typecheck` do **not** include `test/e2e`.

## Fixtures

| Id | Content |
|---|---|
| FX-EMPTY | Isolated controller, temp `DEVWEFT_HOME`, no project (`startController()`). |
| FX-DEMO | Temp home seeded by `node scripts/demo/seed.ts --home $H --force`, then `serve --port 0`. Projects include `demo-alpha` with tasks in several states, one awaiting review, spec change `search-index`. |
| FX-RUN | `startController({ standInAgent: true })`, project `alpha` (`project add alpha <path> --create`), `catalogue refresh`. Stand-in agent commits `prompt-<task>.txt`; ids starting `busy` stay running. |
| FX-CHAT | Any of the above plus `startFakeProvider()` (OpenAI-compatible loopback). |
| FX-REAL | Installed product, real free routes only (OmniRoute free models, Ollama, opencode free). |
| FX-REPO | `buildRepo()`: branch `main`, 3 commits, `src/`, one passing test command. |

## TUI-SCR: screens render as the prototype

Each TUI-SCR case runs at **80x24, 120x30 and 200x60** and records one capture per size. Common checks for every size (`C1`): no line wider than the terminal; every panel has all four rounded corners `╭╮╰╯`; no `�`; cell (0,0) bg `#090e1c`; wordmark `D E V W E F T` on row 0; footer on the last row lists the screen's keys and ends with `? help` fully visible. Compare 200x60 captures by eye with `docs/design/tui-prototype/`.

| Id | Pre | Steps | Expected | Evid. | Lvl | Pri |
|---|---|---|---|---|---|---|
| TUI-SCR-01 | FX-DEMO | `devweft tui` | F1 Agents shown first. C1. Row 0: wordmark, version equal to `devweft version`, project id, `⎇ main`, `<n> agents` with per-state counts, route, `cpu <n>%`, `ram <n>%`, `HH:MM`. | T,S | A | P0 |
| TUI-SCR-02 | FX-RUN, tasks `busy-1`,`busy-2` running, projects `beta`,`gamma` | F1 | Left: group legend `alpha` with state counts; each agent has glyph, name, state, CLI, age, a `❯` line and a `↳` line; focused one carries `FOCUS` and bg `#18243b`; other projects one collapsed line each with counts or `no agents`. `computer` box: `cpu`, `mem`, `disk`, `net`; percentages within 5 points of `/proc` and `df`. | T,S | A | P0 |
| TUI-SCR-03 | as 02 | F1, look at right pane | Legend: agent name, `CLI · model` badge, `task <id>`. Lines `branch task/…`, `dir …`, state and age. Tabs `Chat`, `Raw CLI ctrl+t`, `Diff ctrl+d`, `Info`; Chat underlined. Ponytail bar `off lite full ultra`, `[ full ]`, one-line meaning, `ctrl+p cycle`, `review audit debt`. Stats `task tokens agent time tests cost`. Input `❯ Message <agent>…` with `/brs /spec /tasks /model`. Unknown values show `—`, never `0` or `undefined`. | T,S | A | P0 |
| TUI-SCR-04 | FX-RUN, one completed task | F1, focus it, Chat tab | User bubble with the task objective; agent header `DevWeft agent · <cli> · turn <n>`; tool chips `read`, `edit … +n -n`, `ran … ` matching `GET /v1/tasks/:id/transcript`; diff preview with `+` lines in the success colour. | T,API | A | P0 |
| TUI-SCR-05 | FX-DEMO | F2 | Header contains `› demo-alpha › Command Center`, `● live`, `free-only`. Seven tiles `RUNNING IN REVIEW READY NEEDS INPUT DONE TODAY FIRST-PASS FREE QUOTA`. RUNNING = count(P,leased)+count(P,running); IN REVIEW = count(P,awaiting-review); READY = count(P,ready). Panels `Tasks <total>` (columns title, status, agent, age), `Needs you`, `Activity`, `Providers`, `Specs`, `Quality stack`. C1. | T,S,API | A | P0 |
| TUI-SCR-06 | FX-CHAT, 2 chats | F3 | Chat list (both titles), conversation, spec rail `BRS`, `OpenSpec`, `Tasks` with done/not-done state equal to the files in the project. C1. | T,S | A | P0 |
| TUI-SCR-07 | FX-DEMO plus 1 provider, 1 agent, 1 vault key | F4 | Sections providers, accounts, agents, models, vault; row counts equal `total` of `/v1/providers`, `/v1/accounts`, `/v1/agents`, `/v1/models`, `/v1/vault/keys`; detail pane for the selection; no secret value, vault shows last 4 only. C1. | T,API | A | P0 |
| TUI-SCR-08 | FX-DEMO | F5 | Entries settings, security, device, local models, plugins, knowledge, recipes, setup, about; each opens a filled panel (no `not implemented`, no blank). C1. | T | A | P0 |
| TUI-SCR-09 | FX-EMPTY + pack installed + project | L | Learn frame: enrolment line `Chapters · n/10 verified/completed`, chapter list with status, hints for the selected chapter. C1. | T | A | P0 |
| TUI-SCR-10 | FX-DEMO | 80x24, visit F1..F5, L | Left column collapsed; focused pane usable; input line and Ponytail level visible on F1; no overlapped text, nothing cut mid-glyph. | T per screen | A | P0 |
| TUI-SCR-11 | FX-EMPTY | F1..F5, L | Each screen shows an empty-state sentence naming the key that creates the first item. No `undefined`, `NaN`, `[object`. | T | A | P1 |
| TUI-SCR-12 | FX-DEMO | resize 120x30 to 80x24 to 200x60 while open (`tmux resize-window`) | Redraw within 1 s, same screen and selection, C1 at each size. | T | A | P1 |
| TUI-SCR-13 | FX-DEMO | run with `--no-color`, and with `DEVWEFT_ASCII=1` | No colour SGR; states still distinguishable by word; ASCII mode has no box-drawing or emoji glyph. | T | A | P2 |
| TUI-SCR-14 | FX-DEMO | sample colour cells on F1 and F2 | bg `#090e1c`, border `#26324a`, key names `#80b2ff`; wordmark letters use at least 2 colours. | T `-e` | A | P1 |

## TUI-KEY: every key and every click

Rule for every row: after the key, assert the stated screen text; where the action is not possible the TUI shows a sentence saying why and sends no request (check `E`).

| Id | Screen | Steps | Expected | Lvl | Pri |
|---|---|---|---|---|---|
| TUI-KEY-01 | all | F1, F2, F3, F4, F5, `L` from each other screen (36 transitions) | Target screen marker appears: Agents / `Command Center` / chat list / `providers` / `settings` / `Chapters`. | A | P0 |
| TUI-KEY-02 | F1 | `j`,`k`,Down,Up,`g`,`G`,PgDn,PgUp | FOCUS badge moves exactly one row per step; ends clamp, no wrap; right pane follows. | A | P0 |
| TUI-KEY-03 | F1 | `⏎` on an agent; `ctrl+q` | Footer badge `Focused`, typing goes to the input; `ctrl+q` returns to list, typed text kept. | A | P0 |
| TUI-KEY-04 | F1 | `ctrl+t` twice | Raw screen equals `GET /v1/sessions/:id/screen` (last non-blank line matches); second press restores Chat. | A | P0 |
| TUI-KEY-05 | F1 | `ctrl+d`; `J`,`K`†,`n`,`p`† inside diff | File headers equal `GET /v1/tasks/:id/diff`; next/previous file and hunk move; `ctrl+q` returns. | A | P0 |
| TUI-KEY-06 | F1 | `ctrl+p` four times from full | ultra, off, lite, full; meaning line changes each time; `GET …/quality` equals the bar after each. | A | P0 |
| TUI-KEY-07 | F1 | `ctrl+r` on an awaiting-review task; on a running task | Review prompt opens; on the running task a refusal naming the status, no request. | A | P0 |
| TUI-KEY-08 | F1 | `n` | New-task form (title, objective, acceptance, change, agent, model); `Esc` closes, nothing created. | A | P0 |
| TUI-KEY-09 | F1 | `N` | New-agent form (CLI, model, prompt, worktree) listing exactly the installed CLIs of `/v1/agents/clis`; `Esc` closes. | A | P0 |
| TUI-KEY-10 | F1,F2,F3,F4 | `/`, type 3 letters, `Esc` | Only matching rows; `Esc` restores all; a non-match shows `no match` text. | A | P1 |
| TUI-KEY-11 | every screen | `:` (and `ctrl+k`†), type, `⏎`, `Esc` | Palette lists every command valid here and no other; `⏎` runs it (same effect as its key); `Esc` closes. | A | P0 |
| TUI-KEY-12 | every screen | `?` | Help lists every footer key of this screen plus global and mouse actions. Then press each listed key: none is a no-op without a message. | A | P0 |
| TUI-KEY-13 | F2 | `⏎`, `a`, `i`, `M`, `n` | Open in Agents (that task focused); approve confirm; integrate confirm; merge confirm; new-task form. Each confirm names the target task or branch. | A | P0 |
| TUI-KEY-14 | F2 | `Tab`†, `S-Tab`†, `j`/`k` | Focus cycles Tasks, Needs you, Activity, Providers, Specs, Quality; selection moves in the focused panel. | A | P1 |
| TUI-KEY-15 | F3 | `⏎` send, `Shift+⏎` newline, `Esc` stop | Two-line message stored with the newline (API); `Esc` during a reply stops it. | A | P0 |
| TUI-KEY-16 | F3 | type `/brs`, `/spec`, `/tasks`, `/model` | Each runs its action (TUI-ACT-20..23); unknown `/zzz` shows the list of commands and sends nothing. | A | P0 |
| TUI-KEY-17 | F4, F5 | `⏎`, `a`† add, `t`† test, `e`† enable/disable, `D`† remove | Each opens its form or confirm; the key shown in the footer is the one that works. | A | P0 |
| TUI-KEY-18 | L | `⏎` or `r`, `i`, `m`, `b`, `c`, `o`, `y`, `Esc` | Lesson reader, interview chat, mentor chat, block, complete, reopen, confirm, back (see TUI-ACT-30..36). | A | P0 |
| TUI-KEY-19 | any | `q` outside a text field; `ctrl+c` anywhere; `q` inside a text field | Exit code 0 and the terminal restored (no mouse escape output when moving the mouse afterwards); inside a field `q` is typed. | A | P0 |
| TUI-KEY-20 | F1 | paste 500 characters with one newline into the input | Lands as one edit; nothing is interpreted as a command; nothing sent until `⏎`. | A | P1 |
| TUI-KEY-21 | each | click every tab: `Chat`, `Raw CLI`, `Diff`, `Info` | Same result as the key. | A | P0 |
| TUI-KEY-22 | F1 | click each agent row, each collapsed project, a tool chip†, the input | Row focuses; project expands; input takes focus. | A | P0 |
| TUI-KEY-23 | F1 | click `off`, `lite`, `full`, `ultra`, `review`, `audit`, `debt` | Level stored (API) / request delivered (TUI-ACT-13,14). | A | P0 |
| TUI-KEY-24 | all | click every footer entry and every `a approve` / `⏎ fill in` / `M merge` in Needs you | Same effect as pressing the key. | A | P0 |
| TUI-KEY-25 | lists | mouse wheel over each pane (`\x1b[<64;x;yM`, `65`) | Only that pane scrolls. | A | P2 |
| TUI-KEY-26 | dialog open | click outside | Dialog closes, no request. | A | P1 |
| TUI-KEY-27 | all | `--no-mouse`, then click | No effect; every action still reachable by key. | A | P2 |

## TUI-ACT: every action from the terminal

Every case checks the screen **and** the API/git state. Confirmed actions are also run once answering No: no request, no state change.

| Id | Pre | Steps | Expected | Lvl | Pri |
|---|---|---|---|---|---|
| TUI-ACT-01 | FX-EMPTY | new project†: id `alpha`, a non-existing path | `GET /v1/projects` has `alpha`; path has `.git` with 1 commit on `main`. | A | P0 |
| TUI-ACT-02 | FX-REPO | add existing repo† | Row with the real branch; HEAD of `main` and working tree unchanged. | A | P0 |
| TUI-ACT-03 | FX-RUN | `n`, fill, submit | Toast with id; task `draft` with that objective; `openspec/changes/<change>/tasks.md` has a line for it. | A | P0 |
| TUI-ACT-04 | FX-RUN | start† on the draft | Status goes `ready`, `leased`, `running`, `awaiting-review`; screen follows each within 5 s; branch `task/…` holds the stand-in commit. | A | P0 |
| TUI-ACT-05 | FX-RUN | `N`, pick `opencode`, prompt `hello`, worktree yes | `GET /v1/sessions` shows a running session; its worktree exists; it is focused on F1. | A | P0 |
| TUI-ACT-06 | session | type `ping`, `⏎` | Text appears in the raw CLI screen (`/screen` API). | A | P0 |
| TUI-ACT-07 | task `busy-1` running | message†/steer `use tabs`, `⏎` | `GET /v1/tasks/busy-1/conversation` has a `note` with that text; bubble shows waiting-to-be-read until delivered. | A | P0 |
| TUI-ACT-08 | task with changes | `ctrl+d` | Files and `+/-` counts equal `git diff --stat` of the task branch. | A | P0 |
| TUI-ACT-09 | awaiting-review | `a`, confirm | Calls the approve command; task leaves Needs you on next refresh; state and git per the route used (`E` shows the command with a human actor). | A | P0 |
| TUI-ACT-10 | awaiting-review | request changes† with comment `add a test` | Status leaves `awaiting-review`; comment is on the task/follow-up and in the conversation; nothing merged. | A | P0 |
| TUI-ACT-11 | reviewed | `i`, confirm | Status `integrated`; `ai/integration` contains the task commit; `main` unchanged. | A | P0 |
| TUI-ACT-12 | integrated | `M`, confirm | `main` contains the commit; task `complete`/`approved`; Needs you merge row gone; `git status` of the project unchanged otherwise. | A | P0 |
| TUI-ACT-13 | session | `review` on the Ponytail bar | The Ponytail review request appears as a user turn for the focused agent. | A | P1 |
| TUI-ACT-14 | session | `audit`, then `debt` | Same, with the matching request; with no focused agent a sentence says so. | A | P1 |
| TUI-ACT-15 | running session | kill†, confirm; revive† | Status `killed` (tmux session gone), then `running`; transcript kept. | A | P0 |
| TUI-ACT-16 | draft/ready/failed tasks | cancel, retry, hold, release, delete, each with confirm | API status after each: `cancelled`; `ready`; held; released; task absent. Disallowed status gives the refusal sentence. | A | P0 |
| TUI-ACT-20 | FX-CHAT, F3 | new chat, pick route `stand-in`, send `habit tracker` | Reply appears progressively (at least 2 distinct partial captures) and ends equal to the provider reply; both turns in the API. | A | P0 |
| TUI-ACT-21 | chat | `/brs` (save) | `docs/requirements/<slug>.md` exists in the project; rail BRS done. Second save without overwrite is refused. | A | P0 |
| TUI-ACT-22 | chat | `/spec` | `openspec/changes/<slug>/` with proposal, specs, tasks; `openspec validate <slug> --strict` passes; rail OpenSpec done. | A | P0 |
| TUI-ACT-23 | after 22 | `/tasks` | Tasks created equal the unchecked lines of `tasks.md`; each names the change; rail Tasks done. | A | P0 |
| TUI-ACT-24 | 2 chats | rename†, delete† with confirm | API title changes; deleted chat gone; exported files remain. | A | P1 |
| TUI-ACT-25 | F4 providers | add `custom`, base URL of stand-in; test; disable; enable; remove | `POST /v1/providers` row; test shows `Connected`; `enabled` false/true; row gone. Web list agrees at each step. | A | P0 |
| TUI-ACT-26 | F4 accounts | add, sign-in†, sign-out†, pause, clear pause | `GET /v1/accounts` reflects each; no secret asked or shown by add. | A | P1 |
| TUI-ACT-27 | F4 agents | add custom CLI, disable, enable, remove | `GET /v1/agents` reflects each; disabled CLI absent from the `N` picker. | A | P0 |
| TUI-ACT-28 | F4 models | open, filter, refresh catalogue | Rows equal `/v1/models`; refresh with `catalogueRefresh` off is refused with the reason and makes no request. | A | P1 |
| TUI-ACT-29 | F4 vault | add dummy key `sk-test-0000WXYZ`, verify, rotate, remove, export, import | Only `WXYZ` ever on screen; full value absent from screen captures, `E` and controller log (`grep -c` = 0); removed key gone. | A | P0 |
| TUI-ACT-30 | pack installed | L, choose mission, enrol† | `GET …/progress` enrolled; chapter 1 current. | A | P0 |
| TUI-ACT-31 | enrolled | `⏎`/`r` on a chapter | Reader shows the first heading of the installed `chapters/*.md`; scrolls to its last line; briefs and glossary tabs show their files. | A | P0 |
| TUI-ACT-32 | enrolled | verify a file-exists chapter with wrong path, then right path | First: failed check named, not verified. Second: `passed`, progress count +1. | A | P0 |
| TUI-ACT-33 | enrolled | verify learner-confirms (`y`), openspec-valid (change name), tests-pass (argv) | Each asks only its inputs; result matches the real check. | A | P0 |
| TUI-ACT-34 | enrolled | `b` with reason, `c`, `o` | API chapter state blocked, completed, reopened; refused verbs say why. | A | P0 |
| TUI-ACT-35 | FX-CHAT | `i` on a brief; `m` on a chapter | New chat seeded only with that brief / chapter goal, labelled synthetic for the interview; the stand-in's received `messages` contain no other project file. | A | P0 |
| TUI-ACT-36 | FX-EMPTY | L, install on a path | Packs show `Installed`; no outbound network (run with network disabled); mission can be enrolled. | A | P0 |
| TUI-ACT-37 | FX-DEMO | F5 settings: change a writable key, reopen | `GET /v1/config` shows the new value; non-writable keys are read-only. | A | P1 |
| TUI-ACT-38 | FX-DEMO | F5: security, device, local models, about | Values equal `/v1/doctor`, `/v1/device`, `/v1/local-models`, `/v1/about/licences`; pairing code, if shown, expires. | A | P1 |
| TUI-ACT-39 | FX-DEMO | F5: plugins install (decline, then accept), knowledge search, recipes plan/apply | Decline: no install. Accept: state installed. Search returns the seeded hit. Plan writes nothing; apply writes what the plan listed. | M | P1 |
| TUI-ACT-40 | FX-REPO | F5 setup: detect, quality stack step, graphify install (decline, accept) | Found CLIs with versions; OpenSpec/Ponytail installed; graphify installed only after accept; `…/quality` agrees. | M | P0 |

## WEB: the same actions in the browser

Run in real Chrome at 1440x900 and 390x844. Common: no console error, no failed request except the refusal under test. Areas as in `packages/web/src/sections.ts`.

| Id | Area / steps | Expected | Lvl | Pri |
|---|---|---|---|---|
| WEB-01 | Projects: register new (create) and existing (`Register project`) | As TUI-ACT-01/02. | M | P0 |
| WEB-02 | Tasks: `New task`, fill, submit | As TUI-ACT-03; row in table with state chip `draft`. | M | P0 |
| WEB-03 | Task page: mark ready; follow to review | As TUI-ACT-04; progress steps and Activity update without reload. | M | P0 |
| WEB-04 | Agents: new session, send input, `Kill session`, `Revive` | As TUI-ACT-05, 06, 15. | M | P0 |
| WEB-05 | Task page: add note | As TUI-ACT-07. | M | P0 |
| WEB-06 | Task page Changes tab | As TUI-ACT-08. | M | P0 |
| WEB-07 | Reviews: `Pass review`, `Fail review`, request changes | As TUI-ACT-09, 10. | M | P0 |
| WEB-08 | `Integrate`, `Approve merge` | As TUI-ACT-11, 12; merge SHA shown equals `git rev-parse`. | M | P0 |
| WEB-09 | Task menu: cancel, retry, hold, release, delete | As TUI-ACT-16. | M | P0 |
| WEB-10 | Settings: Ponytail level off/lite/full/ultra; review/audit/debt where offered | `…/quality` equals the control. | M | P0 |
| WEB-11 | Chat & spec: new chat, pick provider/model, send, stop, save BRS, draft OpenSpec, create tasks, rename, delete | As TUI-ACT-20..24. | M | P0 |
| WEB-12 | Connections: provider add/test/disable/enable/delete | As TUI-ACT-25. | M | P0 |
| WEB-13 | Connections: accounts, agents, models, `Add a key`/`Verify`/`Remove`/export/import | As TUI-ACT-26..29; secret field cleared after submit, absent from network responses. | M | P0 |
| WEB-14 | Settings, Setup, Knowledge | As TUI-ACT-37..40. | M | P1 |
| WEB-15 | Learn: install path, `Open mission`, read lesson, briefs, glossary | As TUI-ACT-30, 31, 36; current chapter expanded; markdown rendered, scripts in markdown not executed. | M | P0 |
| WEB-16 | Learn: verify (each check type), block, complete, reopen, `Reset mission progress` | As TUI-ACT-32..34; reset asks and returns to not enrolled. | M | P0 |
| WEB-17 | Learn: Interview, Ask mentor, research note | As TUI-ACT-35; note stored locally and never in a provider request. | M | P0 |
| WEB-18 | Overview and Activity | Counts equal the API; a new event appears within 2 s. | M | P1 |
| WEB-19 | Keyboard only: WEB-02, 07, 12 | Completed with Tab/Enter/Esc; focus always visible. | M | P1 |
| WEB-20 | 390x844: Overview, Tasks, Reviews, Agents, More sheet | No horizontal scroll; every area reachable. | M | P2 |

## SYNC: web and TUI show the same state

Both surfaces stay open (no restart, no manual refresh). N = 10 s for the screen, 2 s for the event stream. Run each row in both directions.

| Id | Mutation | Expected on the other surface | Lvl | Pri |
|---|---|---|---|---|
| SYNC-01 | register existing project | event `project-registered` within 2 s; project listed; tree untouched | A✓ (web side) | P0 |
| SYNC-02 | create new project | listed within N | A✓ (web to TUI); TUI to web A | P0 |
| SYNC-03 | create task | event `task-created` with that task id within 2 s (added 2026-12-24; it was missing); title within N on both surfaces | A✓ (web to TUI); TUI to web A | P0 |
| SYNC-04 | status change (cancel, ready, review, integrate, merge) | new status within N | A✓ cancel; others A | P0 |
| SYNC-05 | task created by CLI | in web list and TUI | A✓ | P1 |
| SYNC-06 | chat create, message, rename, delete | same titles and turns on the other surface within N | A✓ (API level); TUI side A (F3) | P0 |
| SYNC-07 | provider add, disable, enable, remove | same list and state within N | A✓ (API level); TUI side A (F4) | P0 |
| SYNC-08 | controller restart | both reconnect; projects, tasks, statuses identical; TUI shows offline then live | A✓ (data); indicator A | P0 |
| SYNC-09 | Ponytail level (bar / web setting) | same level within N | A (skipped) | P0 |
| SYNC-10 | Learn: enrol, verify, block, complete, reopen, reset, pack install | same progress within N, or on reopening Learn | A | P0 |
| SYNC-11 | session create, input, kill, revive | same status and screen within N | A | P0 |
| SYNC-12 | steer note from either side | in both conversations once, not duplicated | A | P0 |
| SYNC-13 | concurrent: approve on web while the TUI confirm for the same task is open, then confirm | second action refused with a sentence; exactly one approval in `E` | A | P0 |

## PROV: real free providers (never paid)

Pre: FX-REAL. Before and after each case record `devweft quota` and confirm `E` holds no launch on a paid route. A provider that is down is recorded as blocked, not passed.

| Id | Provider | Steps | Expected | Lvl | Pri |
|---|---|---|---|---|---|
| PROV-01 | OmniRoute free route | add, test, list models | `Connected`; models listed; base URL is loopback. | M | P0 |
| PROV-02 | OmniRoute | chat: "Reply with the word PINEAPPLE and one sentence", web then TUI | Streamed (partial text observed before the end), contains `PINEAPPLE`, stored once; model name shown is the one used. | M | P0 |
| PROV-03 | OmniRoute via opencode | task on FX-REPO: "add `greet(name)` in `src/greet.js` with a test" | Attempt launches on the free route; `awaiting-review`; the test passes when run by hand in the checkout; approve and merge; `main` contains it. | M | P0 |
| PROV-04 | Ollama local (`http://127.0.0.1:11434/v1`) | add, test, chat | Same as PROV-02; no non-loopback connection during the reply (`ss -tnp`). | M | P0 |
| PROV-05 | Ollama | task as PROV-03 | Reaches review, or fails with a stated reason and no half-merge. Record which. | M | P1 |
| PROV-06 | opencode free CLI | interactive session: send a prompt, ctrl+t, kill, revive | Real reply in raw and chat views; revive continues it. | M | P0 |
| PROV-07 | opencode free CLI | task as PROV-03 | As PROV-03. | M | P0 |
| PROV-08 | two providers | disable the one in use mid-run | Running attempt finishes or checkpoints; no new launch on it. | M | P1 |
| PROV-09 | free-only policy | pick a paid or unpriced model for chat and for a task | Refused with reason; zero requests to it. | A✓ chat (stand-in); task M | P0 |

## JOURNEY: owner scenarios end to end

Evidence for each: S or T per step, `G`, `E`, commit ids, time taken. No step may use a database edit or an undocumented command.

| Id | Steps | Expected | Lvl | Pri |
|---|---|---|---|---|
| JOURNEY-01 fresh install and cleanup | List existing data and binaries; back up; remove only DevWeft data the owner approved; install; `devweft doctor`; `devweft start` | `version` = built commit; empty project list; Setup completes; nothing outside `~/.local`, config and data roots; no orphan `serve` or tmux server from the old install. | M | P0 |
| JOURNEY-02 new project by web chat | Setup, add free provider, Chat: "a command-line habit tracker", BRS, OpenSpec, tasks, run, review, integrate, merge | Repo created by DevWeft; `openspec validate --all --strict` clean; `main` builds and its tests pass when run by hand; all tasks done. | M | P0 |
| JOURNEY-03 existing repo by web | Register a copy of a real repo with history and one uncommitted file; chat a small change; through to merge | Old history intact; uncommitted file byte-identical; spec commit refused with the dirty-tree sentence until the owner commits, then succeeds; only intended files changed. | M | P0 |
| JOURNEY-04 new project by TUI | JOURNEY-02 using only keys and mouse, at 120x30 | Same results; no visit to web or CLI. | M | P0 |
| JOURNEY-05 existing repo by TUI | JOURNEY-03 in the TUI | Same results. | M | P0 |
| JOURNEY-06 web to TUI handover | Create project, chat, BRS, OpenSpec and tasks in web; run 1 task; close browser; finish the rest in TUI | TUI shows the same chat, spec state and task statuses; nothing re-created; final `main` complete; reopened web agrees. | M | P0 |
| JOURNEY-07 learner | Install the Web foundations path, enrol, read chapter 1, interview, ask mentor, verify all chapters, half in web and half in TUI | Progress identical on both; completion needs real passing checks. | M | P1 |

## NEG: failure paths

| Id | Pre / steps | Expected | Lvl | Pri |
|---|---|---|---|---|
| NEG-01 | no controller: `devweft tui` | stderr `controller unreachable … (start one with: devweft serve)`, exit 4, terminal not in alt-screen or mouse mode. | A | P0 |
| NEG-02 | kill controller while TUI open; restart | `✖ offline` within 15 s; actions say why; no crash; `● live` after restart. | A | P0 |
| NEG-03 | API: task without `changeName`, bad `changeName`, project path missing, task list without project | 400/4xx with a message naming the field; nothing changes. | A✓ | P0 |
| NEG-04 | TUI and web forms: empty id, duplicate project id, duplicate task id, 500-char title | Controller message shown verbatim; typed values kept. | A | P1 |
| NEG-05 | provider URL on a closed port: test and chat | Test says rejected with cause within 30 s; chat shows an error and keeps the user turn; no assistant turn stored. | A | P0 |
| NEG-06 | provider returns 401, 429, non-JSON, empty reply | Each a distinct readable message; key never printed. | A | P1 |
| NEG-07 | project with an uncommitted file: create task | Refused `working tree is dirty (…)`; no task; file byte-identical; HEAD unchanged. | A✓ | P0 |
| NEG-08 | two tasks edit the same line; integrate both | Second integrate reports the conflict; `ai/integration` has no conflict markers, no merge in progress; task not `integrated`. | A | P0 |
| NEG-09 | `main` moved by hand before `M` | Merge succeeds cleanly or refuses with reason; never rewrites history. | A | P0 |
| NEG-10 | free-only chat on a paid route | 403 `free-only`; provider receives nothing. | A✓ | P0 |
| NEG-11 | FX-DEMO at 80x24 with 200-char titles, 40 tasks, 10 projects | Truncated with `…`, panels intact, selected row always visible. | A | P0 |
| NEG-12 | terminal 60x18 | Readable "terminal too small" text or usable layout; no crash. | A | P2 |
| NEG-13 | `devweft tui \| cat` against a running controller | Plain lines, no escape sequences, exit 0. | A | P1 |
| NEG-14 | pack with altered digest; mission content path `../../` | Install refused; entry omitted and no outside file read. | A | P0 |
| NEG-15 | agent output containing `\x1b]0;x\x07` and `\x1b[2J` | Rendered inert in chat and diff; screen not cleared, title unchanged. | A | P0 |
| NEG-16 | API call without token, and with a wrong token | 401, no data. | A | P0 |
