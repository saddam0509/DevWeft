# Chrome + TUI end-to-end run (2026-12-23)

Owner's Chrome (claude-in-chrome) drove the web UI; the TUI was driven in a real PTY (`pty_harness.py`).
Isolated `DEVWEFT_HOME` and throwaway git repositories; the owner's live controller was not touched.
Recording: `devweft-e2e-web-tui-sync-2026-12-23.gif` (owner's Downloads folder, 50 frames).

## Flow and result

| Step | Where | Result |
|---|---|---|
| Register project `notes-app` | web | PASS; visible in TUI (`tui/01`) |
| Register provider `ollama-e2e` (local), Test | web | PASS ("1 model listed"); `providers list` shows it |
| Create task "Add search to the notes list" | web | PASS; TUI lists it `ready` |
| Create task + project `todo-cli` | TUI | PASS in TUI; web showed them only after reload → **fixed** (b534e5c7), re-verified live (`recipes-api`, "Pin a note") |
| Apply free route (`recipe apply omniroute-gateway`) | CLI | PASS; task leased |
| Worker start | controller | **FAIL → fixed** (59f6e289): socket path > sun_path (EINVAL), task re-leased forever |
| Worker runs on `omniroute/coding-free-fallback` | TUI + web | PASS; live chat in TUI (`tui/04`); commit e6e329d `index.html` search |
| Review diff, Pass, Integrate | web | PASS; `ai/integration` has merge 445f230 + OpenSpec checkbox reconciled; TUI `done` (`tui/05`) |

## Open findings (to fix)

Web:
- W1 Task page does not update live: header stayed "Running" after awaiting-review; Changes tab empty until reload.
- W2 Task page says "Change standalone / Belongs to no OpenSpec change" though the task belongs to `add-note-search`; Role "—".
- W3 Review/integrate buttons include the full task id and overflow their panel.
- W4 Diff highlighter renders CSS `#id` selectors inside `<style>` as comments.
- W5 Dialog layout: Add provider has no horizontal padding; New task body padding differs from its header; the whole dialog scrolls (header and footer included); actions not pinned.
- W6 Add provider shows the base-URL error before the field is touched; primary/cancel order differs between dialogs.
- W7 Provider test message repeats "Connected: Connected to …".
- W8 Overview: breadcrumb shown twice; "Start here" body text italic; section titles mix monospace and sans.
- W9 "Cancel task" button looks disabled.

Controller:
- S1 Branch names repeat the slug: `task/<id>-<id>`.

TUI:
- T1 After creating a project, a fragment of the closed form and a stray `39m` stayed on screen (`tui/03`); confirm whether it is a harness artifact.

Not run here: the paid-CLI smoke tests (one tiny task per paid CLI) — separate step.
