# Proposal

## Why

On Windows, the TUI's opencode model listing fails with `spawn EINVAL` because `resolveBinary` returns the full quoted path to the `opencode.cmd` shim, whose quoted invocation hangs; the fallback retry to `opencode.cmd` is also broken. This leaves the TUI without model listing data and emits a `listing-failed` event.

## What Changes

- On Windows, invoke `opencode` through `cmd.exe` (shell) using the bare binary name so PATHEXT resolves it, instead of the quoted shim path.
- Remove the broken `opencode.cmd` retry.
- Add a responsive/Windows behaviour requirement to the `tui` capability.

## Capabilities

### Modified Capabilities

- `tui`: add Windows opencode listing behaviour.

## Impact

- **Code:** `packages/devweft/src/listing/listing.ts`.
- **Tests:** existing listing tests (6 pass) and TUI app tests (29 pass).
- **Dependencies:** none.

## Traceability

- **PRD:** DW-003, DW-024.
- **ADRs:** ADR-020, ADR-023, ADR-028.
- **GitHub issue:** none yet.
- **EXECUTION.md scenarios:** TUI build/preview checks.