# Proposal: TUI task lifecycle keys (R-N08)

## Why

R-N01 added the owner task lifecycle commands (cancel, hold/release-hold,
pause/resume, retry, request-changes) to the controller, API and Web UI,
but the TUI (rebuilt by R-I06) does not expose them, so terminal users
cannot act on a selected task without leaving the TUI. DESIGN §08 makes
destructive commands confirmation-gated and keyboard-first; the TUI must
offer the same actions with the same validity rules as the Web UI.

## What Changes

- Selected-task lifecycle keys: `c` cancel, `h` hold/release-hold,
  `p` pause/resume, `R` retry (the existing binding; `r` stays review —
  one key, one meaning), `x` request changes (with a required note
  prompt). Pause/resume is status-contextual on `p` (see design.md).
- Every destructive or note-requiring action confirms with y/N first
  (Esc cancels out); an empty request-changes note refuses locally.
- Only actions valid for the selected task's status (per the shared
  `taskActions(status, scope)` matrix) appear in the key strip (fixed
  order, each key once) and help; `local` scope is required or every
  action is disabled with the reason.
- Lifecycle commands reuse the same `POST /v1/tasks/:id/commands`
  routes as the Web UI; refusals (409/403) render the controller's
  message verbatim. NO_COLOR and ASCII fallbacks preserved.

## Capabilities

### Modified Capabilities

- `tui`: new lifecycle-key requirements; the "Help lists the actual
  bindings" requirement is extended with the lifecycle bindings (no
  existing binding removed or rebound).

## Impact

- `packages/devweft/src/tui/**` (model key mapping, confirmation and
  note state, footer key strip, help) and `packages/devweft/src/cli/tui.ts`
  (command seam wiring). No new dependency; no controller/API change.

## Traceability

- PRD: DW-010 (durable recovery; bounded retries), DW-022 (professional
  quality; auditability of owner actions).
- ADR: ADR-036 (OpenSpec workflow), ADR-020 (TUI as loopback client),
  ADR-041 (DESIGN §08 mission-control keymap authority).
- GitHub issue: none yet.
- EXECUTION.md scenarios: none affected (no new scenario ids).

## Out of scope

- `edit` and `delete` lifecycle actions (no key binding requested;
  Web UI only).
- Any change to the controller state machine, API routes or the Web UI.

## Owner approval required

None: no new dependency, spend, install, GitHub setting or ADR change.
