# Design

## Context

See proposal.md for motivation. This design owns only the remote-mode
extension of the single `admit()` gate (ADR-018/ADR-027): how remote Hosts are
classified, how pairing codes and remote sessions are stored, and how the
existing write/read routes behave for a `remote` principal. Feature endpoints
stay owned by their capabilities.

Constraints: loopback listener only (ADR-018); one admission function, never a
second (ADR-017 single writer: only `devweft serve` opens the store; CLI
commands are loopback clients); no remote/pairing keys in config files
(ADR-031 — `validate.ts` `FORBIDDEN_RE` already rejects them as
`forbidden-key`); `events` table id is the SSE id (ADR-017); one shared
redactor before anything is sent to a client (ADR-033). Platform differences
(ADR-023): none for admission itself; the owner-only token file relies on OS
file permissions, unchanged.

## Goals / Non-Goals

**Goals:**

- One `admit()` with deterministic status+code for every remote refusal
  (unlisted host 403, bearer-on-remote-host refused, missing/https Origin 403,
  expired/reused pairing or session 401, `local`-scope route 403).
- Hashed, single-use, 5-minute pairing codes; hashed, 12 h remote sessions;
  revocation closes live SSE streams at once.
- Remote creation / use-sensitive actions / revocation recorded as events;
  `doctor` and `GET /v1/remote/access` show mode, allowed hosts, sessions.

**Non-Goals:**

- Any non-loopback listener, bundled tunnel/VPN/proxy, or DevWeft-side SSH/VPN
  configuration. Wider per-device remote scopes (later decision, ADR-027).
- Remote access to config files: the allowlist is serve-time only.

## Decisions

1. **Allowlist source: serve-time flag/env, never a file.** `serve` accepts
   `--remote-host <host>` (repeatable/comma-separated) and env
   `DEVWEFT_REMOTE_HOSTS`; `createApiServer` receives `remoteAccess:
   { allowedHosts }`. Rationale: ADR-031 forbids remote keys in config files
   and the schema already rejects them (`forbidden-key`), so a file key would
   contradict the living spec ("No remote settings in files"). The living
   spec's `remote.allowedHosts` name denotes the logical setting; the delta
   clarifies the source. Alternative (declared config key, user-only trust)
   rejected: it would need an ADR-031 amendment the task does not authorise.
2. **Host classification in `admit()`.** New `AdmitInput` fields:
   `remoteHosts: ReadonlySet<string>` (exact Host values) and
   `hasRemoteSession(idHash, now): boolean`-style resolver supplied by
   `api.ts` from the store (hashing stays in `api.ts`, as with UI sessions).
   Loopback authorities keep the existing 421 `bad-host` path. A Host in
   `remoteHosts` (non-empty allowlist only) takes the remote path; any other
   non-loopback Host (including a remote-looking Host while mode is off) is
   refused: 421 `bad-host` when unknown, 403 `bad-host` shape avoided — the
   living spec pins unlisted *configured-mode* hosts to 403 (`remote-host`);
   while mode is off, remote Hosts fall through to the existing 421. Remote
   mutations (non-GET) require `Origin === https://<exact host>`, else 403
   `remote-origin-required`. A presented `Origin` that is neither the loopback
   origin nor the remote https origin is 403 `bad-origin` (existing code).
3. **Credentials on a remote Host.** Bearer is evaluated only on the loopback
   path; on a remote Host a correct bearer yields 403 `bearer-remote-refused`
   (never a principal). The remote credential is the `__Host-dw_remote` cookie:
   `remoteCookieId()` extracts it (`[A-Za-z0-9_-]+`, mirroring
   `sessionCookieId`); the resolver returns `{ sessionId, scopes }` only for a
   live, unexpired, unrevoked hashed row, yielding principal
   `{ kind: 'remote', id: <hash>, scopes: ['read', 'approve'] }` with `local`
   stripped (existing seam behaviour). A remote cookie presented on a
   loopback Host is ignored (401 if no other credential) — gate-proven.
4. **Pairing routes (local scope, loopback Host only).**
   `POST /v1/remote/pairing` (scope `local`): mints a 12-byte base64url code,
   stores `sha256(code)` with `now()+5min`, returns `{ code, expiresAt }` once;
   the plaintext is never stored or logged. `POST /v1/remote/pair` (read
   scope, remote Host only): constant-time compare of `sha256(presented)`
   against stored hashes; consumes (deletes) the row on any presented match,
   then refuses expired codes with 401 `pairing-expired`; on success mints a
   32-byte session id, stores `sha256(id)` with `now()+12h`, sets
   `__Host-dw_remote=<id>; Secure; HttpOnly; SameSite=Strict; Path=/` and
   appends a `remote.session-created` event (actor `remote`, payload carries
   the session hash prefix only — never the plaintext id/code).
   `POST /v1/remote/revoke` (local) and `GET /v1/remote/access` (local, for
   the CLI/status; remote principals get 403 via scope) list/delete sessions
   and append events. Revoke calls the SSE registry to end that session's
   streams. `GET /v1/remote/access` returns `{ enabled, allowedHosts,
   sessions: [{ idHash, createdAt, expiresAt }] }` — hashes only.
5. **Store migration 11.** `pairing_codes(code_hash TEXT PK, created_at,
   expires_at)` and `remote_sessions(id_hash TEXT PK, created_at, expires_at,
   scopes_json TEXT)`; port methods `addPairingCode`, `consumePairingCode`,
   `addRemoteSession`, `getRemoteSession`, `listRemoteSessions`,
   `deleteRemoteSession`, `deleteAllRemoteSessions`, mirroring the
   `ui_sessions` hash validation (64-char lowercase hex). Scopes stored as
   JSON `["read","approve"]`; the resolver filters out `local` defensively.
   Expired rows are deleted lazily on read (single-writer controller only).
6. **SSE revocation.** `handleEvents` records the admitted remote session
   hash (when `principal.kind === 'remote'`) in a `remoteStreams` map
   (hash → Set of `ServerResponse`); revoke ends and removes them
   synchronously. Local principals' streams are unaffected.
7. **Doctor (no server).** `doctor` opens the store read-only via the
   existing single-writer exceptions? No — doctor never opens the store
   (ADR-017). It reads the serve-time allowlist from its own env/flag
   (`--remote-host` / `DEVWEFT_REMOTE_HOSTS`, default off) and reports active
   sessions by querying the controller API when reachable, else reports
   "remote mode off / unknown" honestly (`sessions: []` when the controller
   is unreachable, matching the "Remote mode off is shown as off" scenario).
   The web UI shows the same state from `GET /v1/remote/access` (local) —
   UI rendering itself is out of this change's file scope; the API shape is
   the contract.

## Risks / Trade-offs

- [Serve-time allowlist is lost on restart → pairing flow documents
  re-passing `--remote-host`; sessions persist in the store and re-admit.]
- [Host-header spoofing behind a proxy → documented transports only
  (SSH same-port forward keeps loopback Host; VPN+proxy restricted to the
  private network, ADR-027); unlisted hosts refused 403.]
- [Pairing code in a URL/logs → codes returned once over loopback TLS-less
  local HTTP only for issuance; redemption body is POST JSON, never logged;
  redactor registered for minted codes/sessions in-process.]

## Migration Plan

- Forward-only migration 11 (additive tables); rollback = revert code
  (older code ignores unknown tables? No — older code refuses a newer schema
  via `MigrationError`; rollback is a forward fix, standard ADR-017 policy).
- No config-file changes; no existing store rows touched.

## Open Questions

- (none — allowlist source is decided above; per-device wider scopes are a
  later ADR-027 decision, out of scope here.)

## Architect review (2026-12-10)

Reviewed the diff with attention to admission. One `admit()` classifies the Host: only an exact allowlisted host (from `serve --remote-host` or `DEVWEFT_REMOTE_HOSTS`, never a config file) takes the remote path. The local bearer token is refused there, remote writes need the exact `https://` Origin, the `__Host-dw_remote` cookie is the only remote credential, and `local` scope is always stripped from remote principals. Pairing codes carry 96 random bits and are stored hashed, single-use (consumed atomically on redemption) and expire after 5 minutes. Sessions are 32 random bytes, stored hashed, expire after 12 h, and are scoped read and approve. Issuing codes and revoking sessions need local scope, which only the CLI and UI principals receive. Revocation ends live SSE streams. The listener stays loopback-only. Merged docs/foundation (M1-15, M6-04): resolved the `api.ts`, `index.ts` and `types.ts` conflicts to keep both sides. Reran: `tsc` 0 errors; `npm run check` 1352 pass / 0 fail / 4 skipped; `openspec validate --strict` valid. Store migration 11 is taken here; M7-02 renumbers to 12.
