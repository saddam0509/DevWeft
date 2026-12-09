## Evidence boundary

Use the M1-08 `Candidate`, `eligible()` and `recoveryCandidates()` contracts. Pass typed, validated evidence from the future catalogue/listing/overlay ports into a pure resolver. Produce deterministic outcomes with source and canonical identifiers for diagnosis. Use a local access classification only if the evidence establishes local execution. A missing model, price, listing, reviewed access class or relevant overlay statement keeps its existing eligibility semantics.

## Gateway

Treat the gateway as a transport. Apply the existing checks to each upstream route member that the supplied routing evidence says the gateway could choose. In free-only mode, any route member with insufficient evidence prevents dispatch of that route. An optional gateway integration may later enforce and attest a narrower eligible route set. Use canonical provider IDs so multiple accounts or aliases of a paused provider cannot be selected as replacement providers. Any public API or live claim about route constraints requires the separate adapter contract and integration tests.

## Validation

Use local fixtures for reviewed local, verified zero-price provider, partial or stale evidence, paid fallback, provider alias and unverified gateway route cases. Use the existing pure eligibility checks; no egress, credentials or new dependencies. Behavior should be identical on the supported Node platforms.
