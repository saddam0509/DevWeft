# Proposal

## Why

Capability audit `677e97d1` found remaining Wave 12 gaps after local review and web project registration: the terminal setup wizard model exists but `devweft tui --setup` and the palette Setup action do not walk live discovery/vault/recipes/roles routes, and the web Settings section is still a coming-next placeholder with no doctor surface even though `web-ui` already requires a doctor view backed by platform checks.

## What Changes

- Expose a read-scope `GET /v1/doctor` that returns the existing `Platform.doctor()` report without restating check logic or modifying settings/files.
- Promote the web Settings section from placeholder to a live view: device summary from discovery (or explicit empty), project list/selection already available, and doctor checks/outbound destinations rendered from `/v1/doctor`.
- Wire `devweft tui --setup` and the mission-control palette `setup` action to fetch setup routes, project steps through `wizardStepsToTuiState`, show each step result (including 404 → "available after update"), and never read or display secrets.
- Keep repository and protected settings mutations refused (ADR-028); Settings is read-mostly diagnostics plus project/device display.

## Capabilities

### New Capabilities

- (none)

### Modified Capabilities

- `client-api`: add read-scope doctor report endpoint
- `web-ui`: live Settings section including doctor checks; remove Settings from coming-next-only list
- `tui`: implement `--setup` and palette Setup against live setup routes using the existing wizard model

## Impact

- `packages/devweft/src/api/` (route + tests)
- `packages/devweft/src/cli/tui.ts` and `packages/devweft/src/tui/` (setup walk wiring)
- `packages/web/src/` (`sections.ts`, settings/doctor view, `main.tsx`, fixtures, tests)
- Optional contract note in `docs/architecture/UX-API-CONTRACTS.md` for `GET /v1/doctor`
- No new dependencies, spend, ADR amendments, installs, or GitHub settings

## Out of scope

- Live Grok roster cutover (`ops-am-grok-status-delivery` tasks 1.2–1.4)
- M10-06 / OA-20 claim release
- Writable project trust or repository settings changes
- New doctor checks beyond what `Platform.doctor()` already returns
- Full onboarding import beyond existing project registration

## Owner approval required

None for this routine product slice (continuous mandate; no dependency/ADR/spend/settings gate).

## Traceability

- PRD: DW-002, DW-003, DW-021, DW-023, DW-024
- ADRs: ADR-018, ADR-019, ADR-020, ADR-023, ADR-028, ADR-032, ADR-035, ADR-041
- GitHub issue: none yet
- EXECUTION.md: doctor/diagnostics and local first-run setup paths (scenarios covering CLI doctor and guided setup)
