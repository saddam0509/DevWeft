# Proposal

## Why

The R-K12 installed-build acceptance run (`docs/research/evidence/acceptance-installed-2026-12-14/README.md`) found three polish gaps: F1 `task list` printed `draft` while UI and TUI showed `ready`; F5 the TUI detail column shows a project-level next action for a selected task; F7 the TUI header drops the failed count at 100 columns. F1 was reproduced in a scratch home as timing only: CLI and UI read the same API, and the scheduler promotes `draft` to `ready` on its next one-second tick, so `task plan` followed immediately by `task list` shows `draft`.

## What Changes

- Human `task plan` and `task list` output labels `draft` as "draft (not yet scheduled)"; JSON output and states are unchanged.
- The TUI detail column shows a next action derived from the selected task's state; the project-level line stays in the overview.
- The TUI header drops done, review, then running counts before it ever drops failed.

## Impact

- Specs: tui, cli (ADDED requirements). Code: `packages/devweft/src/tui/model.ts`, `packages/devweft/src/cli/{render,index}.ts`.
- Traces: R-K12 findings F1, F5, F7; task R-I04. No new dependency.
