# Workspace TUI acceptance (change tui-lazygit-redesign, task 4.2)

Driven by keys and SGR mouse sequences in a real PTY at 130x32, one key per write, against an isolated controller
(`DEVWEFT_HOME` in a scratch directory, `serve --port 47913`, disposable repos). Only the free `opencode` CLI was on
`PATH`. This replaces the earlier ACCEPTANCE.md, which did not cover these flows.

`pty_harness.py` is the audit harness with one change: it holds back an escape sequence or UTF-8 rune split across
two reads. The original printed them as text, which looked like broken layout.

| Flow | Result | Screens (`screens/`) |
|---|---|---|
| 1. Create a project from the form; scoping filters Tasks and Sessions | PASS | `flow1-project-created.txt` (new project scoped: 0 tasks, 0 sessions), `flow1-scope-demo.txt`, `flow1-scope-proj2.txt` |
| 2. Create a task from the form; TUI to CLI and CLI to TUI sync | PASS after fixes A, B | `flow2-task-created.txt`, `flow2-cli-task-list.txt`, `flow2-cli-to-tui.txt`, `flow2-startnow-needs-acceptance.txt`, `flow2-startnow-ready.txt`, `flow2-start-incomplete-refused.txt` |
| 3. Chat, Diff, Info for a selected task | PASS | `flow3-chat.txt`, `flow3-diff.txt` ("No diff recorded"), `flow3-info.txt` |
| 4. opencode session: start, preview, send, kill, revive | PASS after fixes C, D | `flow4-new-session-form.txt`, `flow4-preview.txt`, `flow4-send-reply.txt`, `flow4-kill-confirm.txt`, `flow4-killed.txt`, `flow4-revived-clipped-before-fix.txt`, `flow4-revived.txt` |
| 5. Mouse: click row, click tab, wheel | PASS | `flow5-click-row.txt`, `flow5-click-tab.txt`, `flow5-wheel.txt` |
| 6. Help, palette, form and confirm float over the layout | PASS | `flow6-help.txt`, `flow6-palette.txt`, `flow6-form.txt`, `flow4-kill-confirm.txt` |

## Fixes (paths under `packages/devweft/src/tui/workspace/`)

- **A.** Every task created from the TUI was rejected: it sent `branch: task/<id>`, and the controller requires
  `task/<id>-<slug>`. The branch is now omitted so the controller derives it. `forms.ts:138`, `app.ts:332`.
- **B.** "Start now" without an acceptance criterion said "marked it ready", but the scheduler never promotes such a
  draft. The form now requires objective and acceptance to start (`forms.ts:165`), and `s` on an incomplete draft names
  what is missing (`keymap.ts:64`, `client.ts:59`).
- **C.** A revived or CLI-started session is 120x32 and was cut off in the preview. The previewed session is now resized
  to the pane (`app.ts:150`, `client.ts:177`).
- **D.** Found by reading the code, not in the PTY: a `waiting` session (CLI asking for approval) refused attach, send
  and kill. `keymap.ts:52`, `store.ts:75`, `store.ts:144`, `theme.ts:89`.

Unit tests: `flows.test.ts` covers A, B and D. C is effect wiring and is covered by the PTY screen only.

## Not covered

- No worker ran a controller task (the isolated controller has no consented account), so Chat shows status transitions
  only and the Diff tab was not exercised with real changes in the PTY.
- Attach (`Enter` into tmux) was not driven.

## Checks

- TUI tests: 301 pass, 0 fail. `npm run typecheck`: clean. `openspec validate tui-lazygit-redesign --strict`: valid.
