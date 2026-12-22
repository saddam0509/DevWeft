## Why
The owner reported many terminal UI issues. A real-PTY audit on the live install (`docs/research/evidence/tui-ux-audit-2026-12-22/FINDINGS.md`, 120×30, 80×24, 160×48) found broken palette navigation and quit, an empty Providers view, contradictory status, unstable tabs and raw or mixed glyphs. (DW-021, DW-026; ADR-041; owner request 2026-12-22.) T01 (idle repaint) was fixed by `tui-idle-no-repaint`.

## What Changes
Fix T02–T12:
- Palette `:setup` / `:settings` open those screens; `q` quits from the main screen whatever came before (T09, T10).
- Providers view shows registered providers (T08).
- Status tells one story: no "retry queued" for exhausted tasks, NEEDS ATTENTION agrees with NEXT ACTION, review/waiting cards agree with the header (T03, T04).
- Stable tab bar with a text selection marker that fits 80 columns (T02).
- One glyph set in the tree; a legend that renders and fits (T05, T06).
- Readable session-pane events, scheduler notes folded away (T07).
- Header shows a task branch only when a task is selected; summary lines abbreviate cleanly (T11, T12).

## Impact
`packages/devweft/src/tui/*`, `packages/devweft/src/cli/tui*.ts`, their tests, PTY evidence. No new dependency.
