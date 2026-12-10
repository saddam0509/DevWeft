# Proposal: M7-03 remote access (opt-in, paired, scoped)

## Why

DW-019 (ADR-027): a headless controller should be reachable from a phone or
another machine **only** through a private transport the owner already trusts
(SSH same-port forward, or private mesh VPN + restricted HTTPS proxy), with
locally issued pairing codes, hashed expiring sessions and read/approve-only
scopes. The listener stays on `127.0.0.1`; DevWeft bundles no VPN, tunnel or
proxy. The living `remote-access` spec and the ADR-027 gate
(`docs/research/evidence/remote_gate.mjs`) define the behaviour; the single
`admit()` gate in `packages/devweft/src/api/` is extended, never duplicated.

## What Changes

- `admit()` learns remote mode: exact host allowlist (per `serve` invocation,
  **not** config files — ADR-031), `https://` Origin required for remote
  mutations, bearer token never accepted on a remote Host, `local`-scope
  routes refused for remote principals (`insufficient-scope`).
- Pairing: local-only issuance (`POST /v1/remote/pairing`, `local` scope) of
  single-use codes expiring after 5 minutes, stored hashed; redemption on an
  allowed host (`POST /v1/remote/pair`) sets a `__Host-` `Secure` `HttpOnly`
  `SameSite=Strict` cookie and stores a hashed `remote_sessions` row expiring
  after 12 h (new store migration; `LATEST_SCHEMA_VERSION` derived).
- Revocation (`remote-access revoke` / `--all`, local scope) deletes sessions
  and closes their live SSE streams immediately; creation, use-sensitive
  actions and revocation are written as `events` rows.
- `devweft remote-access` CLI (`pair`, `status`, `revoke`) as a loopback
  client only; `doctor` and `GET /v1/remote/access` show remote mode, the
  allowed hosts and active remote sessions.
- New `docs/operations/REMOTE-ACCESS.md` documenting the owner's own SSH/VPN
  setup that DevWeft never configures.

## Capabilities

### New Capabilities

- (none — `remote-access` already exists as a living spec)

### Modified Capabilities

- `remote-access`: allowlist source clarified as serve-time (flag/env), never a
  config file; statuses (403 unlisted host, 401 expired/reused) pinned to the
  `admit()` contract; remote events and doctor display specified testably.
- `client-api`: `admit()` Host/Origin/credential order extended for remote
  mode (existing scenarios kept word for word); bearer-token and local-scope
  requirements gain the remote-Host carve-outs.

## Impact

- Affected code: `packages/devweft/src/api/**` (admission, routes, SSE),
  `packages/devweft/src/store/**` (migration only), `packages/devweft/src/cli/index.ts`,
  `cli/serve.ts`, new `cli/remote-access.ts` + tests, `cli/doctor.ts` output,
  `docs/operations/REMOTE-ACCESS.md`, this change. No new dependency; Node 24
  built-ins only.
- Out of scope: bundling/operating any VPN, tunnel or proxy; listening on any
  non-loopback address; wider per-device remote scopes; remote terminal input.
- Owner approval required: **none** — no new dependency, ADR change, spend,
  install or GitHub setting. Application development was authorised
  (ADR-038); ADR-027 and DW-019 pre-approve this design.

## Traceability

- PRD: DW-019 (remote access), DW-022 (security), DW-024 (audit/events),
  DW-003 (client contract).
- ADRs: ADR-027 (remote access), ADR-018 (admission), ADR-017 (single writer,
  store/events), ADR-031 (config files reject remote/pairing keys).
- GitHub issue: #63.
- EXECUTION.md scenarios: none (no EXECUTION.md in this repository checkout;
  scenario coverage is the living `remote-access` spec, asserted by tests here).
