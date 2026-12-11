# Proposal: M9-02 key vault (GitHub #84)

## Why

Settling ADR-021's open keychain access method (ADR-041 decision 2): secrets
are stored through the operating system's own tools and only metadata lives
in the DevWeft database, so a stored key can never be lost to a file copy or
leaked through the store, the API, the CLI or a task branch.

## What Changes

- **Key vault port** (`packages/devweft/src/vault/`, ADR-041 decision 2): a
  `SecretStore` port with Linux `secret-tool`, macOS `/usr/bin/security`,
  Windows DPAPI via `powershell.exe`, and an AES-256-GCM encrypted-file
  fallback (scrypt-derived key, owner-only, clearly warned). Backend
  operations use absolute paths, argv arrays and secret only on stdin —
  never argv, never the environment of another process, never logged.
- **Metadata migration** (store, ADR-017): a `vault_keys` metadata table per
  `UX-API-CONTRACTS.md` `VaultKey` (fingerprint = last 4 characters only).
- **Vault routes** on the loopback API (ADR-018) exactly as the UX API
  contract: status and list are read-scope; add, commands (verify/rotate/
  set-reminder), remove, export and import are local-scope and pass the
  server-side human-principal check. Secrets are accepted only in POST
  bodies and are never returned or echoed; secret-carrying bodies are
  excluded from logging. Detection is reported in `GET /v1/vault/status`.
- **Connection-test seam**: verify goes through an injected
  `testConnection(provider, secret)`; until M9-03 a stub returns
  `{ ok: null, detail: 'connection test not available yet' }`.
- **CLI** (ADR-020): `devweft key add|list|verify|rotate|remove|export|import`
  through `LoopbackClient` only (ADR-017 single writer). The secret comes
  from a hidden prompt or stdin, never argv.
- **Leak guard** (task-lifecycle): before `running → awaiting-review` the
  task branch diff is scanned for exact vault secrets and known patterns;
  a hit refuses the transition with reason `secret-detected`, naming file
  and line, never the secret.

## Out of Scope

- A live provider connection test call (M9-03 keeps the seam).
- Injecting vault secrets into worker sandboxes (M9-03 wiring).
- `usedBy` role/recipe wiring (roles land later; the column stores `[]`).
- Removing secrets from a completed task branch (later remediation task).

## Capabilities

### New Capabilities

- `key-vault`: OS-backed secret storage, metadata, export/import, vault
  routes and CLI, with secrets never returned, logged or leaked.

### Modified Capabilities

- `provider-eligibility`: settles the keychain access method (ADR-021
  amended by ADR-041 decision 2) — OS tools with argv-only invocation and
  an encrypted-file fallback, detected and reported.
- `task-lifecycle`: `secret-detected` refusal of `running → awaiting-review`
  when the branch diff carries a vault secret or a known key pattern.

## Traceability

- PRD: DW-006, DW-023.
- ADR: ADR-017, ADR-018, ADR-020, ADR-021 (amended), ADR-033, ADR-041
  (decision 2).
- GitHub issue: #84.
- EXECUTION.md scenarios: none affected (no change to the minimum
  end-to-end acceptance scenarios); leak-guard refusal is the new failure
  state for `running → awaiting-review`.

## Owner approval

None required: no new dependency (`node:crypto` only), no ADR amendment
(ADR-041 already settled the keychain method), no spend or settings change.
