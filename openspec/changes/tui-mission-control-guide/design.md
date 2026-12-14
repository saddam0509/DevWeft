# Design

## Context

The existing TUI (Ink 8, ADR-020) renders bounded panes over the client-api SSE stream with an adaptive multi-pane layout and mission-control tree/detail semantics. The owner's requirement, confirmed by a terminal capture, is that the DESIGN.md §08 / brand-guide `#tui` Mission Control layout was not implemented: the header is letter-spaced, the layout is panes 1–4, and the project tree, views 1–8, right inspector, lease epoch, provider resets, temperature, and Next action are missing or incomplete.

## Goals / Non-Goals

**Goals:**
- Implement the full §08 layout: header wordmark, left project tree with grouping and status symbols, 8 main views, right inspector at ≥120 cols, contextual bottom key strip.
- Realise the existing keymap plus DESIGN §08 additions: 1–8 view switching, Tab/Shift+Tab pane cycling, `/` search, `:` palette, `?` help, `f` focus mode, `r` review in navigation mode, `q` exit-without-stopping-workers.
- Responsive behaviour: inspector hidden at 80–119 cols; tree overlay below 80 cols; resize preserves selection, scroll, connection, and event state.
- State-driven rendering: spinner only for real pending operations, SSE batched ≤4 fps, NO_COLOR / 16 / 256 / truecolours honoured, ASCII box fallback under `DEVWEFT_ASCII=1` or a non-UTF-8 locale.
- Pure layout functions unit-tested at widths 80, 100, 120, 160 — which panes show, column widths, truncation never breaks alignment.

**Non-Goals:**
- New backend endpoints or task commands (R-N01 adds them in parallel; a later task wires their keys).
- A backend without capability: views use existing dashboard, task, provider, device, and diff routes; absent values render `--`, never fabricated.
- Mouse support, telemetry, or any paid model call (ADR-021, ADR-035).

## Decisions

**Layout as pure functions.** Column allocation is computed by pure functions over `(cols, rows, view, focusMode)` returning pane widths and visibility. This keeps layout unit-testable without a PTY and makes resize a pure re-computation that preserves selection.
- Alternative considered: computing widths inside Ink render — rejected because it cannot be unit-tested at fixed widths without mounting components.

**Views as state, not routes.** Views 1–8 are a `view` field on the TUI model selected by keys 1–8 in navigation mode; each view is a pure row-builder over the existing model state (same pattern as the current `frameRows`). The Tasks view reuses the current task table rows.
- Alternative considered: separate Ink router — rejected as over-engineering; ADR-020 keeps one bounded full-screen surface.

**Wordmark as styled segments.** The existing `TuiSeg` segment model already supports per-segment colour. The header wordmark renders `Dev` + `Weft` + ` / Mission Control`, with `Weft` at the DESIGN §03 blue (#3B82F6 dark / #1D4ED8 light), the 256-colour bright-blue fallback, and plain under NO_COLOR. The letter-spaced title is removed.
- Alternative considered: a single plain title string — rejected; the design requires the two-tone wordmark.

**Tree model grouping.** The tree groups Architect, Workers (n), Waiting (n), Archived (n) collapsed, and VIEWS 1–8. Status symbols use the §03 ASCII set at narrow widths (`>`, `+`, `v`, `?`, `!`, `x`, `-`) with the word always following. Keys: Up/Down or `j`/`k` select, Enter opens, Left/Right or `h`/`l` collapse/expand — noting `h`/`l` are newly documented here and must be real actions (help-consistency requirement).

**Inspector data from existing seams.** NEXT ACTION reuses the existing next-action derivation; PROVIDERS reuse the dashboard provider rows (reset HH:MM when reported, else `--`); RESOURCES reuse machine readings, Temp `--` when the device seam reports nothing; LAST UPDATE is the age since the last successful refresh.

**Tree-overlay key below 80 cols.** The task says "choose a free key and document it": `t` already cycles themes, so the overlay toggle uses `T` (Shift+T) — free today, documented in Help, and consistent with the existing lowercase theme key.

**Rendering cadence.** The model batches SSE/event updates and re-renders at most 4 fps; a throttling seam in the app loop bounds repaints regardless of arrival burst. Spinner only while a real operation (fetch, palette action) is pending.

**Platform notes (ADR-023).** No platform-specific behaviour: the TUI is Node/Ink over the loopback API and renders identically on Linux, macOS, and Windows terminals. Colour depth is detected from environment (`COLORTERM`, `TERM`, `NO_COLOR`), not the OS.

## Risks / Trade-offs

- [Risk] The model file is large (126k); reshaping layout risks regressing the existing mission-control tests. → Keep every existing binding working, run `model.test.ts` / `mission-control.test.ts` / `app.test.ts` throughout, and add layout tests before changing row builders.
- [Risk] Views 5–8 need data the dashboard may not carry (reset times, discovery results). → Render `--` / derived fixtures per the existing dashboard feature-detection rule; never fabricate.
- [Risk] 1–8 bindings conflict with verdict keys in review confirmation (`1`–`4` jump panes today). → View keys act only in navigation mode outside overlays/confirmations, per the keymap spec scenarios.

## Migration Plan

No migration: an in-place reshape of the existing TUI module. Rollback is reverting the branch.

## Open Questions

- None blocking. The tree-overlay key (`T`) is settled above; provider reset times render `--` until the API reports them.
