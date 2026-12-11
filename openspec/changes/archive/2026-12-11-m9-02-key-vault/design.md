# Design: M9-02 key vault (GitHub #84)

Traceability: PRD DW-006, DW-023; ADR-017, ADR-018, ADR-020, ADR-021
(amended by ADR-041 decision 2), ADR-033. Ports: `SecretStore` (new,
`packages/devweft/src/vault/`), `Store` (migration 14), loopback API
(`api/`), `Controller` (`completeTask` leak guard), CLI (`cli/keys.ts`).

## Problem

ADR-021 left the keychain access method open and DevWeft had nowhere safe
to keep API keys (ADR-041 context). A user must never lose a key to a file
copy, and must never leak one through the database, the API, the CLI argv,
the logs, or a task branch.

## Decisions

### D1. A SecretStore port with four backends; metadata stays in the store

`packages/devweft/src/vault/` defines the port and the backends. The
running controller (`devweft serve`) is the only store writer (ADR-017);
the vault service runs controller-side and holds the `SecretStore` plus
metadata rows in a new `vault_keys` table (migration 14). The secret value
itself never enters SQLite.

Backends (all invoked as argv arrays at absolute paths, secret only on
stdin, never argv/env/logged):

- **Linux** `secret-tool` (libsecret / Secret Service): `store` with
  attributes `service=devweft`, `key=<id>`; `lookup`; `clear`. The binary
  is resolved once at startup to an absolute path (`/usr/bin/secret-tool`
  preferred, else PATH lookup); unresolved ⇒ fall through to encrypted-file.
- **macOS** `/usr/bin/security`: `add-generic-password -U -s devweft -a <id>`
  with the secret on stdin; `find-generic-password -w`; `delete-generic-password`.
- **Windows** DPAPI via `powershell.exe` at the absolute System32 path
  (`ConvertFrom-SecureString` into an owner-only file per key under the data
  root; `ConvertTo-SecureString` to read). The PowerShell script reads the
  secret from stdin only; the key id and file path are argv.
- **Fallback** encrypted file: AES-256-GCM, key scrypt-derived from a user
  passphrase, owner-only file mode, with a clear warning in the status
  detail. The passphrase comes from the `DEVWEFT_VAULT_PASSPHRASE`
  environment variable at serve start (never argv); absent ⇒ the backend
  reports `unavailable` rather than storing anything weakly.

Detection runs once when the service is constructed and again when a
backend operation fails at runtime (then the status reports
`unavailable` with the reason). `GET /v1/vault/status` returns
`{ backend, detail, locked }`; `locked` is true only for the encrypted-file
fallback without a usable passphrase.

### D2. Metadata shape and fingerprint

`vault_keys` columns per `VaultKey` in `UX-API-CONTRACTS.md`: `id`,
`provider`, `label`, `account`, `fingerprint` (last 4 characters only,
e.g. `…a9F2`), `created_at`, `last_used_at`, `last_verified_at`,
`last_verified_ok`, `expires_at`, `remind_at`, `used_by_json`. Times are
ISO-8601 text (STRICT tables, matching migration 4 practice). `usedBy`
stores `[]` until roles/recipes land.

### D3. Routes, admission and the human-principal gate

Routes land in `api.ts` `ROUTES` exactly as the contract: `GET
/v1/vault/status` and `GET /v1/vault/keys` are read-scope and store-backed;
`POST /v1/vault/keys`, `POST /v1/vault/keys/:id/commands`, `DELETE
/v1/vault/keys/:id`, `POST /v1/vault/export`, `POST /v1/vault/import` are
local-scope. Write routes delegate through the injected handler (the api
module never imports the controller); `ServeHandler` carries the vault
service and gates every mutation with `requireHumanPrincipal` on the
admitted Principal before any write (existing ADR-017/018 pattern). The
api layer registers every accepted secret with the shared redactor
(ADR-033) so no error, event or log line can echo it; request bodies are
never logged by the api module.

### D4. Connection-test seam (M9-03)

The vault service verifies through an injected
`testConnection(provider, secret)` port. Until M9-03 the default stub
returns `{ ok: null, detail: 'connection test not available yet', latencyMs:
null, checkedAt }` and **stores the outcome as unknown, not as failure**:
`lastVerifiedOk` stays `null`, `lastVerifiedAt` is stamped. No network call
is made by this change.

### D5. Export/import bundle

Export builds a JSON bundle of `{ metadata, secrets[] }`, encrypts it with
AES-256-GCM under a key derived from the supplied passphrase (scrypt), and
returns base64. Import decrypts (wrong passphrase ⇒ refusal, nothing
changed), then skips ids that already exist (`skipped`) and imports the
rest (`imported`). Imported metadata keeps its original id/provider/label;
the fingerprint is recomputed from the imported secret.

### D6. Leak guard before awaiting-review

`ControllerOptions` gains an injected `leakGuard` seam and a checkout
locator. Inside `completeTask` (the single `running → awaiting-review`
chokepoint), before the transition transaction commits, the guard scans the
task branch diff (`git diff <baseRef>...HEAD` in the task checkout, run by
the injected runner in the checkout directory) for:

- exact vault secrets (read from the SecretStore by the guard through its
  injected secret list — the controller never holds secret values itself;
  the checker receives `{ secrets: string[] }` resolved serve-side), and
- known patterns: `sk-…` (OpenAI-style), `AIza…` (Google), `ghp_…`
  (GitHub), `xox…` (Slack) — the same shapes the shared redactor covers,
  plus the Google shape.

A hit refuses the transition inside the same transaction: a
`transition-refused` event with reason `secret-detected` and a payload
naming only the file and line (never the secret), and `completeTask`
throws `IllegalTransitionError`. The task stays `running`. The MCP
`task_complete` path surfaces the refusal as a tool error; the worker
removes the secret and retries. No checkout / no git / unreadable diff ⇒
the guard reports nothing detectable (the scan is skipped, never a false
positive). The guard is absent ⇒ behaviour unchanged (existing tests).

## Platform differences

- Linux: `secret-tool` when resolvable; else the encrypted-file fallback.
- macOS: `/usr/bin/security` by absolute path.
- Windows: `powershell.exe` at the System32 absolute path; per-key
  owner-only files under the data root.
- All other platforms: encrypted-file fallback when a passphrase is set,
  else `unavailable`.

## Threat model

- **Who can call the routes.** Loopback only (127.0.0.1, ADR-018): the
  bearer token gates reads; `local` scope plus the server-side
  human-principal check gates mutations. Remote principals never carry
  `local`, so a paired remote session can read status/list (metadata only)
  but never add, rotate, remove, export or import.
- **Process-listing exposure.** Secrets are never passed as argv: Linux
  and macOS backends read the secret from stdin; the Windows script reads
  stdin only for the secret value. `ps` therefore shows only ids and file
  paths. The fallback passphrase travels via the serve process environment
  (visible only to root / the same user via `/proc/<pid>/environ` on Linux,
  which needs ptrace scope) — never argv.
- **Crash dumps.** Secrets are held in JS strings for the shortest time
  (the request handler) and are not written to disk outside the backend.
  A core dump of the controller could still contain them; this is the same
  exposure class as the bearer token and is documented, not solved.
- **Backups.** The store holds metadata only (operator backups are safe).
  An exported bundle is passphrase-encrypted (AES-256-GCM + scrypt) and is
  the user's responsibility from the moment it leaves the CLI (`--out`
  file mode 0600). The encrypted-file fallback passphrase is the user's;
  losing it loses the fallback keys — the status detail says so.

## No new dependency

All cryptography is `node:crypto` (AES-256-GCM, scrypt, randomBytes).
No ADR conflict: ADR-041 decision 2 already settled the keychain method.

## Architect review (2026-12-11)

One worker correction round, then architect fixes found on real operating systems. Linux, on the owner's machine without secret-tool: the vault refuses to store anything until a passphrase is set and says how; with `DEVWEFT_VAULT_PASSPHRASE` it stores an AES-256-GCM file (mode 600), shows only the last four characters, verifies, and removes cleanly, and neither the secret nor the passphrase appears in any output, controller log or data-root file. Integration: merged docs/foundation (conflicts with M9-03 discovery and M9-04 roles resolved by keeping all sides); `key verify` now runs the M9-03 connection tester with only that key's secret (real run: the owner's loopback OmniRoute answered 401 to a fake key, reported as rejected); `key --help` added to per-command help and its test. Real Windows CI exposed three DPAPI defects, all fixed: `ConvertTo-SecureString` cannot autoload when Node inherits a PowerShell 7 module path, so the backend uses .NET `ProtectedData` (CurrentUser) with base64 on stdin and stdout; the directory ACL recipe was re-applied to the key file, where `(OI)(CI)` grants are dropped and the file is left with no ACEs, so the file now verifies its inherited owner-only ACL (deleting the file and failing on mismatch); and errors now carry PowerShell's first stderr line with the secret redacted (tested). Draft PR #90 (CI only): typecheck, check, sea, sandbox-os macOS (temporary keychain via `security`) and Windows (real DPAPI round trip) all pass. Local: `tsc` 0; lint 0; `npm run check` (CI=true) 1792 pass / 0 fail; `openspec validate --strict` valid.
