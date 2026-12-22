# Parity review: DevWeft vs Agent Manager (2026-12-23)

Verdict: DevWeft is not an Agent Manager replacement. It is a batch task queue with a status board. Agent Manager is a live workspace of agents. No amount of UI polish closes that; a session layer and working multi-agent dispatch are missing.

Method: Agent Manager from the installed binary's `--help`, its GitHub README and docs/usage.md. DevWeft from static reading of source (branch docs/foundation, 4d642df2) plus a read-only look at `~/.local/share/devweft/devweft.db`. No DevWeft session was run; runtime claims marked "inferred" need a live test. Paths are relative to `packages/`.

Severity: **P0** owner cannot switch without it; **P1** daily friction; **P2** nice to have.

## Show-stoppers (verified in code)

1. **Discovered Claude, Codex and Cursor cannot launch.** Discovery renders paths as `~/...` (`devweft/src/discovery/detect.ts:285,714`); `cli/serve.ts:6033-6036` seeds that string as the command. The owner's DB holds `claude-code -> ["~/.local/bin/claude"]`, same for codex and cursor-agent. The spawn uses no shell and `execution/index.ts:1005-1018` does not expand `~` (ENOENT inferred).
2. **Even with the path fixed, the argv is wrong.** Non-opencode rows use `customCliDefinition` (`serve.ts:6110`, `execution/index.ts:293-308`): the command is `claude <prompt>`. No `-p`/`exec`, no model, no permission mode, no MCP config, no home folders for sign-in under L1. Only OpenCode has a real adapter (`execution/index.ts:237-250`).
3. **And they are never selected.** Selection is: the single enabled `custom-cli` agent, else opencode (`serve.ts:6138-6143`, `972-982`). No per-task agent choice in web or TUI. "Connected providers" shown in the UI are decoration for dispatch.
4. **Agent output is thrown away.** `serve.ts:1205-1215` uses worker stdout only to stamp last activity and detect quota lines. No API, web view or TUI view shows what an agent is doing.
5. **No terminal, no session.** The route table (`api/api.ts:705-1024`) has no session, PTY, output, input or attach endpoint. Web has no terminal emulator dependency (`web/package.json`). `TUI` "Enter focus/steer" is a note box.
6. **"Chat" is not chat.** A note is pull-only: it arrives if the worker calls `task.notes`; "it cannot interrupt a running agent" (`web/src/conversation.ts`). The agent's replies, tool calls and questions never appear; only controller events and checkpoints (`api.ts:2628-2660`).

## Feature table

| PAR | Feature | Agent Manager | DevWeft web | DevWeft TUI | DevWeft API | Sev |
|---|---|---|---|---|---|---|
| PAR-01 | Live agent sessions | 14 CLIs in persistent tmux | none | none | none | P0 |
| PAR-02 | Attach / type into agent, answer approval prompts | focus, attach, quick prompt | none | none | none | P0 |
| PAR-03 | See agent output | live pane preview, `read` | Logs shows events only (`web/src/main.tsx:237`) | events pane only | discarded (`serve.ts:1207`) | P0 |
| PAR-04 | Per-session chat and send | queued, typed in when at rest, delivery status | note box in task sheet, pull-only | note box | `/tasks/:id/notes`, `/conversation` | P0 |
| PAR-05 | Choose CLI / model / effort / profile per spawn | yes, lists read from each CLI | no agent picker | none | global selection (`serve.ts:6138`) | P0 |
| PAR-06 | Working Claude/Codex/Cursor/Gemini/agy adapters | yes | shown, not launchable | same | opencode only | P0 |
| PAR-07 | Ad-hoc prompt without ceremony | `space`, type, enter | new task needs an OpenSpec change name (`web/src/task-dialog.tsx:163`) | same; only title, change, spec item (`tui/model.ts:3585-3598`) | task-shaped only | P0 |
| PAR-08 | Terminals (nested shells) | create/send/read/close, nest under agent | none | none | none | P0 |
| PAR-09 | Worktree per session | `<repo>-worktrees`, `am/<name>`, user's repo | hidden clone in data dir | path not offered | `checkout/index.ts` clone per task | P1 |
| PAR-10 | Get the work back into my branch | branch is in your repo, merge it | integrate to `ai/integration` only | `i`, same | `checkout/merge.ts:41`; refuses if that branch is checked out | P0 |
| PAR-11 | Diff review | full-file, highlighted, side-by-side, scopes, live refresh | one flat list of coloured lines, no file tree (`web/src/tasks-sheet.tsx` diffContent) | files/hunks walk, no comments | one string: checkpoint diff, else branch diff (`api.ts:2661-2685`); no uncommitted scope | P0 |
| PAR-12 | Line comments sent back as review rounds | yes, open/handled, `review_comment` | none (one free-text "request changes") | same (`x`) | none | P0 |
| PAR-13 | Status: working / waiting / errored per agent | yes | task states only | task states | no "agent is asking" state | P0 |
| PAR-14 | Notifications | desktop, bell, hooks | none (no `new Notification`) | none | SSE only | P1 |
| PAR-15 | Wait on another agent | `wait`, `wait_for_session` | n/a | n/a | none | P1 |
| PAR-16 | Agent-to-agent spawn / message / read (MCP) | full tool set | n/a | n/a | worker MCP: task_complete, checkpoint, task.notes, knowledge.search, browser.check (`mcp/index.ts:439-477`) | P0 |
| PAR-17 | Shared task list, claims, dependencies | yes, agents create and claim | list + edit deps as comma-separated ids | list; lifecycle keys | deps and leases exist; agents cannot create or claim | P1 |
| PAR-18 | File reservations | advisory leases | none | none | none (clone isolation only; conflicts surface at merge) | P2 |
| PAR-19 | Kill / revive on same conversation | `x` / `v` | cancel / retry = new attempt, context lost | `c` / `R` | no conversation resume | P0 |
| PAR-20 | Restart, fork | `R`, `f` | none | none | none | P2 |
| PAR-21 | Archive / restore | yes | delete only | delete only | no archive state | P1 |
| PAR-22 | Groups, nesting, reorder, rename | project tree, drag | project switcher, nine-area nav | project picker | projects only | P1 |
| PAR-23 | Mouse | click, focus, drag, row menus, resize, select/copy | native | tabs, task select, wheel, pane focus. In any overlay (palette, pickers, dialogs) a click only closes on a line containing "Esc"; footer hints and buttons are dead (`tui/model.ts:8124-8173`) | n/a | P0 (TUI) |
| PAR-24 | Open existing project / new project | directory on spawn | folder picker in switcher | palette `open-project`, buried | `POST /v1/projects` | P1 |
| PAR-25 | Open in editor | `o` / F3 anywhere | file preview open | Files view | `files/open` (project tree, not task clone) | P2 |
| PAR-26 | Accounts / env profiles | env profiles per session/group | accounts hub | limited | accounts API; no per-launch pick | P2 |
| PAR-27 | Resource stats per agent | CPU/RAM per tree | dashboard machine gauges | gauges | no per-agent figure | P2 |
| PAR-28 | Image paste, saved prompts | yes | task templates only | none | templates | P2 |
| PAR-29 | Remote (SSH hosts) | yes | paired remote UI access | none | different model | P2 |
| PAR-30 | Start-up friction | `agent-manager` | `devweft serve` + `devweft ui` one-time link that expires (`api.ts:52,2169`) | needs serve | | P1 |

Note: DevWeft also ships an `agent-manager` execution backend (`devweft/src/execution/agentmanager`), pinned to `<0.51.0`. The intended replacement currently relies on the thing it replaces to show a visible session, and even then only as a headless task runner.

## Must add before the owner can develop DevWeft with DevWeft (in order)

1. **Session core** (PAR-01/02/03/08): tmux-backed sessions on a private server; API to create, list, read, send, resize, kill, revive; terminal stream to the browser. Reuse tmux; do not write a PTY manager. Needs an OpenSpec change and likely an ADR (interactive sessions run unsandboxed or runner-native; `xterm.js` is a new dependency, so owner approval).
2. **Real CLI adapters** (PAR-05/06): absolute paths (fix the `~` bug), per-CLI interactive and headless argv, resume flags for Claude, Codex, Cursor, Antigravity, OpenCode; agent and model picker on every spawn. Test each with a real one-line prompt.
3. **Ad-hoc sessions** (PAR-07): "New agent here: CLI, model, worktree, prompt". No task or OpenSpec change required; tasks stay optional on top.
4. **Status and notifications** (PAR-13/14): working / waiting for you / done / errored, desktop notification and browser title badge.
5. **Chat and send** (PAR-04): input delivered to the live pane; transcript view from the CLI's own session log.
6. **Review** (PAR-11/12): file tree, full-file diff, uncommitted and branch scopes, line comments sent to the session as one prompt, handled state.
7. **Ship the result** (PAR-09/10): worktree in the user's repo, merge or open a PR to a chosen branch from the UI.
8. **Agent coordination** (PAR-15/16/17): MCP tools spawn, send, read, wait, task create/claim, so an architect agent can delegate.
9. **TUI mouse and attach** (PAR-23): enter attaches to the session; every visible button, row and palette item clickable.
10. **One command** (PAR-30): `devweft` starts the controller if needed and opens the TUI; web URL stays valid.

Exit test: from a clean start, open this repo, spawn a Claude architect, have it delegate two workers, watch and answer them, comment on a diff, merge, close the laptop, revive. All from DevWeft, web and terminal, with Agent Manager not running.

## What would make it clearly better

- Browser workspace with split terminals, diff and chat side by side, and phone access to answer a waiting agent. Agent Manager is terminal-only.
- Quota-aware failover: the stop-signal detector (`serve.ts:1213`) already exists; move a live task to the next provider with a handover summary.
- Verification gates on the diff: tests, checks and reviewer verdict shown beside the change, one-click "send failures back".
- Cost and quota per session and per task (Agent Manager says it has no cost tracking).
- Spec to tasks to sessions: turn an approved change into a dependency graph and run it with a chosen CLI per node. This is the current strength; it only counts once nodes actually run and are visible.
- Sandbox level as a visible per-session choice.
- One state across web and TUI, both attached to the same tmux session.

## Not checked

Nothing was run in DevWeft (no serve, no dispatch, no browser, no TUI), so visual quality, padding and sync behaviour are not assessed here. Agent Manager behaviour comes from its docs and help text, not exercised. Fix for show-stopper 1 should be confirmed with one live dispatch per CLI.
