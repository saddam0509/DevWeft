## Evidence boundary

Use the M1-08 `Candidate`, `eligible()` and `recoveryCandidates()` contracts. Pass typed, validated evidence from the future catalogue/listing/overlay ports into a pure resolver. Produce deterministic outcomes with source and canonical identifiers for diagnosis. Use a local access classification only if the evidence establishes local execution. A missing model, price, listing, reviewed access class or relevant overlay statement keeps its existing eligibility semantics.

## Gateway

Treat the gateway as a transport. Apply the existing checks to each upstream route member that the supplied routing evidence says the gateway could choose. In free-only mode, any route member with insufficient evidence prevents dispatch of that route. An optional gateway integration may later enforce and attest a narrower eligible route set. Use canonical provider IDs so multiple accounts or aliases of a paused provider cannot be selected as replacement providers. Any public API or live claim about route constraints requires the separate adapter contract and integration tests.

## Validation

Use local fixtures for reviewed local, verified zero-price provider, partial or stale evidence, paid fallback, provider alias and unverified gateway route cases. Use the existing pure eligibility checks; no egress, credentials or new dependencies. Behavior should be identical on the supported Node platforms.

## Settled implementation decisions (M2-02)

- **Module and exports.** `packages/devweft/src/models/resolve.ts` holds the resolver; `models/index.ts` re-exports its types and functions. Reason order and `eligible()`/`recoveryCandidates()` are unchanged.
- **Direct resolution.** `resolveCandidate(request, evidence)` joins catalogue entry, live listing and reviewed overlay by exact `provider/model`. Defaults without evidence: `entry {}`, `listed false`, no overlay, so the existing reasons fire; `sources` reports which layers matched. `priceClass` is reported alongside. Local/free is never inferred from provider names, and an overlay does not imply a listing (unlike the pre-M2 `overlayCandidates` concession).
- **Canonical provider.** Source precedence: reviewed overlay, then catalogue, then requested provider (`canonicalProviderSource`). Conflicting evidence fails toward the more-reviewed source.
- **Gateway routes.** `resolveGatewayRoute(request, evidence, ctx)` requires non-empty member topology; each member needs an explicit `canonicalProvider` (`gateway-member-canonical-provider-missing`), and every member must pass `eligible()` under the current policy. Route-level reasons are `gateway-topology-unknown` and `gateway-route-empty` when topology is absent or empty; member reasons stay on the member results. Members therefore re-enter recovery through their canonical provider.
- **Evidence types.** `CatalogueEvidence` (entry plus optional canonical provider), `LiveListingEvidence` (`listed`), `OverlayEvidence` (M1-08 `Overlay` plus optional canonical provider), `GatewayMemberEvidence`, carried by `ResolveEvidence`. All are in-memory fixtures; catalogue persistence and the gateway adapter are later tasks. Account state passes through from the request unchanged and is never fabricated.
