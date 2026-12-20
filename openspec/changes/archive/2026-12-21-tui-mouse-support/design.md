# Design: tui-mouse-support

## Architecture
1. **Pure SGR mouse parser (`packages/devweft/src/tui/mouse.ts`):** parses `\x1b[<button;col;row(M|m)` into typed events (`left-down`, `left-up`, `right-down`, `wheel-up`, `wheel-down`, with 1-based terminal coordinates and modifiers). Ignores incomplete/corrupt sequences safely and never leaks raw escape sequences into text inputs.
2. **Lifecycle & Windows safety (`packages/devweft/src/tui/mouse-mode.ts`):**
   - Enables `\x1b[?1000h\x1b[?1006h` only on interactive TTYs when `--no-mouse` / `DEVWEFT_TUI_MOUSE=0` is not set.
   - Guarantees idempotent teardown `\x1b[?1000l\x1b[?1006l\x1b[?25h` on normal quit, `SIGINT`, `SIGTERM`, `SIGHUP`, `uncaughtException`, `unhandledRejection`, and synchronous `process.on('exit')` so Windows Terminal / PowerShell PSReadLine is never left receiving raw escape codes.
3. **Hit-testing & routing (`mouseActionForEvent`):** maps `(col, row)` against the rendered layout regions (view tab bar, left project/task tree rows, center pane scroll/click, overlay close button) computed from the same layout geometry as `layoutColumnsFor` and `viewsGridRows`. Wheel up/down scrolls the hovered pane (or focused pane fallback).
4. **Input stream integration:** attaches a clean stdin interceptor that strips SGR mouse sequences before they hit text fields (palette, chat, search) and dispatches parsed mouse events into the TUI action handler.

## Platform notes
- Windows Terminal / PowerShell: SGR `1006h` works past column 95; synchronous exit cleanup prevents PSReadLine parser spam.
- Non-TTY / `--no-mouse`: emits zero mouse control sequences.
