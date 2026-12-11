# Tasks: M9-02 key vault (GitHub #84)

## 1. Specification

- [x] 1.1 Create change `m9-02-key-vault`: `proposal.md`, `design.md`
  (threat model), delta specs for `key-vault` (new), `provider-eligibility`
  and `task-lifecycle`; verify with `openspec validate m9-02-key-vault --strict`

## 2. Vault port and backends (TDD)

- [x] 2.1 Failing-first: backend argv/stdin contracts (Linux `secret-tool`,
  macOS `security`, Windows DPAPI PowerShell, encrypted-file round trip +
  wrong-passphrase refusal) with an injected command runner in
  `vault/vault.test.ts`; real `secret-tool` test skips with reason when absent
- [x] 2.2 `SecretStore` port + four backends in `vault/` (absolute paths,
  argv arrays, secret only on stdin, detection reported in status)

## 3. Metadata migration and vault service (TDD)

- [x] 3.1 Failing-first: migration 14 `vault_keys` metadata (fingerprint =
  last 4 only) + store CRUD in `store/store.test.ts` (schema version via
  `LATEST_SCHEMA_VERSION`, never pinned)
- [x] 3.2 Vault service in `vault/service.ts`: add/list/remove/verify
  (injected `testConnection` seam, stub `{ ok: null }` until M9-03),
  rotate, set-reminder, encrypted export/import; secrets never returned

## 4. API routes (TDD)

- [x] 4.1 Failing-first: vault routes in `api/api.test.ts` — scopes, refusal
  before write, no response/error/event ever echoes a secret, redactor
  registration of accepted secrets
- [x] 4.2 Route table + read routes in `api/api.ts`; write delegation and
  human-principal gate in `cli/serve.ts` `ServeHandler`

## 5. Leak guard (TDD)

- [x] 5.1 Failing-first: `completeTask` refusal (`secret-detected`, file +
  line only) on exact vault secret and on `sk-`/`AIza`/`ghp_`/`xox`
  patterns, clean diff passes, in `vault/leak-guard.test.ts` +
  controller tests; MCP `task_complete` surfaces the refusal
- [x] 5.2 Leak guard in `vault/leak-guard.ts`, hooked into `completeTask`
  via injected `ControllerOptions.leakGuard` (absent ⇒ unchanged)

## 6. CLI (TDD)

- [x] 6.1 Failing-first: `devweft key add|list|verify|rotate|remove|export|import`
  in `cli/keys.test.ts` — secret from prompt/stdin never argv, loopback
  client only, controller-down exit 4
- [x] 6.2 `cli/keys.ts` + registration in `cli/index.ts` (hidden prompt via
  `CliIo.promptSecret`)

## 7. Gates

- [x] 7.1 `npx tsc --noEmit -p .` — 0 errors
- [x] 7.2 `npm run check` green (also with `CI=true`)
- [x] 7.3 `openspec validate m9-02-key-vault --strict` green
- [x] 7.4 Lead architect reviews, archives and updates status
