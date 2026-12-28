# Proposal — tui-windows-truecolor

## Why

On Windows 11 the TUI draws its 16-colour palette (grey chips, no brand canvas) instead of the truecolor look the owner sees on Ubuntu. Colour depth is read from `COLORTERM`/`TERM`; Linux terminals set `COLORTERM=truecolor`, but Windows Terminal (the default Windows 11 console) sets neither — it sets `WT_SESSION` — although it renders 24-bit colour. Found in the owner's Windows review on 2026-12-28. (A separate, non-bug finding: a black-and-white window that inherited `NO_COLOR=1` from an automation shell was correct `NO_COLOR` behaviour.)

## What changes

- `colorDepthFromEnv` (`tui/model.ts`) returns `truecolor` when `WT_SESSION` is set. `NO_COLOR` still wins; `COLORTERM`/`TERM` rules are unchanged.

## Out of scope

- The legacy console host without Windows Terminal (keeps 16-colour; Windows 11 opens Windows Terminal by default). The web UI.

## Traceability

- PRD: DW-003. ADR: ADR-020 (Ink TUI), ADR-023 (cross-platform). GitHub issue: none yet. EXECUTION.md: TUI rendering scenarios.

## Owner approval

None required.
