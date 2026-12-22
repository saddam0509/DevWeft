# DevWeft Web UI — hostile functional review (2026-12-23)

Build under test: installed SEA `devweft 0.1.0 (4d642df)`, the `docs/foundation` HEAD. Driver: Playwright 1.65.2 (headless Chromium 1440x900), with every non-GET request and response logged. Homes were disposable: `rv-webfn` (empty first run, then an existing repo and a new repo) and `rv-webfn-seed` (`scripts/demo/seed.ts`). The owner's live controller was not touched. Screenshots are in `web-fn/`, numbered by journey. Source references are `file:line` on HEAD.

## Verdict

**The Web UI is not usable for the core job.** On a fresh install it is impossible, using the web alone, to get one task executed by a worker. Every screen renders and most single actions call a real API route. The end-to-end loop still breaks at four points:

1. No worker ever becomes eligible.
2. The task list never updates live.
3. There is no agent transcript or live output.
4. The diff and merge steps cannot be reached.

The guided setup ends by saying "You are set up" while all six roles show "Blocked". The Idea → OpenSpec pipeline writes boilerplate tasks that the scheduler itself refuses to run (`missing-decomposition`). Copy, empty states and error mapping send the user to the terminal, often with wrong commands. The owner's "prototype" impression is accurate.

No JavaScript page errors were seen. The console shows only the browser's "Failed to load resource" for 4xx responses, plus `/v1/events` aborts on every navigation.

## Journey matrix

| # | Journey | Result | Notes |
|---|---|---|---|
| J1 | First run / onboarding (empty home) | **FAIL** | Wizard runs all six steps and ends "You are set up" with every role blocked (WFN-03). Nothing in it registers a runnable worker (WFN-01). |
| J2 | Connect a provider (OmniRoute / OpenCode / Claude / Codex / Cursor / Antigravity) | **FAIL** | Detected-provider ⋯ menus are dead (WFN-05). Vault unavailable (WFN-10). Overlay entry ignored (WFN-13). Recipe applied but still `chain-blocked` (WFN-01). Antigravity not detected (WFN-15). |
| J3 | Create a NEW project | PASS (thin) | Folder plus empty "Start project" commit. No README or OpenSpec scaffold (WFN-23). |
| J4 | Register an EXISTING git repo | PASS (friction) | Typing a path does not derive the id ("Project id is required"). The folder browser opens on ~45 dot-folders (WFN-23). |
| J5 | Idea chat → BRS → OpenSpec → tasks | **PARTIAL** | The chat really worked through OmniRoute. The BRS is a raw transcript, the OpenSpec draft is template boilerplate, and the 3 synced tasks lack objective and acceptance, so they can never run (WFN-04). |
| J6 | Create a task | PASS | Validation messages work; the task syncs to the CLI. |
| J7 | Start it with a worker (`omniroute/coding-free-fallback`) | **BLOCKED** | `no-eligible-candidate` forever. The only fix is CLI `config set allowedRunners` plus a controller restart, and even then it stays `not-listed, spend-unknown, no-tool-calls` (WFN-01, WFN-12). |
| J8 | Watch progress live | **FAIL** | Task list frozen (WFN-02). The task sheet has no output stream. A seeded "Running" task has no worker behind it (WFN-09). Activity → Live logs does stream. |
| J9 | Agent conversation / chat details | **FAIL** | "Conversation" lists controller state transitions only. No agent transcript and no "what the agent changed" view (WFN-09). |
| J10 | View the diff of changes | **NOT DEMONSTRABLE** | No real run possible (J7). The seed's branch names do not match the controller's, so every diff panel says "No changes on the task branch yet" (WFN-39). |
| J11 | Approve / request changes / merge | **PARTIAL** | Pass review works, even with an empty diff. Integrate fails with a raw 409 path. Merge to the target branch is not offered in the web at all (WFN-14). |
| J12 | Retry / cancel / hold / release / mark ready | PASS (one lie) | Retry creates `-r1`. Hold and Cancel work. "Mark ready sent" toast, but the task stays draft (WFN-18). |
| J13 | Settings | **PARTIAL** | Policy, sandbox, approval and runners are read-only ("change from the terminal"). CLI changes need a restart (WFN-12). |
| J14 | Search `/` and palette ⌘K | PARTIAL | Works. Duplicate results; tasks cannot be searched until the Tasks page is visited (WFN-29). |
| J15 | Learn | PARTIAL | Enrol works. Interviews, mentor hints and research imports are "not connected to the web yet" (WFN-31). |
| J16 | Every nav item / tab renders | PASS | 9 sections and 20 tabs render; no crashes. |
| J17 | Refresh persistence / Back button / deep links | **FAIL** | URL is always `/`. Reload returns to Overview. Back leaves the app (`about:blank`) (WFN-08). |
| J18 | Multiple tabs syncing | **FAIL** | Tab B still showed "Ready · 15 mins ago" after tab A put the task on hold (WFN-02). |
| J19 | Keyboard-only | PASS | Skip link, visible 3px focus ring, focus trapped in dialogs, Esc closes and returns focus. Lifecycle steps 2 and 5 are not focusable. |
| J20 | Errors surfaced to the user | PARTIAL | Toasts carry server messages, except every 403, which becomes "Not admitted" (WFN-07). |
| J21 | Sync web → CLI/TUI | PASS | Project add, task create, hold, review and retry show at once in `devweft tasks/status`, `logs --events` and `tui` (non-TTY replay). |
| J22 | Sync CLI → web | **FAIL** | `task release-hold` from the CLI was still not shown after 37 s (WFN-02). |

## Findings (severity-ranked)

Each entry gives the repro and the actual-vs-expected first, then evidence, then the probable cause.

### Critical

**WFN-01 · Fresh install, Tasks / Settings / Providers: no web path makes any worker eligible**

- Repro: register a repo, create a task, then do everything the UI offers: run the Setup wizard, apply the "OmniRoute gateway" recipe, record a reviewed overlay (cost 0, tools on), register a custom provider `omniroute`, refresh the catalogue.
- Actual: the task stays **Ready** forever. The only clue is an evidence line `no-eligible-candidate`; Roles shows "Blocked · chain-blocked". The only way out is CLI `devweft config set allowedRunners …` plus a manual controller restart. After that it is still `not-listed, spend-unknown, no-tool-calls`, and OmniRoute is stuck behind `provider-attestation-stale`.
- Expected: the default free route (the product's own headline route) is runnable from the UI in a few clicks.
- Evidence: `logs --events` ids 15–36. Screenshots 28-task-detail, 41-recipe-applied, 62-roles. Code: `serve.ts:1481` (candidates come only from `allowedRunners`, listed:false); `serve.ts:1503` (an overlay is listed only if it is already in `allowedRunners`); `serve.ts:840` (refusal). The General settings page says "Add the ladder model keys to allowedRunners", with no control to do it.
- Probable cause: eligibility needs a config key the web cannot write, and the recipe and overlay flows do not set it.

**WFN-02 · Tasks list: never updates live**

- Repro: open Tasks, change the task from the CLI or from a second tab, wait.
- Actual: the row keeps its old state (37 s observed, 0 SSE requests from that view). Only navigating away and back refreshes it, while the "● Connected" pill stays green.
- Expected: live state, the way Agent Manager behaves.
- Evidence: j29 log ("+20s: … On hold" after the CLI release). Screenshots 55-tab2-sync, 57-sync-after-cli. Code: `main.tsx:209-232` — `useTasks` loads once in `useEffect` and has no EventSource or poll. SSE exists only in LogsView, the dashboard, projects/agents and the open sheet.
- Probable cause: the list hook was never wired to `/v1/events`.

**WFN-03 · Settings → Setup "Done": claims success while nothing can run**

- Repro: press Continue through all six steps.
- Actual: the heading "You are set up" sits above architect, planner, coder, reviewer, tester and docs, each "Blocked — no model available" with the raw code `ranked-default-none`. The wizard never offers to register the detected OpenCode, Claude Code or Codex as workers.
- Expected: either the setup completes so tasks can run, or it says plainly that it is not done and gives the next action.
- Evidence: 30-setup-step-6. Code: `setup-view.ts:867`.
- Probable cause: the success copy is unconditional.

**WFN-04 · Projects → Idea & Spec: the pipeline outputs boilerplate that cannot run**

- Repro: chat ("add hello.txt containing hello"), then Save as BRS, Draft OpenSpec, Validate & Sync Tasks.
- Actual:
  - The BRS file is the chat transcript verbatim, including "Reply with the single word: OK".
  - `spec.md` reads "SHALL implement the requirements agreed in the Idea & Spec chat".
  - `tasks.md` is three generic lines: "Review the drafted requirements…", "Implement the change with targeted tests", "Run openspec validate…".
  - The proposal cites DevWeft's own ADR-036 inside the user's project.
  - The synced tasks have no objective or acceptance, so the scheduler classifies them `missing-decomposition`, and Mark ready silently fails.
- Expected: the model drafts real requirements, scenarios and small tasks, each with objective and acceptance (the product's stated purpose: spec → small tasks).
- Evidence: files under `repos/existing-app/openspec/changes/hello-file/` (quoted in the run log). Screenshots 21, 22-*, 23. Events 9–12 `queue-blocker missing-decomposition`.
- Probable cause: `draft-openspec` fills templates and never calls the model. Task sync copies checkbox text only.

### High

**WFN-05 · Providers → Connections: the ⋯ on every detected gateway or server does nothing**

- Repro: click ⋯ on OmniRoute, Magpie, Ollama or LM Studio.
- Actual: no menu opens, so you cannot test any detected provider from the Providers page.
- Expected: the menu opens with Test.
- Evidence: 31-provider-row-menu (only the button is highlighted). `providers-hub.tsx:139-150` — `<ProvidersHubView>` gets no `openMenuId` or `onToggleMenu`, whereas `providers-view.ts:62-68` needs them.
- Probable cause: the props are wired for the registry section only.

**WFN-06 · Agents (registered agents) row menus: cannot be dismissed**

- Repro: open ⋯ on claude-code, press Esc, then click outside.
- Actual: the menu stays open (count still 1) and covers the next row's ⋯ ("menuitem intercepts pointer events"), so codex's menu cannot be opened.
- Expected: Esc or an outside click closes it.
- Evidence: 37-agents-menu-stuck-open. `primitives-view.ts:288-330`: Esc is handled only by `onKeyDown` on the menu div; focus is never moved into the menu and there is no outside-click handler.
- Probable cause: the menu primitive lacks focus management and outside-click handling.

**WFN-07 · Any view, error mapping: every 403 says "Not admitted. Re-run `devweft ui`"**

- Repro: Models → Refresh catalogue while `catalogueRefresh` is false.
- Actual: the server answered `403 refresh-not-enabled "set catalogueRefresh: true…"`; the UI showed "Not admitted. Re-run `devweft ui` to open a fresh session."
- Expected: the server's own message.
- Evidence: network log in j24 (first run). `failure.ts:36-41` maps status 401 or 403 to not-admitted.
- Probable cause: policy refusals and authentication failures are classified together.

**WFN-08 · Shell: no routing**

- Repro: open Agents, then reload; or press browser Back.
- Actual: the URL is always `/`. Reload lands on Overview and the open task sheet is lost. Back leaves the app (`about:blank`). No link can point at a task.
- Expected: per-section and per-task URLs; Back and Forward work.
- Evidence: j27 ("URL on Agents: …/", "after Back: about:blank"); 53-after-reload.
- Probable cause: section state lives only in React state.

**WFN-09 · Task sheet / Agents: no agent output, no transcript, ghost "Running"**

- Repro: open a Running task (seed `beta-07`).
- Actual: no stdout or log, no messages, no files changed. "Conversation" contains only `draft -> ready`, `leased -> running`. Its evidence shows `attempt-ambiguous` and `attempt-refused` 3 minutes earlier, yet the badge says Running. Agents says "No workers running" while Overview says "Running 4". The model reads "not assigned yet" for tasks the worker `demo-free/demo-worker` ran.
- Expected: live agent output, a chat transcript, files touched, and an honest state.
- Evidence: 81-running-task-sheet, 82-agents-seeded, 70-seed-overview.
- Probable cause: no transcript or stdout API is surfaced in the web; the "Conversation" panel is driven by the transition feed.

**WFN-10 · Providers → Keys and Setup "Add a key": the vault is unusable on stock Ubuntu**

- Repro: open Keys.
- Actual: "BACKEND Unavailable — no OS keychain tool… set DEVWEFT_VAULT_PASSPHRASE where `devweft serve` runs". The wizard still asks you to paste a key.
- Expected: a working fallback set up from the UI, or the wizard should not offer the step.
- Evidence: 33-providers-keys, 30-setup-step-4.
- Probable cause: there is no web flow to unlock or initialise the encrypted-file vault.

**WFN-11 · Task row → Edit task: broken layout**

- Repro: ⋯ → Edit task.
- Actual: the dialog is clipped and overflows the sheet. Labels are cut ("dit add-hello…", "eptance criteria", "mma-separated task ids)"), textareas are 2 lines tall, and the backdrop lets the text underneath show through.
- Expected: a readable form.
- Evidence: 56-edit-task.
- Probable cause: the edit form is rendered inside the sheet without dialog layout styles.

**WFN-12 · Settings: read-only, and CLI changes are silently ignored until restart**

- Repro: Settings → Security/General; then CLI `devweft config set catalogueRefresh true` and Refresh catalogue.
- Actual: spend, sandbox, approval and runners are "Read-only. Change … from the terminal". After `config set` (and `config explain` confirming `true`), refresh is still refused until `devweft serve` is restarted, with no notice anywhere.
- Expected: editable settings in the web, or at least a "restart needed" notice.
- Evidence: 43-settings-security, 43-settings-general. `serve.ts:4515` reads the cached `this.config`.
- Probable cause: the controller loads config once at start and the web has no write path.

**WFN-13 · Providers → Models → Add reviewed overlay entry: the saved entry contradicts what was typed**

- Repro: enter omniroute / coding-free-fallback, free-tier, cost 0/0, context 128000, tools on.
- Actual: the toast says "recorded" (three times); the POST echo has cost 0 and toolCall true. The table then shows "**paid (unknown price)** · not eligible — spend-unknown, no-tool-calls · tools: unknown".
- Expected: the row reflects the reviewed facts.
- Evidence: 39-overlay-recorded; j22 network log.
- Probable cause: an overlay for a provider not in the catalogue is shown as a bare candidate (`serve.ts:1503-1540`).

**WFN-14 · Approvals: no merge to the target branch; Integrate offered when it cannot work; review allowed with no diff**

- Repro (seed): Pass review alpha-05, then Integrate alpha-04.
- Actual:
  - Pass review succeeded on a task whose diff panel says "No changes on the task branch yet".
  - Integrate returned a 409 with a raw absolute checkout path.
  - The only merge offered is "Integrate into ai/integration"; landing work on `main` is "yours to do in Git".
- Expected: the review gate requires a diff, Integrate is prechecked, and there is a guarded merge to the target branch (Agent Manager parity).
- Evidence: 74, 75, 76, 77; j-s3 log.
- Probable cause: ADR-028 scope plus missing preconditions in `taskActions`.

**WFN-15 · Agents / Setup detection: Antigravity missing; Grok inconsistent**

- Repro: open Agents and Settings → Setup.
- Actual:
  - `agy` 1.5.31 at `~/.local/bin/agy` is not detected anywhere.
  - Grok appears in Setup but not in the Agents registry.
  - "Cursor Agent" shows a grok version (here `cursor-agent` is a symlink to grok's agent-host) with no warning.
- Expected: every installed CLI the owner named is detected, and the lists agree.
- Evidence: 05-nav-agents, 010-nav-settings. `discovery/detect.ts:240-275` (the AGENTS list has no antigravity).
- Probable cause: the detection table is incomplete, and the registry seeding and the setup report are separate lists.

**WFN-16 · Idea & Spec setup form: keys only via env; empty catalogue; user picks the cost class**

- Repro: start a chat.
- Actual:
  - HTTP adapters need `DEVWEFT_IDEATION_API_KEY` set in the server's environment.
  - The "Catalogue model" select has 0 options, even after the catalogue refresh.
  - The user selects "Cost class: free" themselves, which the free-only policy then trusts.
- Expected: keys from the vault, a model picker from detected providers, and cost class derived rather than self-declared.
- Evidence: 18-idea-spec, 19-idea-native.
- Probable cause: the ideation form is not integrated with the provider registry or the vault.

### Medium

**WFN-17 · Empty states: wrong or terminal-only hints**

- Actual: the Accounts empty state says `devweft accounts add <id> <provider>`, which prints "unknown command" (the real syntax is `account add --id --provider`). The Tasks empty state says to run `devweft project add <name> <path>` instead of offering the button.
- Expected: correct commands, and primary UI actions instead of commands.
- Evidence: `accounts-model.ts:146`, `tasks-model.ts:118`, 33-providers-accounts, 04-nav-tasks-reviews.

**WFN-18 · Tasks ⋯ → Mark ready (alpha-10): success toast, no change**

- Actual: 200 response, toast "Mark ready sent for alpha-10", status still `draft`, no reason given.
- Expected: either it becomes ready, or the UI explains why not (missing objective or acceptance).
- Evidence: j-s4 log.

**WFN-19 · Idea & Spec / project switcher: writes to a project the user did not pick**

- Repro: select new-app, start a new browser session, then Save BRS.
- Actual: the selection is not persisted (a new session defaults to the first project) and the Idea view never names its target, so the files went to existing-app.
- Expected: show the target project and path, and persist the selection.
- Evidence: j9/j11 logs ("switcher on fresh login: existing-app").

**WFN-20 · Provider delete: the refusal tells the user to edit a URL**

- Actual: toast "…supply ?reassignTo=<enabled provider> to move routing references". There is no UI to reassign.
- Expected: a reassign picker in the dialog.
- Evidence: 46-delete-provider-confirm; j26 log.

**WFN-21 · OmniRoute status: "Needs a key" is misleading**

- Actual: Providers and Setup show "⚠ Needs a key", while the Idea chat through `http://127.0.0.1:8080/v1` answered without any key.
- Expected: an accurate status.
- Evidence: 06-nav-providers, 21-idea-chat-reply.

**WFN-22 · Settings → Local models: says none exist**

- Actual: "No local models found" while Providers shows Ollama reachable with 1 model (qwen3:4b present).
- Expected: one data source for both pages.
- Evidence: 43-settings-local-models, 06-nav-providers.

**WFN-23 · Open / register project dialog: friction**

- Actual:
  - Typing a path does not fill the project id.
  - The browser lists dot-folders first, with no hide toggle.
  - "Start a new project here" creates only an empty commit (no README or OpenSpec skeleton).
- Evidence: 11, 12, 17; j4/j5 logs.

**WFN-24 · Web task create: hidden git side-effects**

- Actual: creating a task linked to `hello-file` silently created an `ai/integration` branch in the user's repo and committed "specsync: link task…" there. `main`'s `tasks.md` has no 1.4, yet the UI shows `tasks.md#1.4` and the event says `appended:true`.
- Expected: announce repository writes and say where they went.
- Evidence: `git log --all` in existing-app (f8d8690); event 13.

**WFN-25 · Overview "Implement in progress": wrong contents, cheap glyphs**

- Actual: the card lists Cancelled, Failed, Rejected and Reviewed tasks. Status glyphs are ASCII `? v x ! > -`.
- Evidence: 70-seed-overview.

**WFN-26 · Setup → Recipe plan: raw JSON and duplicate toasts**

- Actual: the plan prints the whole roles object as raw JSON (before → after). Success toasts appear three times.
- Evidence: 40-recipe-omniroute-plan, 41-recipe-applied.

**WFN-27 · Many screens: internal jargon**

- Actual: "ADR-028", "ai/integration", `ranked-default-none`, `chain-blocked`, `attempt-ambiguous`, "Computed 2026-12-22T20:10:37.431Z". Roles say "Blocked · chain-blocked" without the real reason (`not-listed`).
- Evidence: 61-approvals, 62-roles, 30-setup-step-6.

**WFN-28 · Task table vs task sheet: labels disagree**

- Actual: the table says "On hold" while the sheet badge says "Blocked". "Model: not assigned yet" appears on tasks that ran.
- Evidence: 56-edit-task, 73-awaiting-review-sheet.

**WFN-29 · Palette and search: gaps and duplicates**

- Actual: the palette shows "Open Tasks to load the task list, then search here". Typing "new task" then Enter does nothing (the hint row is selected). Global search lists each spec file twice (Specs & changes, and Files).
- Evidence: 51-search-hello, 52-palette.

**WFN-30 · Providers → Models: loads the whole catalogue**

- Actual: 10,766 models are fetched as sequential `limit=100` pages in the background (offset ≥ 1400 seen), and the fetch is aborted on navigation.
- Expected: server-side paging and filtering.
- Evidence: j27 reqfailed log.

**WFN-31 · Learn: three panels not wired**

- Actual: Interviews, Mentor hints and Research imports are "not connected to the web yet". The "Set as goal" controls disappear after enrolling.
- Evidence: 08-nav-learn, 85-learn-enrol.

### Low

**WFN-32 · New task dialog:** "Create task" and "Save as draft" send the same body; both create a draft. The difference is unclear.

**WFN-33 · Branch names:** the task id is doubled (`task/add-hello-txt-119650-add-hello-txt-119650`). Evidence: CLI `tasks` output.

**WFN-34 · Idea & Spec accessibility:** the selects have no accessible name (`select ""`). Evidence: j7 control dump.

**WFN-35 · Top bar:** shows the "⌘K" glyph on Linux. Evidence: 01.

**WFN-36 · Projects list:** the "Status" column shows "Active" only for the selected project and "—" for the rest. Evidence: 16, j5.

**WFN-37 · Shell SSE:** five independent EventSource owners (`main.tsx:253`, `dashboard-view.tsx:130`, `projects-agents-pages.tsx:319` and `:577`, `tasks-sheet.tsx:75`), so every navigation aborts and reopens `/v1/events`. Evidence: reqfailed lines on every run.

**WFN-38 · CLI (seen while checking sync):** `devweft roles preview | head` crashes with an unhandled EPIPE stack trace.

**WFN-39 · Demo seed:** the controller's branch names (`task/alpha-01-alpha-01`) do not match the seeded repo's branches (`task/alpha-01-search-index`), and no checkouts exist. As a result the diff and Integrate cannot be demonstrated with seed data, and seeded "running" tasks are ghosts.

## What works (to be fair)

- Login bootstrap and the cookie session.
- Project add, both new and existing, syncs immediately to the CLI.
- The Idea chat really calls OmniRoute.
- Task create, Hold, Cancel, Retry and Pass review all hit real routes and show in the CLI and TUI.
- Activity → Live logs streams.
- Dialogs trap focus, Esc closes them, the focus ring is visible.
- The theme persists.
- No JavaScript exceptions.

## Not covered / limits

- No real worker run was possible (WFN-01), so the live-progress, diff, request-changes-after-run and merge flows on real changes are unverified.
- No paid providers were exercised and no provider configs were changed.
- `42-refresh-catalogue.png` shows the later, successful refresh after restart; the "Not admitted" toast for WFN-07 is evidenced by the logged network and toast text only.
- Mobile layout is out of scope here (see WEB-UX-REVIEW.md).
