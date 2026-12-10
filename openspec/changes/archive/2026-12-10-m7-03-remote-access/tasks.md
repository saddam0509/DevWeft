# Tasks: M7-03 remote access

## 1. Store (migration 11)

- [x] Add `pairing_codes` + `remote_sessions` tables (migration only) and port methods (`addPairingCode`, `consumePairingCode`, `addRemoteSession`, `getRemoteSession`, `listRemoteSessions`, `deleteRemoteSession`, `deleteAllRemoteSessions`) in `packages/devweft/src/store/`; verified by `packages/devweft/src/store/remote-sessions.test.ts` (hashed store/find, single-use consume, expiry fields, 64-char hex validation; never pins a schema version — uses `LATEST_SCHEMA_VERSION`)

## 2. Admission (`admit()` extension)

- [x] Extend `admit()` in `packages/devweft/src/api/admit.ts` (+ types): remote-Host classification, https-Origin rule for remote mutations, bearer-on-remote-Host refusal, `__Host-dw_remote` cookie → `remote` principal (`read`+`approve`, `local` stripped), remote cookie ignored on loopback Hosts; verified by mutation-style negative tests in `packages/devweft/src/api/admit.test.ts` (unlisted host, bearer via remote host, remote mutation without/with http Origin, remote on `local` route, expired/revoked session — each handler asserts no state change)

## 3. API routes + SSE revocation

- [x] Add pairing issue/redeem/revoke/status routes and SSE stream closing on revoke in `packages/devweft/src/api/api.ts` (+ `ApiServerOptions.remoteAccess`); verified by `packages/devweft/src/api/remote-access.test.ts` (issue→redeem→cookie attrs, single-use, 5-min expiry, 12 h expiry, restart-survival, revoke closes stream, revoke-all, events written, bearer refused remotely, SSH same-port forward admitted, listener loopback-only)

## 4. Serve + CLI + doctor

- [x] Wire `--remote-host` / `DEVWEFT_REMOTE_HOSTS` through `cli/serve.ts` into `createApiServer`; add `devweft remote-access pair|status|revoke` (`cli/remote-access.ts`, loopback client only) and dispatch in `cli/index.ts`; verified by `packages/devweft/src/cli/remote-access.test.ts` and serve-options parsing
- [x] `doctor` shows remote mode, allowed hosts and active sessions (env/flag + controller API when reachable, honestly off otherwise) in `cli/doctor.ts`; verified by doctor tests (on/off scenarios)
- [x] Config-file rejection stays green: `remote.allowedHosts`/`pairing` keys in a file report `forbidden-key` (existing `validate.test.ts` + new `remote`-named case in `packages/devweft/src/config/` tests)

## 5. Operations doc

- [x] Write `docs/operations/REMOTE-ACCESS.md` (owner SSH same-port forward and private mesh VPN + restricted HTTPS proxy setup; DevWeft configures neither); verified by its presence and links to ADR-027

## 6. Validation

- [x] `openspec validate m7-03-remote-access --strict` passes
- [x] `npm run check` passes (boundaries + full test suite)
- [x] Lead architect reviews, archives and updates status
