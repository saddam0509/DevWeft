# Proposal: M2-01 Provider catalogue (#32)

## Why

M1 left the eligibility filter pure over caller-supplied candidates, but no
module owns the catalogue data behind it: `serve.ts` still builds bare,
unlisted candidates from `allowedRunners`, and the models.dev-shape snapshot,
live-listing gate and reviewed overlay live only as specs and the M1-14 loader.
M2-01 (GitHub #32, release 0.2) builds that catalogue module so later M2 tasks
can resolve priced candidates from real data instead of config strings.

## What changes

- New `catalogue/` module: snapshot layer (owner-supplied local models.dev
  JSON under the user config root), live-listing layer behind a `LiveListing`
  port (fixtures in tests), and the reviewed overlay layer reusing the M1-14
  loader (`models/overlay.ts`) into Candidates. DevWeft never writes the
  overlay file. No third-party snapshot data is bundled in the repo.
- Store schema version 4 (forward-only): `catalogue_snapshot` and `overlay`
  tables plus catalogue accessors on the Store port.
- Opt-in refresh: off by default, one explicit CLI command plus an explicit
  config flag, destination registered via `Platform.registerOutboundDestination`,
  never invoked in tests (injected port only). A failed refresh keeps the
  previous snapshot and reports `refresh_failure`.
- Missing/unreadable catalogue is an explicit failure state (`catalogue_missing`)
  surfaced by doctor, CLI and API. Read-only surfaces: CLI `provider list|show`,
  `model list`; API `GET /v1/catalogue`, `/v1/overlay`, `/v1/models`.

## Scope

In scope: the catalogue module, store migration 4 + accessors, doctor check,
read-only CLI/API routes, refresh gating. Out of scope: scheduler candidate
wiring (task M2-02), bundled snapshot data, automatic/background refresh,
writing the overlay file, upstream overlay verification, accounts (M2-03).

## Traceability

- PRD: DW-005, DW-006, DW-011, DW-023.
- ADRs: ADR-021 (three-layer catalogue), ADR-035 (opt-in refresh, no
  telemetry), ADR-038, ADR-032 (doctor failure reporting).
- GitHub issue: #32.
- EXECUTION.md scenarios: 1, 2, 4, 5 (per archived catalogue design).

## Owner approval

None required: no new dependency, package, spend, install or GitHub setting.
Application development was authorised 2026-12-09 (ADR-038).
