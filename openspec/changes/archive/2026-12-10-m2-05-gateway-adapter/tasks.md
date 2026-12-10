## Approval and dependencies

- [x] Architect reviews and approves this change. GitHub issue #36 tracks M2-05.
- Required worker skills: api-and-interface-design, test-driven-development, security-and-hardening, openspec-propose, openspec-apply-change. Start with Graphify queries `resolveGatewayRoute gateway members`, `gateway optional contract`, `registerOutboundDestination`; verify every result against the source.

## Implementation and evidence

- [x] Add the read-only `Gateway` port and `createOmniRouteGateway` in `packages/devweft/src/gateway/` (loopback GET only, injected base URL/token, timeout, platform destination registration); tests first in `*.test.ts` next to the code, using recorded JSON fixtures and an in-process loopback stub server.
- [x] Cover: authored string/structured steps, explicit canonical provider, combo-ref/wildcard/dynamic-strategy/capability-routes unknowns, missing/duplicate alias, empty models, malformed/non-2xx/timeout/unreachable responses, non-loopback refusal, GET-only + Bearer behaviour, destination register/unregister.
- [x] Run targeted gateway tests (12/12), `npm run check` (479 pass / 0 fail / 1 skipped), and `openspec validate m2-05-gateway-adapter --strict` (valid).
- [x] Lead architect reviews the actual changes, archives the change after verification and updates the project status and session handover.
