# Design: Provider accounts storage and CLI (M2-03)

## Context and contracts consumed

- Living `provider-accounts` (ADR-021) owns `accounts` + `limit_pauses`; living `provider-eligibility` owns the `Account { signedIn, pausedUntil }` join consumed by `eligible()` (models module, unchanged here).
- Store port (ADR-017): forward-only migrations in `schema_version`; new tables arrive as migration version **5**. Version 4 belongs to M2-01 (catalogue). This change ships a no-op v4 placeholder so the chain stays contiguous in this worktree; integration replaces it with M2-01's SQL. The placeholder is marked in code and in the proposal Impact.
- Admission (ADR-018): `Principal { kind: 'cli'|'ui'|'remote', id, scopes }`, `local` covers every scope. The accounts CLI boundary reuses that shape; no new auth concept.
- ADR-015 as amended by ADR-038: gateway stays optional behind its port — no gateway code in this change. ADR-035: no telemetry, no outbound destinations registered.

## Decisions

### D1. Tables (migration 5)

```sql
CREATE TABLE accounts (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  signed_in INTEGER NOT NULL DEFAULT 0 CHECK (signed_in IN (0, 1)),
  signed_in_at INTEGER
) STRICT;
CREATE INDEX accounts_provider_idx ON accounts(provider);
CREATE TABLE limit_pauses (
  account_id TEXT PRIMARY KEY REFERENCES accounts(id),
  paused_until INTEGER NOT NULL,
  reset_source TEXT NOT NULL
) STRICT;
```

- Timestamps are epoch-ms integers, matching every other store table. `signed_in` is 0/1 (SQLite has no boolean); the port exposes `boolean`.
- No `pausedUntil` column in `accounts` (single-store rule); no credential columns anywhere (identity reference + sign-in state only, ADR-021).
- No `project_settings` table: policy storage is not in this task's files; the human-only policy requirement stays owned by its existing surfaces (config module, admission).

### D2. Store accessors (Store port additions)

- `upsertAccount({ id, provider })` — insert-or-update identity reference; never touches sign-in state or pauses. Throws `StoreError` on blank id/provider (human-readable, no secrets).
- `getAccount(id)`, `listAccounts(provider?)` — identity + sign-in state only.
- `setSignedIn(id, signedIn, at)` — sets flag + timestamp (null timestamp on sign-out). Throws when the account does not exist.
- `setLimitPause({ accountId, pausedUntil, resetSource })` — upserts the single pause row; throws when the account does not exist (FK) or `resetSource` is blank.
- `getLimitPause(accountId)`, `clearLimitPause(accountId)` — read/delete; clear reports whether a row existed.

All writes run through the existing transaction helper and join a caller transaction when one is open, like the review writers.

### D3. Accounts module (`src/accounts/`)

Pure domain layer over the Store port; no I/O of its own beyond the store, no network, no credential handling.

- `addAccount(store, { id, provider })` — validates non-blank id/provider (trimmed), refuses duplicates with `AccountsError`, starts signed-out.
- `recordSignIn(store, id, at)` / `recordSignOut(store, id)` — signed-in timestamp set/cleared; unknown id throws.
- `recordLimitPause(store, id, pausedUntil, resetSource)` — `resetSource` must be non-blank; the pause is recorded as stated (official store / documented endpoint per ADR-021) — DevWeft never probes a provider to discover it.
- `clearLimitPause(store, id)`, `accountStatus(store, id)` — status = `{ id, provider, signedIn, signedInAt, pausedUntil, resetSource }` read from the two tables.
- `accountStateFor(store, id)` — the eligibility join: `{ id, signedIn, pausedUntil? }` or `null` when no account exists (absent account produces no account reason, per `provider-eligibility`). `pausedUntil` comes only from `limit_pauses`.
- `requireHumanPrincipal(principal)` — the boundary gate: throws `AccountsError` unless `kind` is `cli`/`ui` and scopes include `local`... `remote` principals never receive `local` (admission strips it), so the scope check alone excludes them; the kind check is defence in depth.

Errors: one `AccountsError` type with stable messages; the CLI maps it to exit 1 with the message sanitised.

### D4. CLI (`devweft account …`, ADR-020)

Loopback client only (ADR-017 single writer; architect correction): the
running controller (`devweft serve`) owns the store and applies
migrations; the CLI never opens the store. Account routes sit on the
existing API server — `GET /v1/accounts` and `GET /v1/accounts/:id`
(read scope, served from the store like task reads) and
`POST /v1/accounts`, `POST /v1/accounts/:id/commands` (local scope,
delegated to `ServeHandler`, which passes every mutation through
`requireHumanPrincipal` with the admitted `Principal` before any write).
With no controller running the CLI fails with the standard "controller
unreachable" outcome (exit 4). Commands:

| Command | Flags | Effect |
|---|---|---|
| `account add --id <id> --provider <p>` | both required | create account, signed-out |
| `account status --id <id>` | `--id` required | print provider, signedIn, signed-in-at, pause (if any) |
| `account list [--provider <p>]` | optional filter | one line per account |
| `account sign-in --id <id>` | `--id` required | record native sign-in (DevWeft does not sign in) |
| `account sign-out --id <id>` | `--id` required | record sign-out, clears timestamp |
| `account pause --id <id> --until <epoch-ms\|ISO> --source <text>` | both required | record `limit_pauses` row |
| `account clear-pause --id <id>` | `--id` required | delete the pause row |

- Human principal: server-side. Admission mints `{ kind: 'cli', scopes: ['local'] }`
  for the bearer-token caller; `ServeHandler.handleAccountCommand` runs
  `requireHumanPrincipal` on the admitted Principal before every write, and
  the routes declare `local` scope so admission itself refuses
  non-local principals first. The CLI carries no principal at all.
- `--json` emits one object per line via the existing render helpers; all printed fields pass through `sanitize`.
- Unknown flags (including anything credential-shaped such as `--token`/`--api-key`) are usage errors (exit 2): the command surface cannot accept secrets by construction.
- Exit codes follow the CLI table: 0 ok, 1 failure (unknown account, duplicate, refused principal), 2 usage.

### D5. Open questions from the archived design, settled or left open

1. **Keychain access method** (archived Q1) — **out of scope by task**: API-key storage and the keychain method remain an open owner decision. This change stores no secrets and needs no `SecretStore` adapter. Recorded, not settled.
2. **Windows/macOS coverage** (archived Q3) — the store is `node:sqlite` on all platforms (ADR-017/023); account tables and the CLI are platform-neutral (no path or mode assumptions beyond the existing store file handling). No platform-specific code.
3. **Budget amounts / ceilings** (archived Q4) — outside `eligible()` (scheduler-owned); untouched here.
4. **Merit ranking** (archived Q5) — M2-04; untouched.

### D6. Migration numbering across parallel M2 tasks

M2-01 owns v4 (catalogue), M2-03 owns v5 (accounts), M2-06 owns v6 (leadership). To keep this worktree self-consistent (`npm run check` green standalone), v4 ships as a marked no-op here; the architect replaces it with M2-01's SQL at integration and bumps the v3 pins in `ui-sessions.test.ts` / `interruption.test.ts`. Databases created by this worktree alone are disposable (M2 not shipped).

### D7. Delta placement (archive note)

`openspec validate` reports (INFO) that the human-principal requirement in the `provider-accounts` delta is `MODIFIED` but does not exist in the living spec, so archive would refuse it as-is. The task explicitly requires policy enforcement at the CLI/API boundary with the admission `Principal`, which the living spec states only for spend/consent/lists. At archive time the architect converts that one block to `ADDED` (requirement text and scenarios unchanged); the three carried-over blocks stay `MODIFIED` with scenarios copied verbatim.

## Security notes (ADR-021, ADR-035)

- No credentials are accepted, read, stored, logged or printed anywhere in the new code; tests assert the accounts/limit_pauses tables hold no secret-shaped values and the CLI refuses credential flags.
- All SQL is parameterised (existing store style); ids/providers are trimmed and length-checked at the module boundary.
- No network calls, no telemetry, no outbound destination registration.
