# Proposal: R-N13 — Fix R-K20 runtime findings (F1, F2, F7, F8)

## Why

Evidence `installed-e2e-2026-12-15` (R-K20, F8 screenshot) found four
runtime defects before owner acceptance: the MCP binary under `/tmp` is
invisible inside L1 (F1), `npm` fails inside L1 (F7), a reviewed-overlay
file edit is shadowed by stale stored rows (F2), and the architect lease
churns `lease-expired` transfers to the same holder (F8).

## What Changes

- **F1 (L1 `/tmp` mask):** the exact MCP binary path from the generated
  agent config is bound read-only into L1/L2 after the `--tmpfs /tmp`
  mask, whatever its location; never its parent directory, never home.
- **F7 (`npm` in L1):** each declared toolchain folder's `lib/node_modules/npm`
  binds read-only alongside `bin` when present, so `npm --version` and
  `npm test` work inside L1 while home stays hidden.
- **F2 (overlay precedence):** `serve` rebuilds stored overlay rows from
  the reviewed file on start and reload, and `evidenceFor` prefers the
  reviewed file; `overlay add --trains-on-prompts <yes|no|unknown>` is
  written into the entry (`unknown` keeps `training-consent-missing`).
- **F8 (leadership churn):** a live holder renews in place during
  reconcile (no epoch bump, no history row); only an expired holder's
  same-holder reacquisition still transfers with `lease-expired`.

## Capabilities

### New Capabilities
- none

### Modified Capabilities
- `worker-sandbox`: MCP binary bind after the `/tmp` mask; npm prefix bind.
- `provider-eligibility`: reviewed-file precedence; `trains-on-prompts` flag.
- `architect-leadership`: live holder renews in place, no churn.

## Traceability

- PRD: DW-007, DW-010, DW-023, DW-024.
- ADRs: ADR-021, ADR-022, ADR-040, ADR-041 decision 3.
- EXECUTION.md scenarios: 2 (leadership transfer), 4 (free-only setup), 9 (restart reconcile), 10 (real task).
- Evidence: `docs/research/evidence/installed-e2e-2026-12-15/README.md` (F1, F2, F7); `screenshots/07-agents-1440-dark.png` (F8).

## Out of scope

F3–F6 from R-K20 (integrate marker, table overlap, knowledge search,
edit race); owner acceptance itself. No new dependency, spend, install,
or GitHub setting is required; none is requested.

## Impact

- `packages/devweft/src/sandbox/**`, `execution/index.ts`, `cli/candidates.ts`,
  `catalogue/**`, `cli/serve.ts`, `cli/overlay.ts`, `leadership/*`, and tests.
