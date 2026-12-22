## Context

`tui/model.ts` (8k lines) and `tui/app.ts` render a dashboard whose keys, mouse and overlays are tangled (TUI-REVIEW). ADR-020 keeps Ink 8 + React 19; ADR-044 adds live tmux sessions and routes being built on `task/live-agent-sessions`.

## Goals / Non-Goals

Goals: a lazygit-style workspace the owner can use daily; exact mouse hit-testing; one keymap; scoped data; honest unavailable states. Non-goals: server changes, settings/provider forms, ideation composer (kept in `--classic`).

## Decisions

1. **New module `tui/workspace/`** beside the classic view, not a patch of `model.ts`. Files: `theme.ts` (roles × theme × depth), `store.ts` (pure state, reducer, selectors), `keymap.ts` (bindings → commands, footer/help/palette generators), `layout.ts` (rectangles and `hitTest`), `canvas.ts` (cell grid painter → Ink `<Text>` rows), `render.ts` (pure screen painter), `diff.ts` (unified diff with line numbers), `ansi.ts` (SGR → cells for session screens), `client.ts` (typed API client), `app.ts` (Ink component and effects). The classic dashboard stays behind `--classic` so its specs and tests keep holding.
2. **Paint a cell canvas, not a flexbox tree.** The renderer paints every cell from the same rectangles `hitTest` uses, so a click maps to the row index under it (TUI-10). Overlays paint over the canvas, so they float (TUI-13). Ink only writes the rows; it repaints only when a row string changes (idle: clock at minute resolution, TUI-45).
3. **Scope is a filter over loaded data.** All projects' tasks are loaded; the scope filters tasks, sessions, events and counts through one selector (TUI-05, TUI-16, TUI-27).
4. **Colour tables are hand-picked per depth** (truecolor hex from `brand.tokens.json`, `ansi256(n)`, Ink 16-colour names). Borders use `borderControl` (≥3:1); the canvas background is the terminal's own (TUI-24/25/26).
5. **Attach suspends Ink.** The app records the attach request and exits; `cli/tui.ts` disables mouse, runs `tmux -L devweft-<sha256(data root)[0..10]> -f <data>/tmux.conf attach-session -t =<id>` with inherited stdio, then re-renders the workspace with the preserved state. The socket naming mirrors ADR-044's `SessionHost`; on integration the architect may switch to the sessions module's `attachArgv`.
6. **Typed client with graceful 404/501.** Each read returns `{ ok, value } | { ok:false, unavailable, message }`; sessions, transcript and CLI routes render "not available on this controller" (ADR-044 integration pending).
7. **Conversation contract** type lives in `api/types.ts` (`TaskConversationBody { rows, total }`) and both sides import it; a test runs the real route and the TUI parser (TUI-01).

## Risks / Trade-offs

- Two TUI views exist until the classic one is retired → `--classic` is documented as transitional.
- Path completion reads the local filesystem (the controller is loopback-only, ADR-018); a remote controller would need the fs-browse route.
- Windows: no tmux, so sessions show the server's unavailable reason (ADR-023); the rest works.

## Open questions

- Retire `--classic` once Learn/Packs move into the workspace palette.
