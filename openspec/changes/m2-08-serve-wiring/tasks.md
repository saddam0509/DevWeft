# Tasks

## 0. Approval

- [x] 0.1 Lead architect approves this change for implementation (autonomous mode; no owner approval needed: no dependency, ADR change, spend, install or settings change).

## 1. M2-08a: candidates, listing, gateway and refresh (one worker)

- [x] 1.1 Config keys `catalogueRefresh` and `gatewayBaseUrl` and the `user-only` trust kind in `packages/devweft/src/config/` (schema, validate, explain). Tests: defaults; project-file widening is ignored and reported; a project file cannot set the gateway; a non-loopback URL is rejected.
- [x] 1.2 New module `packages/devweft/src/listing/` (port plus OpenCode adapter with an injected runner, `execFile`, timeout). Tests: lines are parsed; timeout, non-zero exit and malformed output each give an error result.
- [x] 1.3 `packages/devweft/src/cli/candidates.ts`, `buildCandidates`: snapshot, overlay rows, account state and listing go through `resolveCandidate`, gateway aliases through `resolveGatewayRoute`, and the result is ordered by `rank()`. Tests cover every `provider-eligibility` and gateway scenario in this change, using an in-memory store and stub listing and gateway.
- [x] 1.4 Owner-only file check shared between `models/overlay.ts` and the gateway token reader. `cli/doctor.ts` reports the gateway token status and the fallback warning. Tests: group-readable file refused; token absent from errors and logs.
- [x] 1.5 `cli/serve.ts`:
  - build candidates at startup and after controller writes to the catalogue, overlay or accounts;
  - the refresh handler enforces `catalogueRefresh` and calls the network fetch with `redirect: 'error'`;
  - delete `readCatalogueRefreshEnabled` and its use in `cli/catalogue.ts`.

  Tests: refresh is refused when not opted in, with no fetch; an opted-in refresh with an injected fetch replaces the snapshot.
- [x] 1.6 `npm run check`; `openspec validate m2-08-serve-wiring --strict`.

## 2. M2-08b: leadership wiring and release 0.2 runbook (one worker)

- [x] 2.1 `cli/serve.ts`: pass `leadership` options (architect candidates and `rank()` successor order). Until task 1 lands, use the handler's current candidates. Tests: limit pause hands leadership to the ranked deputy; no eligible architect leaves leadership vacant.
- [x] 2.2 `api/api.ts` routes `GET`/`POST /v1/projects/:id/leadership`; the serve handler checks `requireHumanPrincipal`. Tests: a human sets candidates; agent and remote principals are refused with nothing stored.
- [x] 2.3 `cli/leader.ts` and `cli/index.ts`: `devweft leader show|set|auto` over `LoopbackClient`, never the store. Tests: stub client; controller-unreachable error.
- [x] 2.4 `docs/operations/RELEASE-0.2-RUNBOOK.md`: owner steps, expected evidence and gate commands for scenarios 1 to 4.
- [x] 2.5 `npm run check`; `openspec validate m2-08-serve-wiring --strict`.

## 3. Architect

- [ ] 3.1 Lead architect reviews both diffs, resolves the `serve.ts`, `api.ts` and `cli/index.ts` merge, reruns `npm run check` and `openspec validate --all --strict`, and archives the change.
- [ ] 3.2 Update PROJECT-STATUS.md, SESSION-HANDOVER.md, OWNER-ACTIONS (release 0.2 scenarios) and the DEVELOPMENT-PLAN M2-08 row.
