# Tasks: M9-03 automatic discovery, provider connection test, dashboard and per-command CLI help (GitHub #85)

## 1. Specification

- [x] 1.1 Create change `m9-03-discovery`: `proposal.md`, `design.md`, delta specs for `setup-discovery` (new), `client-api` and `cli`; verify with `openspec validate m9-03-discovery --strict`

## 2. Discovery module (failing-first)

- [x] 2.1 Failing-first: `packages/devweft/src/discovery/detect.test.ts` — injected command runner and in-test loopback HTTP fakes (Ollama `/api/tags`, OmniRoute/Magpie `/v1/models`): installed/absent agents, `--version`, `~` paths, OpenCode models, signedIn only from an existing auth artifact (contents never read), unreachable and slow servers, env names only with values absent from the serialized report, cache/refresh/coalescing
- [x] 2.2 Implement `packages/devweft/src/discovery/types.ts`, `detect.ts` (scanner + real argv-array runner + loopback probe adapters), `index.ts`

## 3. Connection test (failing-first)

- [x] 3.1 Failing-first: `packages/devweft/src/discovery/test-connection.test.ts` — fake loopback servers: 2xx ok with latency, 401 key-rejected, unreachable, timeout, unknown provider makes no call, env key fallback, vault-seam key preferred, response content absent from the result
- [x] 3.2 Implement `packages/devweft/src/discovery/test-connection.ts` (endpoint resolution, one-call probe, contract result)

## 4. Config discovery ports

- [x] 4.1 Failing-first: `packages/devweft/src/config/discovery-ports.test.ts` — defaults, user override, project file ignored (user-only), out-of-range rejected naming file/key, schema document lists the four keys
- [x] 4.2 Add `discoveryOmniroutePort`/`discoveryMagpiePort`/`discoveryOllamaPort`/`discoveryLmstudioPort` to `packages/devweft/src/config/schema.ts` and the integer/range rule in `validate.ts`

## 5. API routes and dashboard

- [x] 5.1 Failing-first: API route tests next to existing api tests — discovery GET cached, refresh POST local-only (remote refused), dashboard shape from a seeded store (states, accounts, escalation, free/paid runs, unknown-price in neither), provider-test delegation + body validation, absent seam 501, unauthenticated 401
- [x] 5.2 Add routes `GET /v1/setup/discovery`, `POST /v1/setup/discovery/refresh`, `GET /v1/dashboard`, `POST /v1/providers/:id/test` plus seams in `packages/devweft/src/api/api.ts` and `index.ts`
- [x] 5.3 Wire discovery service, connection tester and dashboard builder in `packages/devweft/src/cli/serve.ts` `createApiServer` options (real runner/probe, env, home, config ports, handler device snapshot); dashboard built read-only from store + supervision + quota views

## 6. CLI: setup detect, providers test, help fix

- [x] 6.1 Failing-first: `packages/devweft/src/cli/setup.test.ts` + `packages/devweft/src/cli/providers.test.ts` — injected client: human and `--json` rendering, unreachable exit 4, usage errors before connecting
- [x] 6.2 Implement `packages/devweft/src/cli/setup.ts` and `packages/devweft/src/cli/providers.ts`; dispatch `setup`/`providers` and extend `USAGE` in `packages/devweft/src/cli/index.ts`
- [x] 6.3 Failing-first: table-driven per-command help test over every command (`--help`, `-h`, `help <cmd>` print only that command's usage + exit table, exit 0, no global listing) in `packages/devweft/src/cli/cli.test.ts`
- [x] 6.4 Fix help in `packages/devweft/src/cli/index.ts` with a per-command usage record covering every dispatched command

## 7. Gates

- [x] 7.1 `npm run check` green, also with `CI=true`; `npx tsc --noEmit -p .` zero errors; `openspec validate m9-03-discovery --strict` green; no schema version pinned in tests
- [x] 7.2 Tick every task above except 7.3; leave this box unticked:

- [ ] 7.3 Lead architect reviews, archives and updates status

## 8. Correction 1 (architect review)

- [x] 8.1 Failing-first: config-discovered gateway/local-server endpoints — fixture `opencode.jsonc` carries an apiKey and headers and asserts neither appears in the serialized report; non-loopback baseURL never probed; `localhost` normalizes to `127.0.0.1`; discovered endpoint beats the configured port, dead discovered endpoint falls back; connection tester honours discovered precedence
- [x] 8.2 Implement in `packages/devweft/src/discovery/` (`parseOpenCodeProviders`, `normalizeLoopbackBaseUrl`, `discoveredEndpoints`, candidate probing; `readFile` seam) and wire in `packages/devweft/src/cli/serve.ts` for both discovery and the connection tester
- [x] 8.3 Failing-first: `cli/setup.test.ts` — human output summarises agent models by provider-prefix counts with the `--json for the full list` hint and never prints joined model lists; implement in `cli/setup.ts`

## 9. Correction 2 (architect review)

- [x] 9.1 Failing-first: 401/403 from a discovered gateway is reachable with `authRequired: true`, the discovered URL and no models; refused and timeout endpoints remain unreachable; human `setup detect` prints the needs-a-key line and `providers test` appends the key hint to its 401 message
- [x] 9.2 Mirror optional `authRequired` on gateway/local-server report types and implement the reachable-on-any-HTTP-answer probing rule
