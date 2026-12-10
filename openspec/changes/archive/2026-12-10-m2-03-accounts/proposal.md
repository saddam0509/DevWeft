# Proposal

## Why

Eligibility already gates on account sign-in state and limit pauses (`provider-eligibility`), but nothing persists that state: there are no `accounts`/`limit_pauses` tables, no accounts module and no account CLI. M2-03 implements the storage and boundary half of `provider-accounts` so the scheduler can later join real account state into candidates.

## What Changes

- New `accounts` module: account identity reference + sign-in state records, limit-pause recording with reset source, and the account view joined for eligibility (`accountStateFor` → `signedIn` + `pausedUntil` from `limit_pauses` only).
- Store migration version 5: `accounts` and `limit_pauses` tables plus accounts/limit_pauses accessors on the Store port. Version 4 is reserved for M2-01 (catalogue); this change leaves a marked no-op v4 placeholder until integration.
- New `devweft account` CLI (`add`, `status`, `sign-in`, `sign-out`, `pause`, `clear-pause`, `list`): a loopback client only — the running controller (`devweft serve`) is the single store writer (ADR-017), so commands go through its API (`GET /v1/accounts[/:id]`, `POST /v1/accounts[/:id/commands]`) and fail "controller unreachable" when it is not running. No credentials accepted or shown. Mutations are gated server-side by the human-principal requirement on the admitted `Principal` (local human with `local` scope); non-human principals are refused before any write.
- MODIFIED `provider-accounts` requirements with their scenarios copied verbatim, narrowed to the mechanics this change settles (see design.md for the full scoping).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `provider-accounts`: accounts store identity reference and sign-in state only (never credentials); subscription access recorded through native sign-in only; limit pauses stored once in `limit_pauses`; `devweft account status` shows provider, `signedIn` and any pause.
- `provider-eligibility`: account state joins from `limit_pauses` (the `pausedUntil` contract input) — no requirement text change needed beyond the join point, recorded here for traceability.

## Impact

- Affected code: new `packages/devweft/src/accounts/`; store migration v5 + accessors in `packages/devweft/src/store/`; `devweft account` subcommand in `packages/devweft/src/cli/` (registration lines in `cli/index.ts`).
- No new dependencies, no network calls, no gateway code, no changes to OmniRoute/DSH/global OpenCode config.
- Known integration follow-ups (owned by the architect, outside this task's files): replace the no-op v4 placeholder with M2-01 catalogue SQL; bump schema-version pins in `store/ui-sessions.test.ts` and `store/interruption.test.ts` (3 → 5) as M1-12 did for v3.
- EXECUTION.md scenarios affected: 4 (account state gates eligibility) and 5 (no credential handling). Traceability: PRD DW-005, DW-006, DW-011; ADR-021, ADR-015 as amended by ADR-038, ADR-035; GitHub issue #34.

## Out of scope and approval

Out of scope: credential/API-key storage and the OS keychain method (open owner decision), gateway adapters, policy-settings storage (`project_settings`), scheduler wiring, HTTP routes. No owner approval required: no new dependency, ADR change, spend, install or GitHub setting; M2 was opened under OA-13.
