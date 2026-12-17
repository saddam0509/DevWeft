## Context

DevWeft's TUI already has the full backend plumbing for task-scoped conversation steering (R-I05):

- `packages/devweft/src/tui/conversation.ts` parses `GET /v1/tasks/:id/conversation` entries and formats `owner`/`worker`/`ctrl` prefixes.
- `packages/devweft/src/tui/model.ts` holds `conversationTaskId`, `conversationEntries`, `steering` state plus pure helpers (`beginSteer`, `setSteerText`, `cancelSteer`, `submitSteer`, `conversationRowsFor`).
- `packages/devweft/src/tui/app.ts` handles the double-Enter steer composer in the footer and posts notes via `POST /v1/tasks/:id/notes` through `props.conversation.sendNote`.

The user-facing gap: there is no visible chat pane. The steer composer is a hidden one-line footer input; conversation history is only shown in the small detail-column block (`conversationRowsFor`, capped at a few entries). A user cannot see what the worker is doing in real time, what changes it made, or easily give it instructions — exactly what Agent Manager's chat overlay provides.

## Goals / Non-Goals

**Goals:**

- A discoverable Focus Chat Mode in the TUI center pane, activated by `c` key or double-Enter on a focused task.
- Center pane shows: task context header, scrollable conversation history (`owner`/`worker` entries), visible chat input field (`Enter` submits, `Esc` exits).
- Right pane retains diff/files context (existing Review Diff / Files views unchanged).
- Live log lines appear in the center pane so the user sees what the worker is doing.
- Exit with `Esc`/`Ctrl-c` back to normal Mission Control; auto-exit when the task completes.
- Chat input posts via existing `POST /v1/tasks/:id/notes` seam; conversation re-reads via existing `GET /v1/tasks/:id/conversation`.

**Non-Goals:**

- New API routes, controller methods, or store columns.
- Real-time PTY attach / interactive shell hijack.
- Agent-scoped (multi-task) chat; chat remains task-scoped.
- Worker-side changes (worker already polls notes on its next turn).

## CLI design

### TUI state additions (`model.ts`)

```ts
chatMode: boolean;        // true while in Focus Chat Mode
chatTaskId: string | null;// task whose conversation is active
chatInput: string;        // text being typed by the user
chatScroll: number;       // conversation scroll offset
```

Pure functions:

- `beginChat(state, taskId)` → sets `chatMode=true`, `chatTaskId=taskId`, clears input/scroll.
- `cancelChat(state)` → resets chat fields, returns to normal view.
- `setChatInput(state, text)` → caps at 2000 chars (oneLine), sanitizes control characters.
- `scrollChat(state, delta)` → moves scroll within bounds.
- `submitChat(state)` → returns `{ state, send: { taskId, text } | null }`; clears input on send.
- `chatRowsFor(state, width, height)` → TuiRow[] rendering conversation history + input hint row.

### Key handling (`app.ts`)

- Normal mode: `c` key (or double Enter on focused task) → `beginChat`.
- Chat mode: typing extends `chatInput`; `Enter` → `submitChat` + send note; `Esc` → `cancelChat`; `Up/Down` → `scrollChat`.

### Rendering

When `chatMode` is active, the center pane renders:

1. Task context header (id, status, mission, next action)
2. Conversation history (`chatRowsFor`)
3. Chat input row (`Input: <text>▏`)

Right pane unchanged (diff/files).

## Tests

- `packages/devweft/src/tui/chat.test.ts` (deterministic, pure model):
  - `beginChat`/`cancelChat` toggle fields correctly
  - `setChatInput` caps at 2000 chars and strips control characters
  - `scrollChat` clamps at 0
  - `submitChat` returns send payload for non-empty input; returns null for empty
  - `chatRowsFor` renders entries with owner/worker tones; shows "No conversation yet" when empty
- `packages/devweft/src/tui/model.test.ts` additions for chat key handling (if any new key mapping)

## Open Questions

None.
