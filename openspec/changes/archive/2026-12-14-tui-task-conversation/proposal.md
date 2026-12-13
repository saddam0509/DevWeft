# Proposal

## Why

Brand guide §05 defines a task-scoped conversation: controller evidence plus owner steering notes. R-H13 added the API (`GET /v1/tasks/<id>/conversation`, `POST /v1/tasks/<id>/notes`) and the web UI. The terminal has no equivalent, so a terminal-first owner cannot see or steer a task. This change gives the TUI parity.

## What Changes

- Detail column shows a bounded "conversation" block for the selected task (actor-prefixed, pending notes marked, control characters stripped).
- Key `n` opens a one-line `steer <id> ›` prompt in the footer; Enter posts the note, Esc cancels; terminal states refuse locally; API errors show inline.
- Help and the footer key line document `n`.

## Capabilities

### Modified Capabilities
- `tui`: detail conversation block and terminal steering note.

## Impact

`packages/devweft/src/tui/**`, `packages/devweft/src/cli/tui.ts`. No new dependency, no API change. Traces: R-H13, PRD DW-003, ADR-020, ADR-036.
