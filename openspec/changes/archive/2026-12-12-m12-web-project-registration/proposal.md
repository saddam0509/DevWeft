## Why

The web project selector can locally select an unknown ID. The controller already provides project registration, but the shell gives no explicit registration path.

## What Changes

Add project registration to first-run web setup. Select only projects confirmed by the controller and surface registration errors.

## Capabilities

### Modified Capabilities

- `web-ui`

## Impact

Web project selector, API client and associated tests. No dependencies, spending or settings changes.

## Traceability

DW-003, DW-021, DW-024. ADR-019, ADR-020, ADR-028, ADR-041. GitHub issue none yet. EXECUTION.md local task review and project onboarding.
