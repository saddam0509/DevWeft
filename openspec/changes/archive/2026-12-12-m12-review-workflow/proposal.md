## Why

Web and terminal approval controls call a disabled protected merge route or an unhandled reject route. Existing controller review and integration commands provide a separate local workflow.

## What Changes

Expose honest local review actions and local integration where authorised. Keep protected merge disabled and distinguish it from task review.

## Capabilities

### Modified Capabilities

- `web-ui`

## Impact

CLI/TUI and web API/presentation files, existing command path and targeted tests. No dependencies, spending or settings changes.

## Traceability

DW-003, DW-021, DW-024. ADR-019, ADR-020, ADR-028, ADR-041. GitHub issue none yet. EXECUTION.md local task review and project onboarding.
