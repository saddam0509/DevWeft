# Proposal

## Why

The TUI footer/help advertises `↑/k ↓/j move`, but `tuiActionForKey` maps
those keys to `scroll` unconditionally, so `moveTaskSelection` never runs
from the key path and the `▸` board selection cannot be moved by keyboard
(evidence: `docs/research/evidence/tui-pty-2026-12-13/REPORT.md` per the
delegating task, on the architect's integration branch; AM task
`16123d20`). The advertised keyboard-only
operation (DW-003, DW-021) is therefore broken for the primary board pane.

## What Changes

- When the task board is focused (mission-control focus `tasks`, including
  the legacy `tasks` pane with no explicit mcFocus), `↑`/`k` and `↓`/`j`
  SHALL move the `▸` task selection by one filtered row instead of
  scrolling the event window.
- When a scrollable pane is focused (`log` or `events`), those keys keep
  their current scroll behaviour (`scroll` ±1 over the held window).
- PageUp/PageDown keep scrolling in every pane; palette, filter, help,
  detail, confirming, and Tab/`1`–`4` handling are unchanged.
- The dead `action.type === 'none'` j/k fallback in `app.ts` is removed;
  selection movement is expressed once, in the model key mapping.
- Regression tests pin both branches (board → select, scrollable → scroll)
  plus the preserved palette/help/Esc/Tab behaviour.

## Capabilities

### New Capabilities

<!-- None. This corrects existing behaviour under the tui capability. -->

### Modified Capabilities

- `tui`: Keyboard-only operation requirement gains an explicit,
  testable rule for board-vs-scroll keys (selection movement vs pane
  scrolling) and its boundary cases.

## Impact

- Code: `packages/devweft/src/tui/model.ts` (`tuiActionForKey`),
  `packages/devweft/src/tui/app.ts` (dead fallback removal),
  `packages/devweft/src/tui/model.test.ts` (regression tests).
- No API, dependency, or platform change; ADR-020 (Ink TUI, pure model)
  already governs this surface. No layout change.
- Out of scope: mouse selection, agent-pane selection keys, PageUp/Down
  on the board, footer text changes, and any M10-06 work.

## Traceability

- PRD: DW-003 (terminal-first), DW-021 (accessibility/keyboard-only).
- ADR: ADR-020 (Ink 8 TUI + pure model, keyboard-only operation);
  ADR-041 decision 7 (mission-control panes) for the pane set.
- GitHub issue: none yet (AM task `16123d20`).
- EXECUTION.md scenarios affected: terminal-interface keyboard scenarios
  exercised by the `tui` capability's "Quit and navigate by keyboard" and
  "Pane switching by keyboard" scenarios.
- Owner approval: none required — no new dependency, spend, install, or
  GitHub setting change.
