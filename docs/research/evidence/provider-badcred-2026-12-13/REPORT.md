# IMPL-PROVIDER-BADCRED — fake-provider bad-credential refusal evidence

**Task:** IMPL-PROVIDER-BADCRED (id `443d4e52`) — evidence gap from the
vault-failure-matrix REPORT, MATRIX row 6's provider half (bad-cred /
verify): *"Provider outage / bad provider credential … is not in this
pack: `verify` runs against a live provider only via the M9-03
`testConnection` seam, whose stub records `unknown`. A live-provider
bad-credential run needs a disposable fake provider endpoint."*
**Date:** 2026-12-13 · **Baseline:** `origin/docs/foundation` @ `6e4038d`
**Scope:** research evidence only (exempt from OpenSpec per ADR-036). No
product behaviour was changed; no existing test was modified; no
commit/push by this worker.

## Verdict

**Bad-credential refusal holds end-to-end against a real loopback fake
provider.** Every refusal path exercised — vault `verify` (real secret
from the vault), `providers test` with and without a key, the
`gatewayBaseUrl` fall-through for an unknown provider id, and both CLIs
(`key verify`, `providers test`) — refuses cleanly with HTTP 200 /
`ok:false` and *"The endpoint rejected the key (HTTP 401/403)…"*, sends
exactly one minimal `GET /v1/models`, discards the fake's error body,
and never echoes the fake key or the body marker in any API response,
CLI output, or serve log. **17/17 live checks PASS**; the 7 related
existing suites pass **64/64** with no changes.

## Safety boundary (honoured throughout)

- The fake provider is a disposable `node:http` server on an ephemeral
  `127.0.0.1` port *inside the runner process*. It is **not** a paid
  provider and **never** contacts the internet: the tester reaches it
  only through validated loopback config (`discoveryOmniroutePort` +
  `gatewayBaseUrl` in the throwaway home's `config.json`).
  - Hosted provider ids (`openai`, `anthropic`, …) resolve to public
    URLs in `PROVIDER_BASE_URLS` and are deliberately **not** exercised:
    pointing the fake at them would require either a real call or a
    probe-rewrite seam. The loopback `omniroute` id and the gateway
    fall-through are the honest local equivalents — both run the
    identical `resolveTestEndpoint → probe → 401/403 → refusal` code.
- All live runs used fresh `DEVWEFT_HOME` dirs under
  `/tmp/opencode/provider-badcred-<pid>/`, removed on PASS. The runner
  strips inherited `DEVWEFT_HOME`/`XDG_*` and all `*_API_KEY`/`*_AUTH_TOKEN`
  from its env before spawning, and points `XDG_CONFIG_HOME` at an empty
  throwaway dir so OpenCode-config discovery finds no owner endpoints.
- Secrets are fake markers only (`sk-fakeBADCREDkey...z9Q1`; the fake's
  error bodies carry `FAKE-PROVIDER-BODY-MARKER-DO-NOT-ECHO`). No real
  credential was read, written or probed. The bearer is printed in this
  report only as `Bearer <fake-key>` / fingerprint `…z9Q1`.
- Owner roots verified untouched: `~/.config/devweft/api-token`
  (mtime 2026-12-10, 44 B) and `~/.local/share/devweft/livedata.json`
  (mtime 2026-12-11, 28 B) are byte-identical before/after (mtime+size).
  `secret-tool` is not installed on this host, so no OS keychain was
  touched. Preserved listeners `:4173` (pid 171391) and `:44851`
  (pid 381933) were still bound, unchanged, after the runs; every port
  used here was ephemeral.
- No OmniRoute/DSH change, no OA acceptance marking, no M10-06 touch.

## Skills applied

- **graphify** — invoked before reading any provider source:
  `graphify query "testConnection providers verify vault"` (BFS, 272
  nodes) and `graphify query "connection test verify provider baseUrl
  endpoint" --budget 4000` (220 nodes). Key nodes used:
  `createConnectionTester()` / `resolveTestEndpoint()` /
  `PROVIDER_BASE_URLS` (`discovery/test-connection.ts:135/99/37`),
  `createLoopbackHttpProbe()` (`discovery/detect.ts:549`),
  `runProvidersCommand()` (`cli/providers.ts:44`),
  `VaultService.applyCommand` verify branch (`vault/service.ts:180`),
  serve wiring `connectionTesterWith` + `testConnection` seam
  (`cli/serve.ts:1567/2875`). Every graph finding was then verified
  against the cited source line before use (ADR-037).

## What already existed (baseline, `6e4038d`)

| Cell | Existing coverage |
|---|---|
| 401 refusal, body/key leak, vault-key-wins (unit, fake server in-test) | `discovery/test-connection.test.ts` (8 tests) |
| `providers test` CLI exit codes / body shape (stub client) | `cli/providers.test.ts` |
| `POST /v1/providers/:id/test` route (stub seam) | `api/discovery-route.test.ts` |
| Vault `verify` records `lastVerifiedOk`; stub records unknown | `vault/service.test.ts`, `vault/leak-guard.test.ts` |
| Locked/wrong-passphrase verify refusal (503) | vault-failure-matrix pack, `api/vault-routes.test.ts` |

The gap was precisely the matrix REPORT's own words: no *live* run of
the real serve+CLI against a *real endpoint* returning auth failure —
only in-test fakes and stub seams.

## Live evidence — `run-provider-badcred.mjs`

Script: [`run-provider-badcred.mjs`](run-provider-badcred.mjs) — one
real `serve` lifecycle from a disposable `/tmp/opencode` home (Linux
encrypted-file vault fallback forced via a bogus `DBUS_SESSION_BUS_ADDRESS`;
this host has no `secret-tool`, so detection deterministically takes the
fallback branch), plus the in-process fake provider. The throwaway
home's `config.json` points `discoveryOmniroutePort` and
`gatewayBaseUrl` at the fake before serve starts.

```
PASS [setup] vault status backend=encrypted-file locked=false (expected encrypted-file/false)
PASS [setup] vault add status=201 id=set secret-echoed=false
PASS [setup] key listed fingerprint=…z9Q1 lastVerifiedOk=null (expected set/null) secret-echoed=false
PASS [A] verify HTTP=200 ok=false detail="The endpoint rejected the key (HTTP 401/403). Check the key and try again." lastVerifiedOk=false secret-echoed=false (expected 200/false/rejected/false/false)
PASS [A] fake received exactly one GET /v1/models with Bearer <fake-key>: hits=1 auth=Bearer <fake-key>
PASS [B] providers test (no key) HTTP=200 ok=false detail="…rejected the key…" secret-echoed=false (expected 200/false/rejected/false)
PASS [B] fake received one hit with NO Authorization header: hits=1 auth=undefined
PASS [C] gateway fall-through HTTP=200 ok=false detail="…rejected the key…" secret-echoed=false (expected 200/false/rejected/false)
PASS [C] fake (as gatewayBaseUrl) received one GET /v1/models: hits=1 url=/v1/models
PASS [D] cli providers test exit=1 ok=false detail="…rejected the key…" secret-echoed=false (expected 1/false/rejected/false)
PASS [D] fake received one hit, no Authorization (CLI carries no key): hits=1 auth=undefined
PASS [E] cli key verify exit=0 out="  verify: failed — …rejected the key…" secret-echoed=false (expected 0/failed/false)
PASS [E] fake received the vault secret as Bearer exactly once: hits=1 auth=Bearer <fake-key>
PASS [F] control 200 HTTP=200 ok=true detail="Connected to omniroute; 1 model listed." secret-echoed=false (expected 200/true/1-model/false)
PASS [F] fake received exactly one control hit: hits=1
PASS [F] serve stdout/stderr secret-echoed=false (expected false)
PASS [G] owner roots identical before/after: true …
PROVIDER-BADCRED RESULT: PASS (all checks behaved as expected; throwaway homes … removed)
```

Case map: **setup** vault backend/add/list (fingerprint only, no echo) ·
**A** vault `verify` vs 401 — real vault secret sent once as Bearer,
refusal recorded (`lastVerifiedOk=false`), nothing echoed ·
**B** `providers test` with no key vs 401 — refusal, *no* Authorization
header sent · **C** unknown provider id falls through to the configured
loopback `gatewayBaseUrl` vs 403 — same refusal (this is also the cell
that proves `isValidGatewayBaseUrl` loopback validation gates the path) ·
**D** CLI `providers test --json` — exit 1, JSON `ok:false`, no echo ·
**E** CLI `key verify` — exit 0, `verify: failed — …`, secret travelled
only to the fake · **F** 200 control — `ok:true`, 1 model, body still
discarded, serve log clean · **G** owner roots byte-identical.

Runner pitfalls found & fixed during the exercise (kept in the script as
guardrails): the CLI helper **must be async** — a synchronous spawn
blocks the runner's event loop, starving the in-process fake so the
serve's connection test times out after 10 s (first runs showed this as
CLI exit 4 `request timed out`; it is a runner deadlock, not a product
defect — verified by the manual serve+CLI run, which answered in
~250 ms). `livedata.json` is deleted on graceful shutdown
(`removeOwnedDiscoveryFiles`), so a dead serve looks exactly like a
missing controller. `DEVWEFT_HOME` maps config→`<home>/config`,
data→`<home>/data` (`platform/roots.ts`); API calls need an explicit
loopback `Host` header (admission).

## Automated evidence

```
node --test packages/devweft/src/discovery/test-connection.test.ts \
           packages/devweft/src/cli/providers.test.ts \
           packages/devweft/src/api/discovery-route.test.ts \
           packages/devweft/src/cli/keys.test.ts \
           packages/devweft/src/vault/service.test.ts \
           packages/devweft/src/vault/leak-guard.test.ts \
           packages/devweft/src/api/vault-routes.test.ts
→ tests 64 · pass 64 · fail 0 · skipped 0
```

No test was added or modified by this task: the live matrix above covers
the seam the unit suites cannot (real serve process + real CLI process +
real loopback HTTP fake), and the unit suites already pin the 401/403
detail, the vault-key-wins rule, and the no-echo property at the tester
port. Adding a duplicate unit test would not strengthen the claim.
`npm run typecheck` / `npm run lint` could not execute in this worktree
(`typescript`/`oxlint` absent from the linked `node_modules`) — reported
as skipped, not passes; the architect's integration gate should run them.

## Failure-matrix summary (provider half of MATRIX row 6)

| Failure | Tester port | Service (`verify`) | HTTP | Live serve+CLI+fake |
|---|---|---|---|---|
| Provider 401 (bad key) | refuse, no leak ✓ | records `lastVerifiedOk=false` ✓ | 200 `ok:false` ✓ | A ✓ D ✓ |
| Provider 403 (gateway) | refuse ✓ | — | 200 `ok:false` ✓ | C ✓ |
| No key at all | sends no Authorization ✓ | — | refusal ✓ | B ✓ D ✓ |
| 2xx malformed/empty body | refuse, body discarded ✓ | — | — | (unit) |
| Unreachable / timeout | `latencyMs:null` ✓ | — | — | (unit) |
| Unknown provider, no gateway | no call ✓ | — | — | (unit) |
| Secret echo anywhere | never ✓ | never ✓ | never ✓ | A–G: API, CLI, serve log ✓ |

## Remaining unknowns (honest limits)

- **Hosted-provider bad-credential cells** (real `api.openai.com` etc.)
  remain unexercised — by design: the task forbids paid/external calls.
  The 401/403 → refusal mapping is provider-agnostic
  (`test-connection.ts:181`); the hosted cells would only re-prove the
  same branch against a different base URL. Closing them needs an
  owner-approved disposable real key, not a fake.
- **Env-key bearer cell over the live path**: `omniroute` has no
  `PROVIDER_ENV_VARS` mapping, so the env-bearer path is pinned at the
  tester port (`test-connection.test.ts` 401/vault-wins tests) but not
  via live serve. The vault-bearer path (A/E) *is* live-proven.
- **Provider outage** (connection refused / timeout) against a live
  serve is unit-pinned only; a live refused-port run is trivially
  reproducible with this runner (close the fake first) but adds no new
  branch — left for the architect to commission if wanted.
- macOS Keychain / Windows DPAPI provider-verify cells remain CI-only
  (`sandbox-os` job); this host is Linux with no `secret-tool`.
- `typecheck`/`lint` could not execute in this worktree (binaries
  absent); the architect's integration gate should run them.

## Files in this pack

- `REPORT.md` — this report.
- `run-provider-badcred.mjs` — reproducible live exercise (disposable
  homes only; exits 0 on PASS). Run:
  `~/.nvm/versions/node/v24.21.0/bin/node docs/research/evidence/provider-badcred-2026-12-13/run-provider-badcred.mjs`

No existing files were modified.
