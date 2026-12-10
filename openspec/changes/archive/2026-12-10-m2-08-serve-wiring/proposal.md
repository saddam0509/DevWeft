# Proposal

## Why

M2 wave 1 built the catalogue, resolver, accounts, ranking, gateway adapter and leadership lease. `devweft serve` still schedules from bare `allowedRunners` entries plus the M1-14 overlay concession, so none of these modules affects a real run. Release 0.2 (ADR-028) needs them wired together so EXECUTION.md scenarios 1 to 4 can be demonstrated.

This change also fixes a defect found in the M2-01 review. The catalogue refresh opt-in is read from a raw `catalogueRefresh` field in `config.json`. The config schema does not define that field, and only the CLI checks it, so refresh bypasses validation and the tighten-only rule.

## What Changes

- **Candidate pipeline in `serve`.** For each `allowedRunners` entry, the controller builds evidence and orders the candidates with `rank()`:
  - catalogue snapshot and overlay rows from the store;
  - account state from `accounts` and `limit_pauses`;
  - live-listing evidence from the runner's own model list.

  The evidence goes through the M2-02 resolver and `eligible()`. It is rebuilt when the catalogue, overlay or accounts change.
- **Live listing source.** A `ListingSource` port with an OpenCode adapter runs `opencode models` (read-only, bounded by a timeout, through the existing process path). Gateway aliases are listed from the gateway's routes. A reviewed overlay entry still counts as listing evidence, recorded as source `overlay`, so release 0.1 setups keep working.
- **Optional loopback gateway.** A new user-level config key `gatewayBaseUrl` (default empty, meaning no gateway). When it is set, an `allowedRunners` entry naming a gateway alias is resolved through the M2-05 adapter and `resolveGatewayRoute()`. The optional token is read from an owner-only file under the config root (ADR-021 §4 fallback), with a `doctor` warning. It is never stored, logged or put in config.
- **Catalogue refresh opt-in as a real config key.** `catalogueRefresh` (boolean, default false; project files may only turn it off). `serve` enforces it on `POST /v1/catalogue/refresh`. When it is enabled, the controller fetches the models.dev snapshot through the M2-01 refresh port, with the destination registered. File reload stays available. The raw `config.json` read is removed.
- **Leadership wiring.** `serve` passes leadership options to the controller: architect candidates come from the same evidence pipeline (architect role), and automatic succession uses `rank()`. New loopback routes and a `devweft leader show|set|auto` CLI read and change per-project leadership configuration. Changes need a local human principal.
- **Release 0.2 gate runbook.** `docs/operations/RELEASE-0.2-RUNBOOK.md` gives the owner's steps and expected evidence for scenarios 1 to 4 against the integrated build, plus the gate commands.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `configuration`: M2 keys `catalogueRefresh` and `gatewayBaseUrl`, with defaults and trust direction.
- `provider-catalogue`: refresh opt-in is a validated config key that the controller enforces; an opted-in refresh may fetch the snapshot.
- `provider-eligibility`: controller candidates are built from stored evidence plus live listing, and ordered by ranking.
- `provider-accounts`: a configured gateway feeds route evidence, and its token is held only in an owner-only file.
- `architect-leadership`: leadership configuration is read and changed through the controller by a human, and automatic succession uses merit ranking.

## Impact

- Code:
  - `packages/devweft/src/cli/serve.ts`: candidate pipeline, gateway, refresh enforcement, leadership options and routes;
  - `config/schema.ts` and the config tests;
  - a new `listing/` module (port plus OpenCode adapter);
  - `api/api.ts`: leadership routes;
  - `cli/leader.ts` and `cli/index.ts`;
  - `cli/catalogue.ts`: the raw config read is removed;
  - `cli/doctor.ts`: gateway token warning.
- API: `GET/POST /v1/projects/:id/leadership` (read scope, and local scope plus a human principal).
- No new dependency. The only new process call is the runner's own `opencode models`. The only new network calls are an opted-in models.dev refresh and loopback gateway reads.

## Traceability

- PRD: DW-005, DW-006, DW-007, DW-008, DW-011, DW-023.
- ADRs: ADR-015 as amended by ADR-038, ADR-017, ADR-018, ADR-021, ADR-028, ADR-031, ADR-035.
- GitHub: none yet (an M2-08 issue is created with the tasks).
- EXECUTION.md scenarios 1, 2, 3 and 4 (release 0.2 gate).
- Depends on M2-01 to M2-06, all integrated (baseline `6a9acea`).

## Out of scope

- The `agent-manager` execution backend (M2-07; blocked on OA-3).
- OS keychain storage for the gateway token; the owner-only file is the ADR-021 fallback until a keychain port exists.
- Background or scheduled catalogue refresh (never, ADR-021/035); live limit readers against real accounts.
- Web UI and TUI views (release 0.4).
- Running the release 0.2 scenarios, tagging and publishing: owner actions.

## Owner approval

None required: no new dependency, ADR change, spend, install or GitHub setting. Running scenarios 1 to 4 is an owner action, recorded in OWNER-ACTIONS when the runbook lands. Scenario 1 needs two distinct eligible providers that the owner's accounts can reach.
