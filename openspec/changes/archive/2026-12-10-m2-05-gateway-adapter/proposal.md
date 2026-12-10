# Proposal

## Why

M2-02 (`resolveGatewayRoute`) resolves a gateway alias only from typed
in-memory evidence. Runtime wiring needs a real source of that evidence: a
read-only gateway port plus an OmniRoute adapter that turns one gateway alias
(an OmniRoute combo) into `GatewayRouteRequest` members. Unknown or partial
topology must surface as unknown, never as an empty or guessed list, so
free-only eligibility stays fail-closed (DW-005, DW-011).

## What Changes

- New `packages/devweft/src/gateway/` module: a read-only `Gateway` port
  (`resolveRoute(alias)` → `GatewayRouteRequest`) and `createOmniRouteGateway`
  implementing it over OmniRoute's management API.
- The adapter reads only `GET /api/combos` (loopback, injected base URL and
  optional Bearer token, timeout, destination registered via platform
  `registerOutboundDestination`), and maps each combo `models[]` step that
  names an upstream provider/model to a `GatewayMemberEvidence`; combo-ref,
  provider-wildcard, auto/fusion and unparseable steps make the whole alias
  unknown.
- Unknown topology (alias absent, unreachable, non-2xx, malformed JSON,
  ambiguous or partial members) yields `members` undefined; an explicitly
  empty combo models list yields an empty members list, which the resolver
  already blocks as `gateway-route-empty`.
- Tests use recorded JSON fixtures and an in-process loopback stub server;
  no live OmniRoute calls.

## Capabilities

### New Capabilities
- None.

### Modified Capabilities
- `provider-accounts`: the gateway contract gains a read-only route-evidence
  behaviour for the first adapter (OmniRoute).
- `provider-eligibility`: gateway route evidence now has a runtime source;
  unknown topology stays ineligible through the existing resolver.

## Impact

- Code: new `packages/devweft/src/gateway/**` only. No config wiring (M2-08),
  no scheduler wiring, no catalogue changes.
- Security: no credentials read or stored; injected token only; loopback GET
  only; no mutating endpoints; no OmniRoute files read.

## Traceability

- PRD: DW-005, DW-006, DW-011, DW-023.
- ADR-015 as amended by ADR-038, ADR-021, ADR-035.
- GitHub issue #36.
- EXECUTION.md scenarios 2 and 4.
- Living specs `provider-accounts`, `provider-eligibility`; archived designs
  `2026-12-09-provider-catalogue-eligibility` and
  `2026-12-10-m2-priced-candidate-resolution`.

## Out of scope and approval

Config wiring (M2-08), inference routing through the gateway, catalogue
persistence, account registration and credentials, scheduler integration and
any model calls belong to their own changes. No new dependency, ADR change,
spend, install or GitHub settings change is requested.
