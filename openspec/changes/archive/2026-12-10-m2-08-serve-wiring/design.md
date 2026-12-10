# Design

## Context

Wave 1 left five pure or store-backed modules that `serve` does not use yet:

- `catalogue/` (snapshot and overlay rows, migration 4);
- `models/resolve.ts` (`resolveCandidate`, `resolveGatewayRoute`);
- `accounts/` (`accountStateFor`, migration 5);
- `ranking/` (`rank`, `explain`);
- `gateway/` (`createOmniRouteGateway`) and `leadership/` (migration 6), already reachable through `ControllerLeadershipOptions`.

`serve.ts` builds candidates once, at startup, in `candidatesFromConfig` plus `mergeOverlayCandidates` (M1-14). It hands them to `createController` through `ServeHandler.withCandidates`. Only `serve` opens the store (ADR-017).

## Goals / Non-Goals

**Goals:**
- One evidence pipeline in the controller process feeds both worker scheduling and architect succession.
- Absent evidence stays visible as reasons; nothing is inferred.
- Every new setting is a schema key with a default and a trust direction.
- Release 0.1 setups that rely on a reviewed overlay entry keep working.

**Non-Goals:**
- OS keychain; the `agent-manager` backend (M2-07); background refresh; UI views; limit readers against real accounts.

## Decisions

1. **Pipeline location.** Add `cli/candidates.ts` (serve-side composition, not a new module). `buildCandidates(store, config, listing, gateway?) → { candidates, events }`, in these steps:
   - For each `allowedRunners` entry, read the snapshot entry, the overlay row and `accountStateFor`.
   - Gather the listing evidence.
   - Call `resolveCandidate`. For a gateway alias, call `resolveGatewayRoute` instead, and set `listed` to the route's eligibility.
   - Order the result with `rank()` under the project's context.

   `ServeHandler` calls it at startup and after any controller write to the catalogue, overlay or accounts. `withCandidates` stays for tests. Alternative rejected: rebuilding on every tick, which would cost a runner process call per tick.
2. **Listing port.** A new module `listing/` holds:
   - the type `ListingSource = () => Promise<{ models: string[]; source: 'runner' | 'gateway' } | { error: string }>`;
   - the OpenCode adapter, which runs `opencode models` with `execFile` (no shell) and a 10 s timeout. It parses one `provider/model` per line and ignores any other line. The binary comes from `PATH`.

   Results are cached until the next rebuild. A failure contributes nothing and emits a `listing-failed` event. The runner is injected for tests, following the `GitRunner` pattern in `checkout/`. Alternative rejected: making the overlay concession permanent, because ADR-021 requires a live listing from the provider or native agent.
3. **Overlay as listing evidence.** A reviewed overlay entry for the exact `provider/model` adds listing evidence with source `overlay`. This keeps the M1-14 runbook valid for release 0.1. It is human-reviewed evidence, not inference; the spec scenario records it.
4. **Gateway.** When `gatewayBaseUrl` is set, `serve` creates the M2-05 adapter once.
   - An allowed runner is a gateway alias when its provider equals the configured `gatewayProvider` name. In M2 this name is fixed as `omniroute`, which matches the owner's OpenCode provider id, and the alias is the model part.
   - The token comes from `<config root>/gateway-token`, checked with the same stat, uid and mode logic as `loadReviewedOverlay`; that logic is moved into a shared helper in `models/overlay.ts`.
   - On Windows, POSIX uid and mode do not exist. The loader skips that check, exactly as `loadReviewedOverlay` does today, and `doctor` warns that the file is unprotected there.
5. **Config keys.**
   - `catalogueRefresh`: boolean, trust `order` of `[true, false]`, so false is tighter.
   - `gatewayBaseUrl`: a new trust kind, `user-only`. A project value is ignored and reported through the existing widening report. Validation calls the M2-05 loopback check.
   - `readCatalogueRefreshEnabled` is deleted; `cli/catalogue.ts` stops reading `config.json`. The controller checks the key in its refresh handler.
6. **Refresh network path.** With the key enabled, the refresh handler calls `refreshCatalogue` with a `fetchSnapshot` that uses Node's `fetch`, a 30 s timeout and `redirect: 'error'`, targeting the M2-01 default destination. It then runs the file overlay reload. Tests inject `fetchSnapshot`, so no test touches the network.
7. **Leadership.** `serve` passes `leadership: { candidates: () => architectCandidates, successorOrder: (c) => rank(c, architectCtx).map(r => r.candidate) }`. `architectCandidates` come from the same pipeline with role `architect`.
   - Routes `GET /v1/projects/:id/leadership` (read) and `POST` (local scope, then `requireHumanPrincipal`) wrap `setLeadershipConfig` and `currentLeadershipLease`.
   - `cli/leader.ts` uses `LoopbackClient`.
8. **Runbook.** `docs/operations/RELEASE-0.2-RUNBOOK.md` mirrors the 0.1 runbook. For each scenario it gives setup, commands, expected evidence (events, `explain` output, commits) and the gate commands.
   - Scenario 2 is simulated with `devweft account pause` on the leader's account.
   - Scenario 4 uses `spendPolicy` `free-only` with one allowed runner.

## Platform differences

- `opencode models` is located on `PATH` on every OS. On Windows, `execFile` needs the `.cmd` shim, so the adapter tries `opencode.cmd` when `opencode` is not found.
- Owner-only file checks: Linux and macOS check uid and mode. Windows skips them, as the reviewed overlay does, and `doctor` warns (ADR-023 Tier 2 reduced guarantees).

## Risks / Trade-offs

- **`opencode models` may itself contact models.dev** to refresh OpenCode's list. That is the runner's behaviour, not a DevWeft request. The runbook names it, and the listing call runs only at startup and on rebuild.
- **Merge conflicts:** two workers both edit `serve.ts`, `api.ts` and `cli/index.ts`. Tasks 1 and 2 keep to separate functions; the architect resolves the remaining conflicts at integration.
- **Gateway provider name:** fixing it as `omniroute` is a simplification. Upgrade it to a config key when a second gateway adapter exists.

## Open questions

None blocking. The OS keychain for the gateway token remains future work (ADR-021 §4). The file fallback is the ADR's documented interim.

- Architect review (M2-08b): leadership is opt-in per project; a project with no stored configuration has no architect gate and is never reconciled (new requirement "Leadership is opt-in per project", test added, fails without the fix). The release 0.2 runbook configures leadership explicitly before scenario 2. Startup candidates are seeded, not pinned, so later rebuilds replace them (M2-08a, test added).
