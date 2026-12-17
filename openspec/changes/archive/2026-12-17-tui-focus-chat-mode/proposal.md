# Proposal: TUI Focus Chat Mode (R-I05 chat surface)

## Why

Agent Manager shows a full-screen, persistent chat overlay where a user can see what the AI is doing, what changes it made, and give it instructions regardless of provider. DevWeft's terminal UI (TUI) does not expose an equivalent: the only path to send an instruction to a worker is a hidden footer steer composer (double-Enter on a focused task), and there is no visible conversation pane that scrolls a task's worker responses back to the user.

The backend plumbing already exists (R-I05 / `packages/devweft/src/tui/conversation.ts`, the `conversation` state fields, `beginSteer`/`submitSteer` in `app.ts`, `GET /v1/tasks/:id/conversation` and `POST /v1/tasks/:id/notes`). What is missing is a discoverable, full-screen chat UI layer in the TUI that:

- Lets the user see the task's conversation history (User / Worker entries) at a glance
- Lets the user type a steer note into a visible input field and send it
- Shows live worker log lines so the user can see what the worker is doing
- Shows the right-pane diff/files context for what changed
- Exits cleanly with `Esc`/`Ctrl-c` back to the Mission Control dashboard

This is purely a TUI UI/UX rearrangement over existing seams — no new API routes, no new store columns, no controller change, no new dependency.

## What Changes

- **`packages/devweft/src/tui/model.ts`**: add `chatMode`, `chatTaskId`, `chatInput`, `chatScroll` state fields; add `beginChat`, `cancelChat`, `setChatInput`, `scrollChat`, `submitChat` pure state functions; add `chatRowsFor` renderer for the center pane chat view.
- **`packages/devweft/src/tui/app.ts`**: add `c` key (chat activation) and double-Enter-on-focused-task (chat activation) handling; handle chat input typing/submit/escape within chat mode; render chat rows in the center pane when `chatMode` is active.
- **`packages/devweft/src/tui/` renderer (if separate)**: center pane switches from normal session view to chat layout when `chatMode` is active.

No new API routes, no new store columns, no controller change, no new dependency. Owner approval required: none.

## Capabilities

### New Capability: Focus Chat Mode (`tui`)

- `tui` MODIFIED: center pane gains an optional Focus Chat Mode overlay activated by `c` key or double-Enter on a focused task; shows conversation history, chat input, live log lines; right pane retains diff/files context.

## Impact

- `packages/devweft/src/tui/model.ts` (state + pure functions + renderer)
- `packages/devweft/src/tui/app.ts` (key handling + render)
- No new dependency; no controller/API change; no store change.

## Traceability

- PRD: DW-003 (TUI terminal-first control surface), DW-024 (mission control visibility).
- ADR: ADR-036 (OpenSpec mandatory), ADR-020 (TUI as loopback client), ADR-041 (DESIGN §08 mission-control keymap authority).
- GitHub issue: none yet.
- EXECUTION.md scenarios: none affected (no new scenario ids; reuses existing R-I05 steering seam).

## Sequencing and approvals

- Sequence: none — pure TUI UI rearrangement over existing `conversation.ts` seam and `POST /v1/tasks/:id/notes`.
- Owner approval required: none (no new dependency, no ADR change, no install, no GitHub settings).

## Out of scope

- New API routes or controller changes (conversation seam already exists).
- Real-time PTY hijacking / interactive shell attach (out of scope per ADR-020 bounded views).
- Multi-task or agent-scoped chat (chat remains task-scoped per R-I05).
- Worker-side polling changes (worker already reads notes on its next turn).
